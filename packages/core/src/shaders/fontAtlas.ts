import * as THREE from 'three';

export const ASCII_RAMP =
  " .'`^\",:;Il!i><~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$";

export function createFontAtlasTexture(ramp: string = ASCII_RAMP): {
  texture: THREE.CanvasTexture;
  count: number;
} {
  const glyphW = 32;
  const glyphH = 40;
  const count = ramp.length;

  const canvas = document.createElement('canvas');
  canvas.width = glyphW * count;
  canvas.height = glyphH;

  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px "JetBrains Mono", "Fira Code", "DejaVu Sans Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < count; i++) {
    ctx.fillText(ramp[i], i * glyphW + glyphW * 0.5, glyphH * 0.52);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;

  return { texture, count };
}
