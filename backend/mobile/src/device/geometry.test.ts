import assert from 'node:assert/strict';
import test from 'node:test';
import { centeredCrop, mapTarget } from './geometry.ts';

const still = { width: 1200, height: 600 };

test('contain mapping accounts for both kinds of letterboxing', () => {
  assert.deepEqual(mapTarget([0.5, 0.5, 0.25, 0.25], still, { width: 360, height: 240 }), [180, 120, 90, 45]);
  assert.deepEqual(mapTarget([0.5, 0.5, 0.25, 0.25], still, { width: 640, height: 200 }), [320, 100, 100, 50]);
  assert.equal(mapTarget([0.8, 0.5, 0.25, 0.25], still, { width: 360, height: 240 }), null);
  assert.equal(mapTarget([0.5, 0.5, 0.25, 0.25], still, { width: 0, height: 240 }), null);
});

test('aligned center crop preserves the documented W1 aspect ratio', () => {
  assert.deepEqual(centeredCrop({ width: 1600, height: 1200 }, still), {
    originX: 0, originY: 200, width: 1600, height: 800,
  });
  assert.deepEqual(centeredCrop({ width: 1600, height: 600 }, still), {
    originX: 200, originY: 0, width: 1200, height: 600,
  });
});
