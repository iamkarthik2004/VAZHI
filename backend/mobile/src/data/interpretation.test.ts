import assert from 'node:assert/strict';
import test from 'node:test';
import { parseInterpretation, type InterpretationInput } from './interpretation.ts';

const input: InterpretationInput = {
  requestId: 'request',
  frameId: 'frame',
  locale: 'ml-IN',
  imageUri: 'file:///crop.jpg',
  text: 'ക്വിക്ക് വാഷ് എങ്ങനെ തിരഞ്ഞെടുക്കാം?',
};
const candidate = {
  requestId: input.requestId,
  frameId: input.frameId,
  transcript: input.text,
  status: 'candidate',
  goal: 'quick_wash',
  modelLabel: 'W1',
  missingEvidence: [],
  visibleLabels: ['Cotton', 'Quick Wash', 'Program'],
};

test('checks the candidate and never treats retake or unsupported as acceptance', () => {
  assert.equal(parseInterpretation(candidate, input).status, 'candidate');
  assert.equal(parseInterpretation({
    ...candidate, status: 'retake', modelLabel: null, missingEvidence: ['model_label'],
  }, input).status, 'retake');
  assert.equal(parseInterpretation({
    ...candidate, status: 'unsupported', goal: null,
  }, input).status, 'unsupported');
});

test('rejects stale, ungrounded and malformed responses', () => {
  for (const body of [
    { ...candidate, requestId: 'old-request' },
    { ...candidate, frameId: 'old-frame' },
    { ...candidate, transcript: 'Different request' },
    { ...candidate, modelLabel: 'W2' },
    { ...candidate, missingEvidence: ['panel'] },
    { ...candidate, status: 'retake' },
    { ...candidate, visibleLabels: [1] },
    null,
  ]) {
    assert.throws(() => parseInterpretation(body, input), { code: 'INVALID_AI_OUTPUT' });
  }
});
