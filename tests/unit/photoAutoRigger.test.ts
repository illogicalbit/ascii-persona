import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { PhotoAutoRigger } from '../../packages/core/src/engine/PhotoAutoRigger';

describe('PhotoAutoRigger', () => {
  it('builds a rigged mesh, applies calibrations, and renders blink/mouth frames', async () => {
    const rigger = new PhotoAutoRigger();
    vi.spyOn(rigger as any, 'loadImage').mockResolvedValue({ width: 512, height: 768 });

    const { mesh, status } = await rigger.buildFromImage('mock://portrait.png', true);
    expect(mesh.name).toBe('AutoRiggedPortraitHead');
    expect(status).toContain('Auto-rigged');

    const dict = mesh.morphTargetDictionary!;
    const inf = mesh.morphTargetInfluences!;
    expect(dict['jawOpen']).toBeDefined();
    expect(dict['eyeBlinkLeft']).toBeDefined();

    // Trigger onBeforeRender with active blink, jawOpen, and debug landmarks enabled
    inf[dict['eyeBlinkLeft']] = 0.85;
    inf[dict['jawOpen']] = 0.75;
    expect(() => {
      mesh.onBeforeRender(
        {} as THREE.WebGLRenderer,
        {} as THREE.Scene,
        {} as THREE.Camera,
        mesh.geometry,
        mesh.material as THREE.Material,
        null
      );
    }).not.toThrow();

    // Verify calibration updates & re-render
    mesh.userData.setCalibration({ eyeOffsetX: 0.01, eyeOffsetY: -0.02, eyeScale: 1.1, mouthOffsetY: 0.015 });
    mesh.userData.setDebugLandmarks(false);
    expect(() => {
      mesh.onBeforeRender(
        {} as THREE.WebGLRenderer,
        {} as THREE.Scene,
        {} as THREE.Camera,
        mesh.geometry,
        mesh.material as THREE.Material,
        null
      );
    }).not.toThrow();
  });
});
