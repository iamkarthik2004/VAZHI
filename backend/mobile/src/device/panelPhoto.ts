import { randomUUID } from 'expo-crypto';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { decode } from 'jpeg-js';
import type { Frame } from '../contracts/guidance.ts';
import type { PanelPhoto } from '../session/scanner.ts';
import { centeredCrop } from './geometry.ts';

const referenceSize = { width: 1200, height: 600 };
const maxJpegBytes = 1024 * 1024;

export function releaseTemporaryFile(uri: string) {
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Cache eviction is left to the device if the file no longer can be deleted.
  }
}

export async function preparePanelPhoto(uri: string, evidenceType: PanelPhoto['evidenceType']): Promise<PanelPhoto> {
  const source = ImageManipulator.manipulate(uri);
  try {
    const oriented = await source.renderAsync();
    try {
      const crop = centeredCrop(oriented, referenceSize);
      const edits = ImageManipulator.manipulate(oriented);
      try {
        const resized = await edits.crop(crop)
          .resize({ width: Math.min(referenceSize.width, crop.width) })
          .renderAsync();
        try {
          const image = await resized.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
          const file = new File(image.uri);
          if (!file.exists || !file.size || file.size > maxJpegBytes) {
            releaseTemporaryFile(image.uri);
            throw new Error('Invalid panel crop size');
          }
          return { uri: image.uri, width: image.width, height: image.height, frameId: randomUUID(), evidenceType };
        } finally {
          resized.release();
        }
      } finally {
        edits.release();
      }
    } finally {
      oriented.release();
    }
  } finally {
    source.release();
  }
}

export async function decodePanelPhoto(photo: PanelPhoto): Promise<Frame> {
  const bytes = await new File(photo.uri).bytes();
  const rgba = decode(bytes, { useTArray: true, formatAsRGBA: true, tolerantDecoding: false,
    maxResolutionInMP: 2, maxMemoryUsageInMB: 32 });
  if (rgba.width !== photo.width || rgba.height !== photo.height) throw new Error('Panel dimensions changed');
  return { frameId: photo.frameId, evidenceType: photo.evidenceType, width: rgba.width, height: rgba.height, rgba: rgba.data };
}
