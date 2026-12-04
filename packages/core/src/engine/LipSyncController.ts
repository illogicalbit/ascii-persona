import * as THREE from 'three';

export class LipSyncController {
  private meshes: THREE.Mesh[] = [];
  private currentWeights: Record<string, number> = {};
  private targetWeights: Record<string, number> = {};
  private blinkTimer = 0;
  private nextBlinkAt = 2.8;
  private blinkPhase = -1;

  public bindMeshes(root: THREE.Object3D): void {
    this.meshes = [];
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
          this.meshes.push(mesh);
        }
      }
    });
  }

  public setViseme(viseme: string, weight: number): void {
    for (const key of Object.keys(this.targetWeights)) {
      if (!key.startsWith('eyeBlink')) {
        this.targetWeights[key] = 0;
      }
    }

    if (viseme === 'viseme_sil' || weight <= 0) {
      this.targetWeights['jawOpen'] = 0;
      return;
    }

    this.targetWeights[viseme] = weight;
    // Always drive jawOpen alongside visemes so both auto-rigged photos and GLBs animate
    const jawScale = viseme === 'viseme_PP' ? 0.15 : viseme === 'viseme_E' ? 0.55 : 0.85;
    this.targetWeights['jawOpen'] = weight * jawScale;
  }

  public update(delta: number, deterministic = false): void {
    if (deterministic) {
      this.targetWeights['eyeBlinkLeft'] = 0;
      this.targetWeights['eyeBlinkRight'] = 0;
      this.targetWeights['jawOpen'] = 0.65;
      this.targetWeights['viseme_aa'] = 0.65;
    } else {
      this.updateBlink(delta);
    }

    const damping = Math.min(1, delta * 24);
    const allKeys = new Set([
      ...Object.keys(this.currentWeights),
      ...Object.keys(this.targetWeights),
    ]);

    for (const key of allKeys) {
      const current = this.currentWeights[key] ?? 0;
      const target = this.targetWeights[key] ?? 0;
      const next = current + (target - current) * damping;
      this.currentWeights[key] = Math.abs(next) < 0.001 ? 0 : next;
    }

    for (const mesh of this.meshes) {
      const dict = mesh.morphTargetDictionary!;
      const influences = mesh.morphTargetInfluences!;
      for (const [name, val] of Object.entries(this.currentWeights)) {
        const idx = dict[name];
        if (idx !== undefined) {
          influences[idx] = val;
        }
      }
    }
  }

  private updateBlink(delta: number): void {
    this.blinkTimer += delta;
    if (this.blinkPhase < 0 && this.blinkTimer >= this.nextBlinkAt) {
      this.blinkPhase = 0;
      this.blinkTimer = 0;
      this.nextBlinkAt = 2.6 + Math.random() * 2.4;
    }

    if (this.blinkPhase >= 0) {
      this.blinkPhase += delta / 0.16; // 160ms natural blink duration
      if (this.blinkPhase >= 1) {
        this.blinkPhase = -1;
        this.targetWeights['eyeBlinkLeft'] = 0;
        this.targetWeights['eyeBlinkRight'] = 0;
      } else {
        const blinkVal = Math.sin(this.blinkPhase * Math.PI);
        this.targetWeights['eyeBlinkLeft'] = blinkVal;
        this.targetWeights['eyeBlinkRight'] = blinkVal;
      }
    }
  }
}
