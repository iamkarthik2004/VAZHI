import assert from 'node:assert/strict';
import test from 'node:test';
import { createChatGptPlanClient, type ChatGptPlanFetch } from './client.ts';
import type { InterpretationInput } from '../interpretation.ts';

const input: InterpretationInput = {
  requestId: 'local-request',
  frameId: 'local-frame',
  locale: 'ml-IN',
  imageUri: 'file:///local-only.jpg',
  text: '  ക്വിക്ക് വാഷ് എങ്ങനെ തിരഞ്ഞെടുക്കാം? \n',
};

const imageDataUrl = 'data:image/jpeg;base64,AAECAw==';
const token = 'short-lived-test-token';
const selectedModel = { slug: 'model-from-list', displayName: 'Listed Model' };
const interpretation = {
  status: 'candidate',
  goal: 'quick_wash',
  modelLabel: 'W1',
  visibleLabels: ['Quick Wash', 'Program'],
  missingEvidence: [],
};

function responseForEvents(events: string[], splitAt?: number): Response {
  const encoded = new TextEncoder().encode(events.join(''));
  const chunks: Uint8Array[] = splitAt === undefined
    ? [encoded]
    : Array.from({ length: encoded.length }, (_, index) => encoded.slice(index, index + 1));
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });
  return new Response(stream, { status: 200 });
}

function deltaEvent(value: string): string {
  return `event: response.output_text.delta\r\ndata: ${JSON.stringify({
    type: 'response.output_text.delta',
    delta: value,
  })}\r\n\r\n`;
}

function completedEvent(value = ''): string {
  return `event: response.completed\r\ndata: ${JSON.stringify({
    type: 'response.completed',
    response: value ? {
      output: [{ content: [{ type: 'output_text', text: value }] }],
    } : {},
  })}\r\n\r\n`;
}

function clientWith(fetcher: ChatGptPlanFetch, timeoutMs = 500): ReturnType<typeof createChatGptPlanClient> {
  return createChatGptPlanClient({ fetch: fetcher, timeoutMs });
}

test('model discovery only exposes listed entries with usable slugs and display names', async () => {
  const client = clientWith(async (url, init) => {
    assert.equal(String(url), 'https://api.openai.com/v1/models');
    assert.equal(init?.method, 'GET');
    assert.equal(new Headers(init?.headers).get('authorization'), `Bearer ${token}`);
    assert.equal(new Headers(init?.headers).get('content-type'), null);
    return Response.json({
      models: [
        { visibility: 'list', slug: 'vision-model', display_name: 'Vision Model' },
        { visibility: 'hidden', slug: 'hidden-model', display_name: 'Hidden' },
        { visibility: 'list', slug: '', display_name: 'No slug' },
        { visibility: 'list', slug: 'no-name' },
        { visibility: 'list', slug: '  text-model ', display_name: ' Text Model ' },
      ],
    });
  });

  assert.deepEqual(await client.listModels(token), [
    { slug: 'vision-model', displayName: 'Vision Model' },
    { slug: 'text-model', displayName: 'Text Model' },
  ]);
});

