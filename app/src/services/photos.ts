import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';

import { newId } from '../utils/id';

const MAX_SIDE = 1280; // plenty for food recognition; keeps upload and token cost low

function photoDir(): Directory {
  const dir = new Directory(Paths.document, 'meal-photos');
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}

/**
 * Keep a durable copy of a just-taken photo, resized to MAX_SIDE.
 * Camera/picker URIs live in the cache and can vanish, so drafts point at this copy.
 */
export async function keepPhoto(uri: string): Promise<string> {
  const ctx = ImageManipulator.manipulate(uri);
  const img0 = await ctx.renderAsync();
  const tooBig = Math.max(img0.width, img0.height) > MAX_SIDE;
  let img = img0;
  if (tooBig) {
    const ctx2 = ImageManipulator.manipulate(uri);
    ctx2.resize(img0.width >= img0.height ? { width: MAX_SIDE } : { height: MAX_SIDE });
    img = await ctx2.renderAsync();
  }
  if (Platform.OS === 'web') {
    const saved = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.75, base64: true });
    return saved.base64 ? `data:image/jpeg;base64,${saved.base64}` : saved.uri;
  }
  const saved = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.75 });
  const dest = new File(photoDir(), `${newId('p')}.jpg`);
  await new File(saved.uri).copy(dest);
  return dest.uri;
}

/** Base64 (no data: prefix) for sending to Claude. */
export async function photoBase64(uri: string): Promise<string> {
  if (uri.startsWith('data:')) return uri.slice(uri.indexOf(',') + 1);
  return new File(uri).base64();
}

export function deletePhoto(uri?: string): void {
  if (!uri || uri.startsWith('data:') || Platform.OS === 'web') return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // already gone
  }
}

export function deleteAllPhotos(): void {
  if (Platform.OS === 'web') return;
  try {
    const dir = new Directory(Paths.document, 'meal-photos');
    if (dir.exists) dir.delete();
  } catch {
    // nothing to delete
  }
}
