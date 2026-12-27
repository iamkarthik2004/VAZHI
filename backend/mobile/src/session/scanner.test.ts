import assert from 'node:assert/strict';
import test from 'node:test';
import { decode, encode } from 'jpeg-js';
import { W1_GUIDE, type Rect, type SavedRoutine, type WasherProfile } from '../contracts/guidance.ts';
import type { Interpretation } from '../contracts/interpretation.ts';
import { compile, decide, read } from '../core/index.ts';
import type { InterpretationInput } from '../data/interpretation.ts';
import { createScanner, type ScannerTools } from './scanner.ts';

function candidate(input: InterpretationInput): Interpretation {
  return { requestId: input.requestId, frameId: input.frameId, transcript: input.text,
    status: 'candidate', goal: 'quick_wash', modelLabel: 'W1',
    visibleLabels: ['Quick Wash', 'Program'], missingEvidence: [] };
}

// Host-only synthetic geometry, separate from the calibrated panel and B's blind set.
const profile: WasherProfile = {
  id: W1_GUIDE.profile, width: 120, height: 60,
  marks: [[0.05, 0.05, 0.06, 0.12], [0.88, 0.05, 0.06, 0.12],
    [0.05, 0.82, 0.06, 0.12], [0.88, 0.82, 0.06, 0.12]],
  cotton: { lamp: [0.2, 0.3, 0.08, 0.15], reference: [0.3, 0.3, 0.08, 0.15] },
  quickWash: { lamp: [0.6, 0.3, 0.08, 0.15], reference: [0.7, 0.3, 0.08, 0.15] },
  programButton: [0.5, 0.5, 0.25, 0.25], channel: 1, onMin: 50, offMax: 12, markContrastMin: 40,
};

function jpegFrame(frameId: string) {
  const { width, height } = profile;
  const rgba = new Uint8Array(width * height * 4);
  function fill([x, y, w, h]: Rect, value: number) {
    for (let row = Math.round(y * height); row < Math.round((y + h) * height); row += 1) {
      for (let col = Math.round(x * width); col < Math.round((x + w) * width); col += 1) {
        rgba.set([value, value, value, 255], (row * width + col) * 4);
      }
    }
  }
  fill([0, 0, 1, 1], 85);
  for (const mark of profile.marks) fill(mark, 15);
  if (frameId.startsWith('cotton')) fill(profile.cotton.lamp, 185);
  if (frameId === 'quick') fill(profile.quickWash.lamp, 185);
  const image = encode({ width, height, data: rgba }, 95);
  return decode(image.data, { useTArray: true, formatAsRGBA: true, tolerantDecoding: false });
}

function setup(frames: string[], provider: ScannerTools['interpret'] = async (input) => candidate(input)) {
  const calls: InterpretationInput[] = [];
  const saves: SavedRoutine[] = [];
  const released: string[] = [];
  let serial = 0;
  let shouldFailSave = false;
  const capture: ScannerTools['capture'] = async () => {
    const frameId = frames.shift();
    assert.ok(frameId);
    return { frameId, width: profile.width, height: profile.height,
      uri: `file:///${frameId}.jpg`, evidenceType: 'camera_pixels' };
  };
  const scanner = createScanner({
    profile, locale: 'ml-IN', capture, read, decide, compile,
    referenceImageUri: 'file:///reference.jpg',
    async pick() { return { ...await capture(), evidenceType: 'sample_pixels' }; },
    release: (photo) => { released.push(photo.frameId); },
    async decode(photo) { return { ...photo, rgba: jpegFrame(photo.frameId).data }; },
    async interpret(input) { calls.push(input); return provider(input); },
    async save(draft, id, confirmedAt) {
      const saved = { ...draft, id, operationId: id, accountId: 'owner', cloudVersionId: null,
        contributor: 'Family member', confirmedAt };
      saves.push(saved);
      if (shouldFailSave) {
        shouldFailSave = false;
        throw new Error('simulated write failure');
      }
      return saved;
    },
    async openRoutines() {},
    toggleTorch() {},
    id: () => `id-${++serial}`,
    now: () => '2026-12-27T06:30:00.000Z',
    goalText: 'Quick Wash',
    message: (key) => key,
  });
  scanner.setAccount('owner');
  scanner.setCamera('ready', false, true);
  return { ...scanner, calls, saves, released, failNextSave: () => { shouldFailSave = true; } };
}

