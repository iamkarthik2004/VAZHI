import type {
  Frame, Observation, Rect, WasherProfile,
} from '../contracts/guidance.ts';

type PixelRect = readonly [left: number, top: number, right: number, bottom: number];

function pixelRect(rect: Rect | undefined, frame: Frame): PixelRect | null {
  if (!Array.isArray(rect) || rect.length !== 4 || !rect.every(Number.isFinite)) {
    return null;
  }
  const [left, top, width, height] = rect;
  if (left < 0 || top < 0 || width <= 0 || height <= 0 || left + width > 1 || top + height > 1) {
    return null;
  }
  const x1 = Math.round(left * frame.width);
  const y1 = Math.round(top * frame.height);
  const x2 = Math.round((left + width) * frame.width);
  const y2 = Math.round((top + height) * frame.height);
  return x1 < x2 && y1 < y2 ? [x1, y1, x2, y2] : null;
}

function overlaps([left, top, right, bottom]: PixelRect, other: PixelRect): boolean {
  return left < other[2] && right > other[0] && top < other[3] && bottom > other[1];
}

function meanChannel(
  frame: Frame, [left, top, right, bottom]: PixelRect, channel: WasherProfile['channel'],
  exclude?: PixelRect,
): number | null {
  let total = 0;
  let count = 0;
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      if (exclude && x >= exclude[0] && x < exclude[2] && y >= exclude[1] && y < exclude[3]) {
        continue;
      }
      const offset = (y * frame.width + x) * 4;
      if (frame.rgba[offset + 3] !== 255) return null;
      total += frame.rgba[offset + channel]!;
      count++;
    }
  }
  return count === 0 ? null : total / count;
}

function markVisible(frame: Frame, mark: PixelRect, profile: WasherProfile): boolean {
  const [left, top, right, bottom] = mark;
  const width = right - left;
  const height = bottom - top;
  // Compare the expected mark with its local surround; marks can be lighter or darker.
  const surround: PixelRect = [
    Math.max(0, left - width), Math.max(0, top - height),
    Math.min(frame.width, right + width), Math.min(frame.height, bottom + height),
  ];
  const inside = meanChannel(frame, mark, profile.channel);
  const outside = meanChannel(frame, surround, profile.channel, mark);
  return inside !== null && outside !== null && Math.abs(inside - outside) >= profile.markContrastMin;
}

function aligned(frame: Frame, profile: WasherProfile): boolean {
  const { width, height, id, channel, offMax, onMin, markContrastMin } = profile;
  const ratio = width / height;
  if (
    id !== 'demo.washer.v1' ||
    !Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width <= 0 || height <= 0 ||
    // Allow either dimension to have been rounded to a whole pixel during crop or resize.
    (frame.width !== Math.round(frame.height * ratio) &&
      frame.height !== Math.round(frame.width / ratio)) ||
    (channel !== 0 && channel !== 1 && channel !== 2) ||
    !Number.isFinite(offMax) || !Number.isFinite(onMin) || offMax < -255 ||
    offMax >= onMin || onMin <= 0 || onMin > 255 ||
    !Number.isFinite(markContrastMin) || markContrastMin <= 0 || markContrastMin > 255 ||
    !Array.isArray(profile.marks) || profile.marks.length !== 4 ||
    !pixelRect(profile.programButton, frame)
  ) {
    return false;
  }

  const marks: PixelRect[] = [];
  for (const rect of profile.marks) {
    const mark = pixelRect(rect, frame);
    if (!mark || marks.some((previous) => overlaps(previous, mark))) return false;
    marks.push(mark);
  }
  return marks.every((mark) => markVisible(frame, mark, profile));
}

function lampState(
  frame: Frame, lamp: PixelRect, reference: PixelRect, profile: WasherProfile,
): 'on' | 'off' | 'unclear' {
  const lampMean = meanChannel(frame, lamp, profile.channel);
  const refMean = meanChannel(frame, reference, profile.channel);
  // A fully clipped sample gives no usable contrast in this channel.
  if (lampMean === null || lampMean === 0 || lampMean === 255 ||
      refMean === null || refMean === 0 || refMean === 255) {
    return 'unclear';
  }
  const contrast = lampMean - refMean;
  if (contrast >= profile.onMin) return 'on';
  if (contrast <= profile.offMax) return 'off';
  return 'unclear';
}

export function read(frame: Frame, profile: WasherProfile): Observation {
  const { frameId, width, height, rgba, evidenceType } = frame;
  const unknown: Observation = {
    frameId, profileId: profile.id, evidenceType, value: 'unknown', reason: 'decode_failed',
  };
  const byteLength = width * height * 4;
  if (
    (evidenceType !== 'camera_pixels' && evidenceType !== 'sample_pixels') ||
    typeof frameId !== 'string' || !frameId.trim() ||
    !Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width <= 0 || height <= 0 ||
    !Number.isSafeInteger(byteLength) || !(rgba instanceof Uint8Array) || rgba.length !== byteLength
  ) {
    return unknown;
  }

  const cottonLamp = pixelRect(profile.cotton?.lamp, frame);
  const cottonRef = pixelRect(profile.cotton?.reference, frame);
  const quickLamp = pixelRect(profile.quickWash?.lamp, frame);
  const quickRef = pixelRect(profile.quickWash?.reference, frame);
  if (
    !cottonLamp || !cottonRef || !quickLamp || !quickRef ||
    overlaps(cottonLamp, quickLamp) ||
    overlaps(cottonLamp, cottonRef) || overlaps(cottonLamp, quickRef) ||
    overlaps(quickLamp, cottonRef) || overlaps(quickLamp, quickRef) ||
    !aligned(frame, profile)
  ) {
    return { ...unknown, reason: 'alignment_failed' };
  }

  const cotton = lampState(frame, cottonLamp, cottonRef, profile);
  const quick = lampState(frame, quickLamp, quickRef, profile);
  if (cotton === 'on' && quick === 'off') {
    return { ...unknown, value: 'other', reason: 'region_contrast' };
  }
  if (quick === 'on' && cotton === 'off') {
    return { ...unknown, value: 'quick_wash', reason: 'region_contrast' };
  }
  return { ...unknown, reason: 'ambiguous' };
}
