// Two sizes of somebody's photo, made in the browser: one for lists and one for a page of its own. What the camera has
// written into the file, like the place where it was taken, is not in them.
const BIG = { wide: 800, high: 600, most: 400 * 1024 };
const SMALL = { wide: 240, high: 240, most: 60 * 1024 };

async function cut(photo: ImageBitmap, { wide, high, most }: typeof BIG): Promise<Blob | null> {
  const canvas = Object.assign(document.createElement('canvas'), { width: wide, height: high });
  const scale = Math.max(wide / photo.width, high / photo.height);
  const [w, h] = [photo.width * scale, photo.height * scale];
  const pen = canvas.getContext('2d')!;
  pen.imageSmoothingQuality = 'high';
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, wide, high);
  pen.drawImage(photo, (wide - w) / 2, (high - h) / 2, w, h);
  const write = (kind: string, quality: number) => new Promise<Blob | null>((done) => canvas.toBlob(done, kind, quality));
  for (let quality = 0.82; quality > 0.3; quality -= 0.13) {
    // Not every browser can write WebP. Then it sends something else, without a word.
    let file = await write('image/webp', quality);
    if (file?.type !== 'image/webp') file = await write('image/jpeg', quality);
    if (file && file.size <= most) return file;
  }
  return null;
}

/** Nothing when it is not a photo. */
export async function shrink(file: Blob): Promise<{ small: Blob; big: Blob } | null> {
  const photo = await createImageBitmap(file).catch(() => null);
  if (!photo) return null;
  const [small, big] = [await cut(photo, SMALL), await cut(photo, BIG)];
  photo.close();
  return small && big ? { small, big } : null;
}
