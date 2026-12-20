export function imageExtension(bytes: Uint8Array, type: string, size: number) {
  if (size <= 0 || size > 5 * 1024 * 1024)
    throw new Error('Choose an image up to 5 MB.');
  if (
    type === 'image/jpeg' &&
    bytes[0] === 255 &&
    bytes[1] === 216 &&
    bytes[2] === 255
  )
    return 'jpg';
  if (
    type === 'image/png' &&
    [137, 80, 78, 71, 13, 10, 26, 10].every(
      (value, index) => bytes[index] === value,
    )
  )
    return 'png';
  if (
    type === 'image/webp' &&
    String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
  )
    return 'webp';
  throw new Error('Choose a valid JPEG, PNG or WebP image.');
}
export async function validateImageFile(file: File) {
  const extension = imageExtension(
    new Uint8Array(await file.slice(0, 12).arrayBuffer()),
    file.type,
    file.size,
  );
  const bitmap = await createImageBitmap(file);
  const pixels = bitmap.width * bitmap.height;
  bitmap.close();
  if (pixels > 16_000_000)
    throw new Error('Choose an image with at most 16 million pixels.');
  return extension;
}
