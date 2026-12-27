import assert from 'node:assert/strict';
import { test } from 'node:test';
import type {
  Frame, Observation, Rect, TeachingApproval, TeachingRun, WasherProfile,
} from '../contracts/guidance.ts';
import { W1_GUIDE as guide } from '../contracts/guidance.ts';
import { compile, decide, isReviewedGuide, read } from './index.ts';

// Fabricated geometry and channel values, for software tests only. No W1 calibration.
const width = 32;
const height = 16;
function box(x: number, y: number, w: number, h: number): Rect {
  return [x / width, y / height, w / width, h / height];
}

const profile: WasherProfile = {
  id: 'demo.washer.v1',
  width,
  height,
  marks: [box(2, 2, 2, 2), box(28, 2, 2, 2), box(2, 12, 2, 2), box(28, 12, 2, 2)],
  cotton: { lamp: box(10, 5, 2, 2), reference: box(13, 5, 2, 2) },
  quickWash: { lamp: box(19, 5, 2, 2), reference: box(22, 5, 2, 2) },
  programButton: box(14, 10, 4, 3),
  channel: 1,
  offMax: 12,
  onMin: 55,
  markContrastMin: 45,
};

function paint(frame: Frame, [x, y, w, h]: Rect, value: number, alpha = 255): void {
  const left = Math.round(x * frame.width);
  const top = Math.round(y * frame.height);
  const right = Math.round((x + w) * frame.width);
  const bottom = Math.round((y + h) * frame.height);
  for (let row = top; row < bottom; row++) {
    for (let col = left; col < right; col++) {
      const offset = (row * frame.width + col) * 4;
      frame.rgba[offset + 1] = value;
      frame.rgba[offset + 3] = alpha;
    }
  }
}

function fixture(
  frameId: string, cotton: number, quick: number, background = 80,
  [frameWidth, frameHeight]: readonly [number, number] = [width, height],
): Frame {
  const frame: Frame = {
    frameId, width: frameWidth, height: frameHeight,
    rgba: new Uint8Array(frameWidth * frameHeight * 4),
    evidenceType: 'sample_pixels',
  };
  paint(frame, [0, 0, 1, 1], background);
  for (const [index, mark] of profile.marks.entries()) paint(frame, mark, index % 2 === 0 ? 10 : 230);
  paint(frame, profile.cotton.lamp, cotton);
  paint(frame, profile.quickWash.lamp, quick);
  return frame;
}

test('T01: shuffled synthetic samples report 6 clear selections and abstain on 6 unclear layouts or readings', () => {
  const wrongLayout = fixture('p04', 80, 160);
  for (const [x, y, w, h] of profile.marks) {
    paint(wrongLayout, [x, y, w, h], 80);
    paint(wrongLayout, [x + 4 / width, y, w, h], 230);
  }
  const clipped = fixture('p10', 80, 160);
  paint(clipped, profile.marks[3], 80);
  const covered = fixture('p01', 170, 80);
  paint(covered, box(9, 4, 16, 4), 45);
  const weak = fixture('p07', 80, 112);
  const samples = [
    [covered, 'unknown', 'ambiguous'],
    [fixture('p02', 169, 84, 84), 'other', 'region_contrast'],
    [fixture('p03', 72, 155, 72), 'quick_wash', 'region_contrast'],
    [wrongLayout, 'unknown', 'alignment_failed'],
    [fixture('p05', 165, 170), 'unknown', 'ambiguous'],
    [fixture('p06', 181, 96, 89), 'other', 'region_contrast'],
    [weak, 'unknown', 'ambiguous'],
    [fixture('p08', 78, 153, 78, [63, 32]), 'quick_wash', 'region_contrast'],
    [fixture('p09', 70, 71, 70), 'unknown', 'ambiguous'],
    [clipped, 'unknown', 'alignment_failed'],
    [fixture('p11', 150, 93, 90), 'other', 'region_contrast'],
    [fixture('p12', 94, 187, 90), 'quick_wash', 'region_contrast'],
  ] as const;
  for (const [frame, value, reason] of samples) {
    assert.deepEqual(read(frame, profile), {
      frameId: frame.frameId, profileId: profile.id, evidenceType: frame.evidenceType, value, reason,
    }, frame.frameId);
  }
});

test('T01: decode failures and non-pixel evidence cannot classify a frame', () => {
  const frame = fixture('p13', 80, 170);
  const invalid: Frame[] = [
    { ...frame, width: 0 },
    { ...frame, height: 16.5 },
    { ...frame, height: Infinity },
    { ...frame, rgba: frame.rgba.subarray(4) },
    { ...frame, rgba: new Uint8Array(frame.rgba.length + 4) },
    { ...frame, frameId: ' ' },
    { ...frame, evidenceType: 'simulation' },
  ];
  for (const input of invalid) {
    assert.equal(read(input, profile).value, 'unknown');
    assert.equal(read(input, profile).reason, 'decode_failed');
  }
});