test('Responses request uses the selected model, bearer auth, strict schema and local transcript metadata', async () => {
  let sentUrl = '';
  let sentInit: RequestInit | undefined;
  const output = JSON.stringify(interpretation);
  const client = clientWith(async (url, init) => {
    sentUrl = String(url);
    sentInit = init;
    return responseForEvents([
      deltaEvent(output.slice(0, 17)),
      deltaEvent(output.slice(17)),
      completedEvent(),
    ], 1);
  });

  const parsed = await client.interpret({
    input,
    model: selectedModel,
    imageDataUrl,
    accessToken: token,
  });

  assert.equal(sentUrl, 'https://api.openai.com/v1/responses');
  assert.equal(sentInit?.method, 'POST');
  assert.equal(new Headers(sentInit?.headers).get('authorization'), `Bearer ${token}`);
  assert.equal(new Headers(sentInit?.headers).get('content-type'), 'application/json');
  const body = JSON.parse(String(sentInit?.body)) as Record<string, any>;
  assert.equal(body.model, selectedModel.slug);
  assert.equal(body.store, false);
  assert.equal(body.stream, true);
  assert.equal(body.input.length, 1);
  assert.equal(body.input[0].role, 'user');
  assert.equal(body.input[0].content[0].text, input.text.trim());
  assert.equal(body.input[0].content[1].image_url, imageDataUrl);
  assert.equal(body.text.format.type, 'json_schema');
  assert.equal(body.text.format.strict, true);
  assert.equal(body.text.format.schema.additionalProperties, false);
  assert.deepEqual(body.text.format.schema.required, [
    'status', 'goal', 'modelLabel', 'visibleLabels', 'missingEvidence',
  ]);
  assert.equal('max_output_tokens' in body, false);
  assert.equal('temperature' in body, false);
  assert.equal('previous_response_id' in body, false);
  assert.equal(parsed.requestId, input.requestId);
  assert.equal(parsed.frameId, input.frameId);
  assert.equal(parsed.transcript, input.text.trim());
  assert.equal(parsed.modelLabel, 'W1');
});

test('completion output is parsed when a provider sends it only in the completed response', async () => {
  const value = JSON.stringify(interpretation);
  const client = clientWith(async () => responseForEvents([completedEvent(value)]));
  const result = await client.interpret({
    input,
    model: selectedModel,
    imageDataUrl,
    accessToken: token,
  });
  assert.equal(result.status, 'candidate');
});

test('end-before-completed and incomplete events are rejected', async () => {
  const noCompletion = clientWith(async () => responseForEvents([deltaEvent(JSON.stringify(interpretation))]));
  await assert.rejects(
    noCompletion.interpret({ input, model: selectedModel, imageDataUrl, accessToken: token }),
    { code: 'AI_STREAM_INCOMPLETE' },
  );

  const incomplete = clientWith(async () => responseForEvents([
    'event: response.incomplete\r\ndata: {"type":"response.incomplete"}\r\n\r\n',
  ]));
  await assert.rejects(
    incomplete.interpret({ input, model: selectedModel, imageDataUrl, accessToken: token }),
    { code: 'AI_RESPONSE_INCOMPLETE' },
  );
});

test('failed and error stream events are rejected without exposing provider detail', async () => {
  const failed = clientWith(async () => responseForEvents([
    'event: response.failed\r\ndata: {"type":"response.failed","response":{"error":{"code":"server_error","message":"private detail"}}}\r\n\r\n',
  ]));
  await assert.rejects(
    failed.interpret({ input, model: selectedModel, imageDataUrl, accessToken: token }),
    (error: unknown) => error instanceof Error
      && error.message === 'AI_RESPONSE_FAILED'
      && !error.message.includes('private detail'),
  );

  const errorEvent = clientWith(async () => responseForEvents([
    'event: error\r\ndata: {"type":"error","message":"private detail"}\r\n\r\n',
  ]));
  await assert.rejects(
    errorEvent.interpret({ input, model: selectedModel, imageDataUrl, accessToken: token }),
    { code: 'AI_RESPONSE_FAILED' },
  );
});

test('usage-limit stream and HTTP responses have a safe explicit error', async () => {
  const streamLimit = clientWith(async () => responseForEvents([
    'event: response.failed\r\ndata: {"type":"response.failed","response":{"error":{"code":"usage_limit_reached"}}}\r\n\r\n',
  ]));
  await assert.rejects(
    streamLimit.interpret({ input, model: selectedModel, imageDataUrl, accessToken: token }),
    { code: 'USAGE_LIMIT' },
  );

  const httpLimit = clientWith(async () => Response.json({
    error: { code: 'usage_limit_reached', message: token },
  }, { status: 429 }));
  await assert.rejects(
    httpLimit.listModels(token),
    (error: unknown) => error instanceof Error
      && error.message === 'USAGE_LIMIT'
      && !error.message.includes(token),
  );
});

