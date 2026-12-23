import { MAX_PHOTO } from './seal.ts';

/** Crops to a square, shrinks, and drops hidden details such as where the photo was taken. */
export async function shrink(file: Blob): Promise<Uint8Array> {
  const picture = await createImageBitmap(file).catch(() => { throw new Error('That file is not a photo this browser can open.'); });
  const side = Math.min(picture.width, picture.height), canvas = document.createElement('canvas');
  for (const size of [176, 144, 112, 88]) {
    canvas.width = canvas.height = size;
    const c = canvas.getContext('2d')!;
    c.imageSmoothingQuality = 'high';
    c.fillStyle = '#fff'; c.fillRect(0, 0, size, size);
    // Faces sit above the middle in most portraits.
    c.drawImage(picture, (picture.width - side) / 2, (picture.height - side) * 0.3, side, side, 0, 0, size, size);
    for (const quality of [0.86, 0.72, 0.58, 0.42]) {
      const make = (type: string) => new Promise<Blob | null>((done) => { canvas.toBlob(done, type, quality); });
      let blob = await make('image/webp');
      if (blob?.type !== 'image/webp') blob = await make('image/jpeg');
      if (blob && blob.size <= MAX_PHOTO) return new Uint8Array(await blob.arrayBuffer());
    }
  }
  throw new Error('That photo could not be made small enough. Try another.');
}