test('T01: mismatched aspect, invalid region bounds or duplicate marks cannot align', () => {
  const frame = fixture('p14', 80, 170);
  const invalid: WasherProfile[] = [
    { ...profile, height: 2 * height },
    { ...profile, programButton: [0.99, 0, 0.2, 0.25] },
    { ...profile, cotton: { ...profile.cotton, reference: box(13, 5, 0, 2) } },
    { ...profile, quickWash: { ...profile.quickWash, lamp: profile.cotton.lamp } },
    { ...profile, marks: [profile.marks[0], profile.marks[0], profile.marks[2], profile.marks[3]] },
    { ...profile, markContrastMin: NaN },
    { ...profile, offMax: profile.onMin },
  ];
  for (const input of invalid) {
    assert.equal(read(frame, input).value, 'unknown');
    assert.equal(read(frame, input).reason, 'alignment_failed');
  }
});

test('T01: a fully clipped or transparent lamp or reference gives no positive evidence', () => {
  const saturated = fixture('p15', 80, 255);
  const transparent = fixture('p16', 80, 175);
  paint(transparent, profile.quickWash.reference, 80, 0);
  for (const frame of [saturated, transparent]) {
    assert.equal(read(frame, profile).value, 'unknown');
    assert.equal(read(frame, profile).reason, 'ambiguous');
  }
});

test('T01: all four marks must reach the profile contrast floor', () => {
  const frame = fixture('p17', 80, 170);
  paint(frame, profile.marks[3], 80 + profile.markContrastMin);
  assert.equal(read(frame, profile).value, 'quick_wash');
  paint(frame, profile.marks[3], 79 + profile.markContrastMin);
  assert.equal(read(frame, profile).reason, 'alignment_failed');
});

test('T01: lamp readings between the profile thresholds remain ambiguous', () => {
  const background = 80;
  const atBounds = fixture('p18', background + profile.offMax, background + profile.onMin);
  assert.equal(read(atBounds, profile).value, 'quick_wash');
  paint(atBounds, profile.cotton.lamp, background + profile.offMax + 1);
  assert.equal(read(atBounds, profile).reason, 'ambiguous');
  paint(atBounds, profile.cotton.lamp, background);
  paint(atBounds, profile.quickWash.lamp, background + profile.onMin - 1);
  assert.equal(read(atBounds, profile).reason, 'ambiguous');
});

const correction = { instructionKey: 'choose_quick', controlId: 'program_button', canConfirm: false };
const retake = { instructionKey: 'retake', controlId: null, canConfirm: false };
const confirm = { instructionKey: 'confirm_selection', controlId: null, canConfirm: true };
const unsupported = { instructionKey: 'unsupported', controlId: null, canConfirm: false };

const before = read(fixture('first', 170, 80), profile);
const unchanged = read(fixture('second', 160, 80), profile);
const covered = read(fixture('third', 80, 80), profile);
const latest = read(fixture('fourth', 80, 160), profile);

test('T02: Cotton, fresh Cotton, covered, then Quick Wash changes the current instruction', () => {
  for (const [observation, expected] of [
    [before, correction], [unchanged, correction], [covered, retake], [latest, confirm],
  ] as const) {
    assert.deepEqual(decide(guide, observation), expected);
  }
});

test('T02: starting on Quick Wash skips the press; wrong profile and invalid evidence are fail-closed', () => {
  assert.deepEqual(decide(guide, latest), confirm);
  assert.deepEqual(decide(guide, { ...latest, profileId: 'not-w1' }), unsupported);
  assert.deepEqual(decide(guide, { ...latest, reason: 'ambiguous' }), retake);
  assert.deepEqual(decide(guide, { ...latest, frameId: '' }), retake);

  // A direct simulator observation exercises only the pure planner, never the reader or compiler.
  assert.deepEqual(decide(guide, { ...latest, evidenceType: 'simulation' }), confirm);
});

const run: TeachingRun = { guide, locale: 'ml-IN', before, latest, confirmedFrameId: latest.frameId };
const approval: TeachingApproval = { frameId: latest.frameId, title: '  കുടുംബ വാഷ്  ', tip: '  Blue basket  ' };

