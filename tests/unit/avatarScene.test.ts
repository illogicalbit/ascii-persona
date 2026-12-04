import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('three', async () => {
  const actual = await vi.importActual<typeof import('three')>('three');
  class MockWebGLRenderer {
    domElement = document.createElement('canvas');
    outputColorSpace = '';
    setSize = vi.fn();
    setPixelRatio = vi.fn();
    setRenderTarget = vi.fn();
    clear = vi.fn();
    render = vi.fn();
    dispose = vi.fn();
    getRenderTarget = vi.fn(() => null);
    getContext = vi.fn(() => ({}));
  }
  return { ...actual, WebGLRenderer: MockWebGLRenderer };
});

vi.mock('three/examples/jsm/postprocessing/EffectComposer.js', () => ({
  EffectComposer: class {
    addPass = vi.fn();
    setSize = vi.fn();
    render = vi.fn();
    dispose = vi.fn();
  }
}));

import { AvatarScene } from '../../packages/core/src/engine/AvatarScene';

describe('AvatarScene', () => {
  it('initializes scene, updates uniforms, handles speak/stop, and disposes cleanly', async () => {
    const container = document.createElement('div');
    const statuses: boolean[] = [];

    const scene = new AvatarScene({
      container,
      deterministic: true,
      onStatusChange: (speaking) => statuses.push(speaking)
    });

    scene.setCellSize(10);
    scene.setSaturation(1.3);
    scene.setContrast(1.2);
    scene.setColorMode(1);
    scene.setDebugLandmarks(true);
    scene.setMuted(true);
    scene.setVoice('default');
    scene.setNeuralVoice('en-US-AriaNeural');
    scene.setCalibration({ eyeOffsetX: 0.01, eyeOffsetY: 0, eyeScale: 1, mouthOffsetY: 0 });

    scene.speak('Testing scene speech', true);
    scene.stop();
    expect(statuses).toContain(false);

    window.dispatchEvent(new Event('resize'));
    scene.dispose();
  });
});
