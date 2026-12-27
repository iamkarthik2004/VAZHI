import type { Rect } from '../contracts/guidance.ts';

export interface Size {
  width: number;
  height: number;
}

/** Maps a rectangle on the still to the viewport the image fills with `contain`. */
export function mapTarget(rect: Rect, image: Size, viewport: Size): Rect | null {
  const sizes = [image.width, image.height, viewport.width, viewport.height];
  if (!sizes.every((size) => Number.isFinite(size) && size > 0)) return null;
  const [left, top, width, height] = rect;
  if (!rect.every(Number.isFinite) || left < 0 || top < 0 || width <= 0 || height <= 0
    || left + width > 1 || top + height > 1) return null;
  const scale = Math.min(viewport.width / image.width, viewport.height / image.height);
  const displayWidth = image.width * scale;
  const displayHeight = image.height * scale;
  return [
    (viewport.width - displayWidth) / 2 + left * displayWidth,
    (viewport.height - displayHeight) / 2 + top * displayHeight,
    width * displayWidth,
    height * displayHeight,
  ];
}

export function centeredCrop(image: Size, panel: Size) {
  const ratio = panel.width / panel.height;
  const width = Math.max(1, Math.min(image.width, Math.round(image.height * ratio)));
  const height = Math.max(1, Math.min(image.height, Math.round(image.width / ratio)));
  return {
    originX: Math.floor((image.width - width) / 2),
    originY: Math.floor((image.height - height) / 2),
    width,
    height,
  };
}
