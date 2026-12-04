import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { LipSyncController } from '../../packages/core/src/engine/LipSyncController';

function createMockRig() {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const names = ['eyeBlinkLeft', 'eyeBlinkRight', 'jawOpen', 'viseme_aa', 'viseme_O', 'viseme_E', 'viseme_PP'];
  geo.morphAttributes.position = names.map((name) => {
    const attr = new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3);
    attr.name = name;
    return attr;
  });
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial());
  mesh.updateMorphTargets();
  const group = new THREE.Group();
  group.add(mesh);
  return { group, mesh };
}

describe('LipSyncController', () => {
  it('binds morph targets across nested Three.js groups', () => {
    const { group, mesh } = createMockRig();
    const ctrl = new LipSyncController();
    ctrl.bindMeshes(group);
    ctrl.setViseme('viseme_aa', 0.8);
    ctrl.update(0.2);

    const dict = mesh.morphTargetDictionary!;
    const inf = mesh.morphTargetInfluences!;
    expect(inf.at(dict['viseme_aa'])).toBeGreaterThan(0.5);
    expect(inf.at(dict['jawOpen'])).toBeGreaterThan(0.4);
  });

  it('scales jawOpen smaller for bilabials than open vowels', () => {
    const { group, mesh } = createMockRig();
    const ctrl = new LipSyncController();
    ctrl.bindMeshes(group);

    ctrl.setViseme('viseme_PP', 1.0);
    ctrl.update(0.5);
    const closedJaw = mesh.morphTargetInfluences!.at(mesh.morphTargetDictionary!['jawOpen'])!;

    ctrl.setViseme('viseme_aa', 1.0);
    ctrl.update(0.5);
    const openJaw = mesh.morphTargetInfluences!.at(mesh.morphTargetDictionary!['jawOpen'])!;

    expect(closedJaw).toBeLessThan(0.25);
    expect(openJaw).toBeGreaterThan(0.75);
  });

  it('locks deterministic pose when deterministic mode is enabled', () => {
    const { group, mesh } = createMockRig();
    const ctrl = new LipSyncController();
    ctrl.bindMeshes(group);
    ctrl.update(0.5, true);

    const dict = mesh.morphTargetDictionary!;
    const inf = mesh.morphTargetInfluences!;
    expect(inf.at(dict['eyeBlinkLeft'])).toBe(0);
    expect(inf.at(dict['eyeBlinkRight'])).toBe(0);
    expect(inf.at(dict['jawOpen'])).toBeCloseTo(0.65, 2);
  });

  it('triggers autonomous eye blinks over a 5-second timeline', () => {
    const { group, mesh } = createMockRig();
    const ctrl = new LipSyncController();
    ctrl.bindMeshes(group);

    let maxBlink = 0;
    for (let i = 0; i < 320; i++) {
      ctrl.update(0.016, false);
      const b = mesh.morphTargetInfluences!.at(mesh.morphTargetDictionary!['eyeBlinkLeft'])!;
      if (b > maxBlink) maxBlink = b;
    }
    expect(maxBlink).toBeGreaterThan(0.5);
  });
});
