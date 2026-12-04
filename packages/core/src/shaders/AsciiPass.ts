import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import vertexShader from './ascii.vert.glsl?raw';
import fragmentShader from './ascii.frag.glsl?raw';
import { createFontAtlasTexture } from './fontAtlas';

export interface AsciiPassOptions {
  cellSize?: number;
  contrast?: number;
  saturation?: number;
  brightness?: number;
  colorMode?: number;
}

export class AsciiPass extends Pass {
  private material: THREE.ShaderMaterial;
  private fsQuad: FullScreenQuad;
  private atlasTexture: THREE.CanvasTexture;

  constructor(width: number, height: number, options: AsciiPassOptions = {}) {
    super();
    const { texture, count } = createFontAtlasTexture();
    this.atlasTexture = texture;

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        tFontAtlas: { value: this.atlasTexture },
        uResolution: { value: new THREE.Vector2(width, height) },
        uCellSize: { value: options.cellSize ?? 7.0 },
        uAtlasCount: { value: count },
        uContrast: { value: options.contrast ?? 1.15 },
        uSaturation: { value: options.saturation ?? 1.18 },
        uBrightness: { value: options.brightness ?? 1.08 },
        uColorMode: { value: options.colorMode ?? 0 }
      },
      vertexShader,
      fragmentShader
    });

    this.fsQuad = new FullScreenQuad(this.material);
  }

  setSize(width: number, height: number): void {
    this.material.uniforms.uResolution.value.set(width, height);
  }

  setCellSize(size: number): void {
    this.material.uniforms.uCellSize.value = size;
  }

  setContrast(contrast: number): void {
    this.material.uniforms.uContrast.value = contrast;
  }

  setSaturation(saturation: number): void {
    this.material.uniforms.uSaturation.value = saturation;
  }

  setBrightness(brightness: number): void {
    this.material.uniforms.uBrightness.value = brightness;
  }

  setColorMode(mode: number): void {
    this.material.uniforms.uColorMode.value = mode;
  }

  render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget
  ): void {
    this.material.uniforms.tDiffuse.value = readBuffer.texture;
    if (this.renderToScreen) {
      renderer.setRenderTarget(null);
    } else {
      renderer.setRenderTarget(writeBuffer);
      if (this.clear) renderer.clear();
    }
    this.fsQuad.render(renderer);
  }

  dispose(): void {
    this.material.dispose();
    this.atlasTexture.dispose();
    this.fsQuad.dispose();
  }
}
