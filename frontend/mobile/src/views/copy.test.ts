import assert from 'node:assert/strict';
import test from 'node:test';
import { COPY, GOAL_TEXT, getMessage } from './copy.ts';
import { createAccessSamples, createGuideSamples } from './sampleProps.ts';

const REQUIRED_KEYS = [
  'choose_quick',
  'retake',
  'confirm_selection',
  'unsupported',
  'PROFILE_UNAVAILABLE',
  'CAPTURE_FAILED',
  'INVALID_AI_OUTPUT',
  'INVALID_AI_INPUT',
  'INVALID_IMAGE',
  'IMAGE_READ_FAILED',
  'INVALID_MODEL_RESPONSE',
  'AI_STREAM_ERROR',
  'AI_STREAM_INCOMPLETE',
  'MODEL_REQUIRED',
  'AUTH_REQUIRED',
  'CHATGPT_RECONNECT_REQUIRED',
  'SCOPE_REQUIRED',
  'USAGE_LIMIT',
  'RATE_LIMITED',
  'PLAN_ACCESS_DENIED',
  'ACCESS_DENIED',
  'CHATGPT_AUTH_UNAVAILABLE',
  'CHATGPT_CONSENT_DECLINED',
  'CHATGPT_PLAN_USAGE_NOT_AUTHORIZED',
  'CHATGPT_CODE_EXCHANGE_FAILED',
  'CHATGPT_CONFIGURATION',
  'CHATGPT_INVALID_CALLBACK',
  'CHATGPT_INVALID_ID_TOKEN',
  'CHATGPT_INVALID_TOKEN_RESPONSE',
  'CHATGPT_NATIVE_BUILD_REQUIRED',
  'CHATGPT_REVOCATION_UNCONFIRMED',
  'NOT_READY',
  'NO_TRANSITION',
  'STALE_FRAME',
  'REVIEW_REQUIRED',
  'INVALID_INPUT',
  'SAVE_FAILED',
  'SIGN_OUT_FAILED',
  'OFFLINE',
  'TIMEOUT',
  'UNAVAILABLE',
] as const;

test('reviewed Malayalam and English copy covers every required message key', () => {
  for (const locale of ['ml-IN', 'en'] as const) {
    assert.ok(GOAL_TEXT[locale].length > 0);
    assert.ok(COPY[locale].simulatedBadge.length > 0);
    for (const key of REQUIRED_KEYS) {
      const text = getMessage(locale, key);
      assert.ok(text.length > 0, `empty ${locale} message for ${key}`);
      assert.notEqual(text, key, `untranslated ${locale} key ${key}`);
    }
  }
});

test('sample props keep Family Sharing and Guest Mode hidden by default and never expose secrets', () => {
  const guideSamples = createGuideSamples({
    cotton: 'demo/panel/w1-cotton.jpg',
    quickWash: 'demo/panel/w1-quick-wash.jpg',
    covered: 'demo/panel/w1-covered.jpg',
  });
  for (const [name, sample] of Object.entries(guideSamples)) {
    assert.equal(sample.features.speech, false, `${name} speech disabled`);
    assert.equal(sample.features.family, false, `${name} family hidden`);
    assert.equal(sample.features.guest, false, `${name} guest hidden`);
  }
  assert.deepEqual(guideSamples.guideCottonCorrection.targetRect, [240, 126, 66, 36]);
  assert.equal(guideSamples.guideUnknownCovered.targetRect, null);
  assert.equal(guideSamples.guideUnknownCovered.canConfirm, false);
  assert.equal(guideSamples.guideQuickWashReady.canConfirm, true);

  const accessSamples = createAccessSamples('ml-IN');
  assert.equal(accessSamples.signedOut.items.length, 0);
  assert.equal(accessSamples.localRoutines.features.family, false);
  assert.equal(accessSamples.localRoutines.features.guest, false);
  assert.equal(accessSamples.localRoutines.canInvite, false);
  assert.equal(accessSamples.localRoutines.invite, null);
  assert.equal(accessSamples.guestEndedPreview.items.length, 0);
  assert.equal(accessSamples.guestEndedPreview.guestGuide, null);
});