test('one consented still, user review, fresh local correction, and idempotency key on save retry', async () => {
  const scanner = setup(['cotton-1', 'cotton-2', 'covered', 'quick']);
  const { actions, getSnapshot } = scanner;
  actions.editQuestion('ക്വിക്ക് വാഷ് എങ്ങനെ തിരഞ്ഞെടുക്കാം?');
  await actions.ask();
  assert.equal(getSnapshot().phase, 'reviewCrop');
  assert.equal(scanner.calls.length, 0);
  actions.layout(360, 240);
  await Promise.all([actions.consent(true), actions.consent(true)]);
  assert.equal(scanner.calls.length, 1);
  assert.equal(getSnapshot().phase, 'reviewGoal');
  assert.equal(getSnapshot().targetRect, null);
  actions.editGoal('Cotton');
  await actions.acceptGoal();
  assert.equal(getSnapshot().phase, 'reviewGoal');
  actions.editGoal('Quick Wash');
  await actions.acceptGoal();
  assert.deepEqual(getSnapshot().targetRect, [180, 120, 90, 45]);
  assert.equal(getSnapshot().instruction, 'choose_quick');
  await actions.recheck();
  assert.equal(getSnapshot().instruction, 'choose_quick');
  assert.deepEqual(getSnapshot().targetRect, [180, 120, 90, 45]);
  await actions.recheck();
  assert.equal(getSnapshot().instruction, 'retake');
  assert.equal(getSnapshot().targetRect, null);
  assert.equal(getSnapshot().canConfirm, false);
  await actions.recheck();
  assert.equal(getSnapshot().canConfirm, true);
  assert.equal(scanner.calls.length, 1);
  actions.confirm();
  assert.equal(getSnapshot().phase, 'reviewSave');
  scanner.failNextSave();
  await actions.save('Sunday wash', 'Blue basket');
  assert.equal(getSnapshot().phase, 'reviewSave');
  assert.equal(getSnapshot().error, 'SAVE_FAILED');
  await Promise.all([actions.save('Sunday wash', 'Blue basket'), actions.save('Sunday wash', 'Blue basket')]);
  assert.equal(scanner.saves.length, 2);
  assert.equal(scanner.saves[0].operationId, scanner.saves[1].operationId);
  assert.equal(scanner.saves[1].before.frameId, 'cotton-1');
  assert.equal(scanner.saves[1].after.frameId, 'quick');
  assert.equal(getSnapshot().phase, 'done');
  assert.deepEqual(scanner.released, ['cotton-1', 'cotton-2', 'covered', 'quick']);
});

test('declining consent never calls the service; an old answer cannot resurrect a stopped run', async () => {
  let resolve!: (value: Interpretation) => void;
  const scanner = setup(['cotton-1', 'cotton-2'], () => new Promise((done) => { resolve = done; }));
  const { actions, getSnapshot } = scanner;
  actions.editQuestion('Quick Wash');
  await actions.ask();
  await actions.consent(false);
  assert.equal(scanner.calls.length, 0);
  await actions.ask();
  const pending = actions.consent(true);
  actions.stop();
  resolve(candidate(scanner.calls[0]));
  await pending;
  assert.equal(getSnapshot().phase, 'scanner');
  assert.equal(getSnapshot().canAccept, false);
  assert.equal(getSnapshot().imageUri, null);
});

test('offline replay can already be on target and does not create a taught routine', async () => {
  const scanner = setup(['quick']);
  scanner.openSaved({
    id: 'saved', accountId: 'owner', operationId: 'saved', contributor: 'Family member',
    confirmedAt: '2026-12-27T06:30:00.000Z', cloudVersionId: null, guide: W1_GUIDE,
    title: 'Sunday wash', tip: 'Blue basket', locale: 'ml-IN',
    before: { frameId: 'old-cotton', profileId: W1_GUIDE.profile, value: 'other', evidenceType: 'sample_pixels' },
    after: { frameId: 'old-quick', profileId: W1_GUIDE.profile, value: 'quick_wash', evidenceType: 'sample_pixels' },
  });
  assert.equal(scanner.getSnapshot().imageUri, 'file:///reference.jpg');
  await scanner.actions.recheck();
  assert.equal(scanner.getSnapshot().instruction, 'confirm_selection');
  assert.equal(scanner.getSnapshot().targetRect, null);
  scanner.actions.confirm();
  assert.equal(scanner.getSnapshot().phase, 'done');
  assert.equal(scanner.getSnapshot().review, null);
  assert.equal(scanner.calls.length, 0);
  assert.equal(scanner.saves.length, 0);
});
