import { vi } from 'vitest';

HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
  fillStyle: '',
  strokeStyle: '',
  lineWidth: 1,
  font: '',
  textAlign: 'left',
  textBaseline: 'alphabetic',
  fillRect: vi.fn(),
  fillText: vi.fn(),
  drawImage: vi.fn(),
  getImageData: vi.fn(() => ({ data: new Uint8ClampedArray([180, 130, 110, 255]) })),
  save: vi.fn(),
  restore: vi.fn(),
  beginPath: vi.fn(),
  moveTo: vi.fn(),
  lineTo: vi.fn(),
  quadraticCurveTo: vi.fn(),
  ellipse: vi.fn(),
  closePath: vi.fn(),
  clip: vi.fn(),
  stroke: vi.fn(),
  fill: vi.fn(),
  createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() }))
})) as unknown as typeof HTMLCanvasElement.prototype.getContext;
