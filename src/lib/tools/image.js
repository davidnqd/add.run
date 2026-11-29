export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

// Missing width or height is derived to keep the aspect ratio.
export function targetSize(source, { width, height } = {}) {
  const size = {
    width: Math.round(width || (height ? source.width * height / source.height : source.width)),
    height: Math.round(height || (width ? source.height * width / source.width : source.height)),
  };
  if (!(size.width >= 1 && size.height >= 1 && size.width <= 16384 && size.height <= 16384)) throw new Error('Width and height must be between 1 and 16384');
  return size;
}

export function clampCrop(source, { x = 0, y = 0, width = source.width, height = source.height } = {}) {
  const left = Math.min(Math.max(0, Math.round(x)), source.width - 1);
  const top = Math.min(Math.max(0, Math.round(y)), source.height - 1);
  return {
    x: left,
    y: top,
    width: Math.min(Math.max(1, Math.round(width)), source.width - left),
    height: Math.min(Math.max(1, Math.round(height)), source.height - top),
  };
}

// Browser only. Re-encoding through a canvas drops the file's metadata.
export async function convertImage(file, { type = 'image/png', quality = 0.9, crop, width, height } = {}) {
  if (!IMAGE_TYPES.includes(type)) throw new Error('Choose PNG, JPEG or WebP');
  const bitmap = await createImageBitmap(file);
  const area = clampCrop(bitmap, crop);
  const size = targetSize(area, { width, height });
  const canvas = Object.assign(document.createElement('canvas'), size);
  const context = canvas.getContext('2d');
  // JPEG has no transparency, so fill with white first.
  if (type === 'image/jpeg') {
    context.fillStyle = '#fff';
    context.fillRect(0, 0, size.width, size.height);
  }
  context.drawImage(bitmap, area.x, area.y, area.width, area.height, 0, 0, size.width, size.height);
  bitmap.close();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, quality));
  // Browsers that can't encode a type silently return PNG instead.
  if (!blob || blob.type !== type) throw new Error(`This browser can't save ${type}`);
  return blob;
}
