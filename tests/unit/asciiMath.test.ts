import { describe, it, expect } from 'vitest';
import { ASCII_RAMP } from '../../packages/core/src/shaders/fontAtlas';

function mapLuminanceToChar(r: number, g: number, b: number): string {
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const clamped = Math.min(0.999, Math.max(0, lum));
  const idx = Math.floor(clamped * ASCII_RAMP.length);
  return ASCII_RAMP[idx];
}

describe('ASCII Luminance & Ramp Mapping', () => {
  it('orders ramp from space to dense glyph', () => {
    expect(ASCII_RAMP[0]).toBe(' ');
    expect(ASCII_RAMP[ASCII_RAMP.length - 1]).toBe('$');
  });

  it('clamps pure black and pure white within valid ramp bounds', () => {
    expect(mapLuminanceToChar(0, 0, 0)).toBe(' ');
    expect(mapLuminanceToChar(255, 255, 255)).toBe('$');
  });

  it('maps mid-tone skin colors to intermediate density characters', () => {
    const ch = mapLuminanceToChar(210, 148, 122);
    const idx = ASCII_RAMP.indexOf(ch);
    expect(idx).toBeGreaterThan(15);
    expect(idx).toBeLessThan(ASCII_RAMP.length - 5);
  });
});
