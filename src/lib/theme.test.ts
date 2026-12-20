import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
const css = readFileSync('src/index.css', 'utf8');
const colors = Object.fromEntries(
  [...css.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6});/g)].map(
    ([, name, color]) => [name, color],
  ),
);
function luminance(hex: string) {
  const channels = [1, 3, 5]
    .map((offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255)
    .map((value) =>
      value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
    );
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
it('keeps theme text and control boundaries above WCAG AA contrast thresholds', () => {
  const ratio = (a: string, b: string) =>
    (Math.max(luminance(a), luminance(b)) + 0.05) /
    (Math.min(luminance(a), luminance(b)) + 0.05);
  for (const foreground of [
    'foreground',
    'muted-foreground',
    'primary-solid',
    'danger',
    'success',
    'warning',
    'info',
  ]) {
    for (const background of ['surface', 'background', 'surface-muted'])
      expect(
        ratio(colors[foreground], colors[background]),
        `${foreground} on ${background}`,
      ).toBeGreaterThanOrEqual(4.5);
  }
  expect(ratio('#ffffff', colors['primary-solid'])).toBeGreaterThanOrEqual(4.5);
  expect(ratio(colors['input-border'], colors.surface)).toBeGreaterThanOrEqual(
    3,
  );
  expect(ratio(colors.focus, colors.surface)).toBeGreaterThanOrEqual(3);
});
