import { describe, it, expect } from 'vitest';
import { ASCII_RAMP, createFontAtlasTexture } from '../../packages/core/src/shaders/fontAtlas';
import { AsciiPass } from '../../packages/core/src/shaders/AsciiPass';

describe('ASCII Shader & Font Atlas', () => {
  it('defines a non-empty ASCII ramp from space to dense glyphs', () => {
    expect(ASCII_RAMP.length).toBeGreaterThan(50);
    expect(ASCII_RAMP.startsWith(' ')).toBe(true);
    expect(ASCII_RAMP.endsWith('$')).toBe(true);
  });

  it('creates a valid CanvasTexture atlas matching ramp length', () => {
    const { texture, count } = createFontAtlasTexture();
    expect(count).toBe(ASCII_RAMP.length);
    texture.dispose();
  });

  it('updates shader uniforms via setter methods cleanly', () => {
    const pass = new AsciiPass(800, 600, { cellSize: 8, contrast: 1.2, saturation: 1.1, colorMode: 0 });
    pass.setCellSize(12);
    pass.setContrast(1.4);
    pass.setSaturation(0.9);
    pass.setBrightness(1.1);
    pass.setColorMode(1);
    pass.setSize(1280, 720);

    const uniforms = (pass as any).material.uniforms;
    expect(uniforms.uCellSize.value).toBe(12);
    expect(uniforms.uContrast.value).toBe(1.4);
    expect(uniforms.uColorMode.value).toBe(1);
    pass.dispose();
  });
});
