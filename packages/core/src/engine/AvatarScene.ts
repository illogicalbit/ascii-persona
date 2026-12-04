import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { AsciiPass, AsciiPassOptions } from '../shaders/AsciiPass';
import { LipSyncController } from './LipSyncController';
import { SpeechQueue } from './SpeechQueue';
import { PhotoAutoRigger, CalibrationOffsets } from './PhotoAutoRigger';

export interface AvatarSceneOptions {
  container: HTMLElement;
  deterministic?: boolean;
  debugLandmarks?: boolean;
  ascii?: AsciiPassOptions;
  onStatusChange?: (speaking: boolean, activeText: string) => void;
}

export class AvatarScene {
  private container: HTMLElement;
  private deterministic: boolean;
  private debugLandmarks: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer;
  private asciiPass: AsciiPass;
  private lipSync: LipSyncController;
  private speechQueue: SpeechQueue;
  private autoRigger: PhotoAutoRigger;
  private avatarRoot: THREE.Object3D | null = null;
  private rafId: number | null = null;
  private clock = new THREE.Clock();
  private lastText = '';

  constructor(options: AvatarSceneOptions) {
    this.container = options.container;
    this.deterministic = options.deterministic ?? false;
    this.debugLandmarks = options.debugLandmarks ?? false;

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050505);

    this.camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 100);
    this.camera.position.set(0, 0, 3.2);

    const keyLight = new THREE.DirectionalLight(0xfff4ea, 1.4);
    keyLight.position.set(-1.5, 1.8, 3.2);
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbe8ff, 0.5);
    fillLight.position.set(1.8, -0.4, 2.5);
    this.scene.add(fillLight);

    const ambient = new THREE.AmbientLight(0xffffff, 0.45);
    this.scene.add(ambient);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    this.asciiPass = new AsciiPass(width, height, options.ascii);
    this.composer.addPass(this.asciiPass);

    this.lipSync = new LipSyncController();
    this.autoRigger = new PhotoAutoRigger();
    this.speechQueue = new SpeechQueue(
      (viseme, weight) => this.lipSync.setViseme(viseme, weight),
      (speaking) => options.onStatusChange?.(speaking, this.lastText)
    );

    window.addEventListener('resize', this.handleResize);
    this.startLoop();
  }

  public async loadPortraitUrl(url: string): Promise<void> {
    const { mesh } = await this.autoRigger.buildFromImage(url, this.debugLandmarks);
    this.setAvatarRoot(mesh);
    this.camera.position.set(0, 0, 3.2);
    this.camera.lookAt(0, 0, 0);
  }

  public async loadPortraitFile(file: File): Promise<void> {
    const url = URL.createObjectURL(file);
    try {
      await this.loadPortraitUrl(url);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  public async loadGlbFile(file: File): Promise<void> {
    const url = URL.createObjectURL(file);
    const loader = new GLTFLoader();
    try {
      const gltf = await loader.loadAsync(url);
      const root = gltf.scene;

      const box = new THREE.Box3().setFromObject(root);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const isFullBody = size.y > size.x * 1.6;
      const focusY = isFullBody ? box.max.y - size.y * 0.12 : center.y;
      const dist = isFullBody ? size.y * 0.32 : Math.max(size.x, size.y) * 1.45;

      this.setAvatarRoot(root);
      this.camera.position.set(center.x, focusY, center.z + dist);
      this.camera.lookAt(center.x, focusY, center.z);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  private setAvatarRoot(obj: THREE.Object3D): void {
    if (this.avatarRoot) {
      this.scene.remove(this.avatarRoot);
      this.disposeObject(this.avatarRoot);
    }
    this.avatarRoot = obj;
    this.scene.add(obj);
    this.lipSync.bindMeshes(obj);
  }

  public speak(text: string, interrupt = false): void {
    this.lastText = text;
    this.speechQueue.enqueue(text, interrupt);
  }

  public stop(): void {
    this.speechQueue.stop();
  }

  public setVoice(voiceURI: string): void {
    this.speechQueue.selectedVoiceURI = voiceURI;
  }

  public setNeuralVoice(voice: string): void {
    this.speechQueue.neuralVoice = voice;
  }

  public setMuted(muted: boolean): void {
    this.speechQueue.muted = muted;
  }

  public async speakAudioUrl(url: string, interrupt = true): Promise<void> {
    await this.speechQueue.playAudioUrl(url, interrupt);
  }

  public setCellSize(size: number): void {
    this.asciiPass.setCellSize(size);
  }

  public setSaturation(val: number): void {
    this.asciiPass.setSaturation(val);
  }

  public setContrast(val: number): void {
    this.asciiPass.setContrast(val);
  }

  public setColorMode(mode: number): void {
    this.asciiPass.setColorMode(mode);
  }

  public setCalibration(offsets: CalibrationOffsets): void {
    this.avatarRoot?.traverse((child) => {
      if (typeof child.userData?.setCalibration === "function") {
        child.userData.setCalibration(offsets);
      }
    });
  }

  public setDebugLandmarks(enabled: boolean): void {
    this.debugLandmarks = enabled;
    this.avatarRoot?.traverse((child) => {
      if (typeof child.userData?.setDebugLandmarks === "function") {
        child.userData.setDebugLandmarks(enabled);
      }
    });
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.asciiPass.setSize(w, h);
  };

  private startLoop(): void {
    const tick = () => {
      this.rafId = requestAnimationFrame(tick);
      const delta = Math.min(this.clock.getDelta(), 0.1);
      const elapsed = this.clock.getElapsedTime();

      if (this.avatarRoot && !this.deterministic) {
        this.avatarRoot.rotation.y = Math.sin(elapsed * 0.85) * 0.045;
        this.avatarRoot.rotation.x = Math.cos(elapsed * 0.65) * 0.025;
      }

      this.lipSync.update(delta, this.deterministic);
      this.composer.render();
    };
    tick();
  }

  private disposeObject(obj: THREE.Object3D): void {
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => m.dispose());
      }
    });
  }

  public dispose(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.speechQueue.stop();
    if (this.avatarRoot) this.disposeObject(this.avatarRoot);
    this.composer.dispose();
    this.renderer.dispose();
  }
}