test('the persistence guard accepts a serialized W1 guide and rejects unsupported or malformed rules', () => {
  const saved: unknown = JSON.parse(JSON.stringify(guide));
  assert.ok(isReviewedGuide(saved));
  assert.equal(saved.profile, guide.profile);
  const [choose, retake, confirm] = guide.steps;
  for (const invalid of [
    null, 'W1', [], {},
    { ...guide, schema: 2 },
    { ...guide, profile: 'wrong' },
    { ...guide, task: 'start_wash' },
    { ...guide, target: { program: 'cotton' } },
    { ...guide, checkpoint: null },
    { ...guide, source: 'team-panel:2' },
    { ...guide, locales: ['en', 'ml-IN'] },
    { ...guide, steps: [choose, null, confirm] },
    { ...guide, steps: [confirm, retake, choose] },
    { ...guide, steps: [{ ...choose, highlight: 'start' }, retake, confirm] },
    { ...guide, steps: [choose, { ...retake, highlight: 'program_button' }, confirm] },
  ]) {
    assert.equal(isReviewedGuide(invalid), false);
  }
});

test('compiled drafts have independent copies of all nested W1 guide data', () => {
  const first = compile(run, approval);
  const second = compile(run, approval);
  assert.ok(first.ok && second.ok);
  const copied = first.draft.guide;
  for (const other of [guide, second.draft.guide]) {
    assert.deepEqual(copied, other);
    assert.notStrictEqual(copied, other);
    assert.notStrictEqual(copied.target, other.target);
    assert.notStrictEqual(copied.checkpoint, other.checkpoint);
    assert.notStrictEqual(copied.locales, other.locales);
    assert.notStrictEqual(copied.steps, other.steps);
    copied.steps.forEach((step, index) => assert.notStrictEqual(step, other.steps[index]));
  }
});

test('T05: compile keeps the original Cotton, the fresh confirmed target and only reviewed metadata', () => {
  const original = { ...before, privatePixels: new Uint8Array([0, 1, 2, 3]) };
  const reviewedRun = { ...run, before: original };
  const expected = {
    ok: true,
    draft: {
      guide, locale: 'ml-IN', title: 'കുടുംബ വാഷ്', tip: 'Blue basket',
      before: { frameId: 'first', profileId: profile.id, value: 'other', evidenceType: 'sample_pixels' },
      after: { frameId: 'fourth', profileId: profile.id, value: 'quick_wash', evidenceType: 'sample_pixels' },
    },
  };
  assert.deepEqual(compile(reviewedRun, approval), expected);
  assert.deepEqual(compile(reviewedRun, approval), expected);
  const result = compile(run, { ...approval, tip: ' ' });
  assert.ok(result.ok);
  assert.equal(result.draft.tip, null);
});

test('T05: already at target, unchanged Cotton, conflicting provenance and direct simulation cannot teach', () => {
  for (const candidate of [
    { ...run, before: null },
    { ...run, before: latest },
    { ...run, latest: unchanged, confirmedFrameId: null },
    { ...run, latest: covered, confirmedFrameId: null },
    { ...run, before: { ...before, reason: 'ambiguous' } },
    { ...run, before: { ...before, evidenceType: 'simulation' } },
    { ...run, latest: { ...latest, evidenceType: 'simulation' } },
    { ...run, latest: { ...latest, profileId: 'not-w1' } },
  ] satisfies TeachingRun[]) {
    assert.deepEqual(compile(candidate, null), { ok: false, code: 'NO_TRANSITION' });
  }
});

test('T02/T05: an older target or a reused frame ID cannot be confirmed for teaching', () => {
  const reused: Observation = { ...latest, frameId: before.frameId };
  assert.deepEqual(compile({ ...run, latest: reused, confirmedFrameId: reused.frameId }, {
    ...approval, frameId: reused.frameId,
  }), { ok: false, code: 'STALE_FRAME' });
  assert.deepEqual(compile({ ...run, latest: covered }, approval), { ok: false, code: 'STALE_FRAME' });
  assert.deepEqual(compile(run, { ...approval, frameId: 'old-target' }), { ok: false, code: 'STALE_FRAME' });
  assert.deepEqual(compile({ ...run, confirmedFrameId: 'old-target' }, approval), { ok: false, code: 'STALE_FRAME' });
  assert.deepEqual(decide(guide, covered), retake);
});

test('T05: cancel or missing confirmation produces no draft; rejected text cannot become a routine', () => {
  assert.deepEqual(compile(run, null), { ok: false, code: 'REVIEW_REQUIRED' });
  assert.deepEqual(compile({ ...run, confirmedFrameId: null }, approval), { ok: false, code: 'REVIEW_REQUIRED' });
  for (const invalid of [
    { ...approval, title: '  ' },
    { ...approval, title: 'a'.repeat(61) },
    { ...approval, tip: 'a'.repeat(161) },
  ]) {
    assert.deepEqual(compile(run, invalid), { ok: false, code: 'INVALID_INPUT' });
  }
  assert.ok(compile(run, { ...approval, title: 'a'.repeat(60), tip: 'a'.repeat(160) }).ok);
});