test('maps official plan eligibility, scope, capability and usage errors separately', async () => {
  const cases: Array<[number, unknown, string]> = [
    [403, { error: { code: 'subscription_sharing_user_not_eligible' } }, 'PLAN_INELIGIBLE'],
    [429, { error: { code: 'subscription_sharing_usage_limit_exceeded' } }, 'USAGE_LIMIT'],
    [503, { detail: 'temporary' }, 'UNAVAILABLE'],
    [400, { error: { code: 'subscription_sharing_unsupported_capability' } }, 'UNSUPPORTED_CAPABILITY'],
    [403, { error: { code: 'chatpass_v2_scope_not_authorized' } }, 'SCOPE_REQUIRED'],
    [403, { detail: 'region policy' }, 'PLAN_ACCESS_DENIED'],
  ];
  for (const [status, body, expectedCode] of cases) {
    const client = clientWith(async () => Response.json(body, { status }));
    await assert.rejects(client.listModels(token), { code: expectedCode });
  }
});

test('missing token and missing scope are rejected without retry', async () => {
  let calls = 0;
  const client = clientWith(async () => {
    calls += 1;
    return Response.json({ error: { code: 'insufficient_scope' } }, { status: 403 });
  });

  await assert.rejects(client.listModels('  '), { code: 'AUTH_REQUIRED' });
  assert.equal(calls, 0);
  await assert.rejects(client.listModels(token), { code: 'SCOPE_REQUIRED' });
  assert.equal(calls, 1);
});

test('timeout is bounded and the error contains no request or credential data', async () => {
  const client = clientWith(() => new Promise<Response>(() => undefined), 10);
  await assert.rejects(
    client.interpret({ input, model: selectedModel, imageDataUrl, accessToken: token }),
    (error: unknown) => error instanceof Error
      && error.message === 'TIMEOUT'
      && !error.message.includes(input.text.trim())
      && !error.message.includes(token)
      && !error.message.includes(imageDataUrl),
  );
});

test('malformed model JSON, malformed model output and invalid image URLs fail safely', async () => {
  const malformedModelOutput = clientWith(async () => responseForEvents([
    deltaEvent('not-json'),
    completedEvent(),
  ]));
  await assert.rejects(
    malformedModelOutput.interpret({
      input, model: selectedModel, imageDataUrl, accessToken: token,
    }),
    { code: 'INVALID_AI_OUTPUT' },
  );

  const invalidSchemaOutput = clientWith(async () => responseForEvents([
    deltaEvent(JSON.stringify({ ...interpretation, status: 'maybe' })),
    completedEvent(),
  ]));
  await assert.rejects(
    invalidSchemaOutput.interpret({
      input, model: selectedModel, imageDataUrl, accessToken: token,
    }),
    { code: 'INVALID_AI_OUTPUT' },
  );

  const invalidModels = clientWith(async () => Response.json({ data: [] }));
  await assert.rejects(invalidModels.listModels(token), { code: 'INVALID_MODEL_RESPONSE' });

  let calls = 0;
  const imageClient = clientWith(async () => {
    calls += 1;
    return responseForEvents([completedEvent(JSON.stringify(interpretation))]);
  });
  for (const invalidImage of [
    'file:///local-only.jpg',
    'data:image/png;base64,AAECAw==',
    'data:image/jpeg;base64,',
    'data:image/jpeg;base64,AAECAw=!',
    'data:image/jpeg;base64,AA EC',
    `data:image/jpeg;base64,${'A'.repeat(1_398_105)}`,
  ]) {
    await assert.rejects(
      imageClient.interpret({
        input, model: selectedModel, imageDataUrl: invalidImage, accessToken: token,
      }),
      { code: 'INVALID_IMAGE' },
    );
  }
  assert.equal(calls, 0);
});

test('HTTP errors never expose response text or make a silent fallback request', async () => {
  let calls = 0;
  const client = clientWith(async () => {
    calls += 1;
    return Response.json({
      error: { code: 'insufficient_scope', message: `secret ${token} ${input.text}` },
    }, { status: 400 });
  });
  await assert.rejects(
    client.listModels(token),
    (error: unknown) => error instanceof Error
      && error.message === 'SCOPE_REQUIRED'
      && !error.message.includes(token)
      && !error.message.includes(input.text),
  );
  assert.equal(calls, 1);
});
