import { describe, expect, it, vi } from 'vitest';
import { imageExtension, validateImageFile } from './image';

describe('product image validation', () => {
  it('rejects SVG, spoofed MIME and oversized uploads', () => {
    expect(() =>
      imageExtension(new Uint8Array([60, 115, 118, 103]), 'image/png', 4),
    ).toThrow();
    expect(() =>
      imageExtension(new Uint8Array([255, 216, 255]), 'image/svg+xml', 3),
    ).toThrow();
    expect(() =>
      imageExtension(
        new Uint8Array([255, 216, 255]),
        'image/jpeg',
        6 * 1024 * 1024,
      ),
    ).toThrow();
  });
  it('accepts only matching raster signatures', () => {
    expect(
      imageExtension(new Uint8Array([255, 216, 255]), 'image/jpeg', 100),
    ).toBe('jpg');
    expect(
      imageExtension(
        new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
        'image/png',
        100,
      ),
    ).toBe('png');
    expect(
      imageExtension(
        new TextEncoder().encode('RIFF0000WEBP'),
        'image/webp',
        100,
      ),
    ).toBe('webp');
  });
});
it('closes decoded bitmaps and rejects excessive raster dimensions', async () => {
  const close = vi.fn();
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn().mockResolvedValue({ width: 5000, height: 5000, close }),
  );
  const file = {
    type: 'image/png',
    size: 100,
    slice: () => ({
      arrayBuffer: async () =>
        new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]).buffer,
    }),
  } as unknown as File;
  try {
    await expect(validateImageFile(file)).rejects.toThrow('16 million');
    expect(close).toHaveBeenCalledOnce();
  } finally {
    vi.unstubAllGlobals();
  }
});
