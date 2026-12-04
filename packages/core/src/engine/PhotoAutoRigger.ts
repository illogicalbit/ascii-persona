import * as THREE from 'three';
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
export interface CalibrationOffsets {
  eyeOffsetX: number;
  eyeOffsetY: number;
  eyeScale: number;
  mouthOffsetY: number;
}

export interface AutoRigResult {
mesh: THREE.Mesh;
status: string;
}
interface Landmark {
x: number;
y: number;
z: number;
}
// MediaPipe exact 16-point eye contour loops (clockwise from outer/inner corner)
const LEFT_EYE_LOOP = Array.of(33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7);
const RIGHT_EYE_LOOP = Array.of(362, 398, 384, 385, 386, 387, 388, 466, 263, 249, 390, 373, 374, 380, 381, 382);
const INNER_LIP_LOOP = Array.of(78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95);
export class PhotoAutoRigger {
private landmarker: FaceLandmarker | null = null;
private async getLandmarker(): Promise<FaceLandmarker | null> {
if (this.landmarker) return this.landmarker;
try {
const vision = await FilesetResolver.forVisionTasks(
'jsdelivr.net'
);
this.landmarker = await FaceLandmarker.createFromOptions(vision, {
baseOptions: {
modelAssetPath:
'googleapis.com',
delegate: 'GPU',
},
outputFaceBlendshapes: false,
runningMode: 'IMAGE',
numFaces: 1,
});
return this.landmarker;
} catch {
return null;
}
}
public async buildFromImage(imageUrl: string, showDebugLandmarks = false): Promise<AutoRigResult> {
const img = await this.loadImage(imageUrl);
const w = img.width || 900;
const h = img.height || 1600;
let landmarks: Landmark[] | null = null;
let status = 'Auto-rigged (Calibrated Landmarks)';
const detector = await this.getLandmarker();
if (detector) {
const res = detector.detect(img);
const firstFace = res.faceLandmarks?.at(0);
if (firstFace && firstFace.length > 0) {
landmarks = firstFace;
status = 'Auto-rigged (MediaPipe 478 Landmarks)';
}
}
const getPt = (idx: number, fallback: { x: number; y: number }) => {
const pt = landmarks?.at(idx);
return pt ? { x: pt.x, y: pt.y } : fallback;
};
// Dynamic canvas texture so eyelids and inner mouth cavity composite cleanly at exact pixel coordinates
const dynCanvas = document.createElement('canvas');
dynCanvas.width = w;
dynCanvas.height = h;
const ctx = dynCanvas.getContext('2d')!;
ctx.drawImage(img, 0, 0, w, h);
const sampleHex = (nx: number, ny: number, darken = 1.0): string => {
const px = Math.min(w - 1, Math.max(0, Math.floor(nx * w)));
const py = Math.min(h - 1, Math.max(0, Math.floor(ny * h)));
const d = Array.from(ctx.getImageData(px, py, 1, 1).data);
const r = Math.round((d.at(0) ?? 180) * darken);
const g = Math.round((d.at(1) ?? 130) * darken);
const b = Math.round((d.at(2) ?? 110) * darken);
          return "rgb(" + r + ", " + g + ", " + b + ")";
};
const buildLoop = (indices: number[], fallbackCenter: { x: number; y: number }, rx: number, ry: number) => {
if (landmarks && landmarks.length >= 468) {
return indices.map((idx) => {
const p = landmarks!.at(idx)!;
return { x: p.x * w, y: p.y * h };
});
}
return indices.map((_, k) => {
const ang = (k / indices.length) * Math.PI * 2 - Math.PI;
return {
x: (fallbackCenter.x + Math.cos(ang) * rx) * w,
y: (fallbackCenter.y + Math.sin(ang) * ry) * h,
};
});
};
const lTop = getPt(159, { x: 0.392, y: 0.382 });
const lBot = getPt(145, { x: 0.392, y: 0.408 });
const rTop = getPt(386, { x: 0.608, y: 0.382 });
const rBot = getPt(374, { x: 0.608, y: 0.408 });
const mLeft = getPt(61, { x: 0.405, y: 0.566 });
const mRight = getPt(291, { x: 0.595, y: 0.566 });
const mUpper = getPt(13, { x: 0.500, y: 0.563 });
const mLower = getPt(14, { x: 0.500, y: 0.569 });
const chin = getPt(152, { x: 0.500, y: 0.705 });
const noseTip = getPt(1, { x: 0.500, y: 0.485 });
const baseLeftPoly = buildLoop(LEFT_EYE_LOOP, { x: 0.392, y: 0.395 }, 0.052, 0.015);
    const baseRightPoly = buildLoop(RIGHT_EYE_LOOP, { x: 0.608, y: 0.395 }, 0.052, 0.015);
    const baseMouthPoly = buildLoop(INNER_LIP_LOOP, { x: 0.500, y: 0.566 }, 0.088, 0.008);

    let offsets: CalibrationOffsets = { eyeOffsetX: 0, eyeOffsetY: 0, eyeScale: 1.0, mouthOffsetY: 0 };
    let offsetsDirty = false;

    const transformPoly = (
      poly: Array<{ x: number; y: number }>,
      ox: number,
      oy: number,
      scale: number
    ) => {
      let cx = 0;
      let cy = 0;
      for (const p of poly) { cx += p.x; cy += p.y; }
      cx /= poly.length;
      cy /= poly.length;
      return poly.map((p) => ({
        x: cx + (p.x - cx) * scale + ox * w,
        y: cy + (p.y - cy) * scale + oy * h,
      }));
    };

    let leftEyePoly = baseLeftPoly;
    let rightEyePoly = baseRightPoly;
    let mouthPoly = baseMouthPoly;
const leftLidTopColor = sampleHex(lTop.x, Math.max(0.02, lTop.y - 0.014), 0.96);
const leftLidBotColor = sampleHex(lTop.x, Math.max(0.02, lTop.y - 0.007), 0.82);
const rightLidTopColor = sampleHex(rTop.x, Math.max(0.02, rTop.y - 0.014), 0.96);
const rightLidBotColor = sampleHex(rTop.x, Math.max(0.02, rTop.y - 0.007), 0.82);
const texture = new THREE.CanvasTexture(dynCanvas);
texture.flipY = true;
texture.colorSpace = THREE.SRGBColorSpace;
texture.needsUpdate = true;
const mouthCenter = {
x: (mLeft.x + mRight.x) * 0.5,
y: (mUpper.y + mLower.y) * 0.5,
rx: Math.abs(mRight.x - mLeft.x) * 0.62,
chinY: chin.y,
};
const aspect = w / h;
const height = 2.0;
const width = height * aspect;
const segX = 128;
const segY = 160;
const geometry = new THREE.PlaneGeometry(width, height, segX, segY);
const pos = geometry.attributes.position;
const count = pos.count;
for (let i = 0; i < count; i++) {
const vx = pos.getX(i);
const vy = pos.getY(i);
const u = vx / width + 0.5;
const v = 0.5 - vy / height;
const dxHead = (u - mouthCenter.x) / 0.32;
const dyHead = (v - 0.47) / 0.40;
const headDist = Math.sqrt(dxHead * dxHead + dyHead * dyHead);
let z = Math.max(0, 1 - headDist * headDist) * 0.24;
const dxNose = (u - noseTip.x) / 0.052;
const dyNose = (v - (noseTip.y - 0.025)) / 0.08;
const noseDist = Math.sqrt(dxNose * dxNose + dyNose * dyNose);
z += Math.max(0, 1 - noseDist * noseDist) * 0.095;
pos.setZ(i, z);
}
geometry.computeVertexNormals();
// Smooth Gaussian organic jaw & cheek deformation (eliminates ventriloquist dummy edges)
const jawOpen = new Float32Array(count * 3);
const visemeAA = new Float32Array(count * 3);
const visemeO = new Float32Array(count * 3);
const visemeE = new Float32Array(count * 3);
for (let i = 0; i < count; i++) {
const vx = pos.getX(i);
const vy = pos.getY(i);
const u = vx / width + 0.5;
const v = 0.5 - vy / height;
const dx = (u - mouthCenter.x) / (mouthCenter.rx * 1.45);
const dy = (v - (mouthCenter.y + 0.042)) / 0.075;
const gauss = Math.exp(-(dx * dx * 1.35 + dy * dy * 1.65));
// Fade to zero above the upper lip seam so the nose & upper lip never pull down
const seamFade = THREE.MathUtils.smoothstep(v, mouthCenter.y - 0.008, mouthCenter.y + 0.016);
const weight = gauss * seamFade;
if (weight > 0.001) {
const drop = -weight * 0.008;
jawOpen.set(Float32Array.of(0, drop, 0), i * 3);
visemeAA.set(Float32Array.of(0, drop * 1.15, 0), i * 3);
visemeO.set(
Float32Array.of(-(u - mouthCenter.x) * weight * 0.14, drop * 0.92, 0),
i * 3
);
visemeE.set(
Float32Array.of((u - mouthCenter.x) * weight * 0.14, drop * 0.52, 0),
i * 3
);
}
}
const makeAttr = (arr: Float32Array, name: string) => {
const attr = new THREE.BufferAttribute(arr, 3);
attr.name = name;
return attr;
};
geometry.morphAttributes.position = Array.of(
makeAttr(jawOpen, 'jawOpen'),
makeAttr(visemeAA, 'viseme_aa'),
makeAttr(visemeO, 'viseme_O'),
makeAttr(visemeE, 'viseme_E')
);
geometry.morphTargetsRelative = true;
const material = new THREE.MeshLambertMaterial({
map: texture,
emissiveMap: texture,
emissive: new THREE.Color(0xffffff),
emissiveIntensity: 0.65,
side: THREE.DoubleSide,
});
const mesh = new THREE.Mesh(geometry, material);
mesh.name = 'AutoRiggedPortraitHead';
mesh.updateMorphTargets();
// Attach per-frame dynamic canvas updater so blinks & inner mouth cavity render cleanly on both eyes
let lastBlink = -1;
let lastMouth = -1;
        let debugEnabled = showDebugLandmarks;
        let lastDebug = !showDebugLandmarks;

        const drawDebugContours = () => {
          if (!debugEnabled) return;
          ctx.save();
          ctx.lineWidth = Math.max(2, Math.round(w * 0.004));
          ctx.strokeStyle = "#00f5d4";
          for (const poly of Array.of(leftEyePoly, rightEyePoly)) {
            ctx.beginPath();
            poly.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
            ctx.closePath();
            ctx.stroke();
          }
          ctx.strokeStyle = "#ff6b6b";
          ctx.beginPath();
          mouthPoly.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        };
const drawEyeBlink = (
poly: Array<{ x: number; y: number }>,
blinkAmt: number,
topCol: string,
botCol: string
) => {
if (blinkAmt <= 0.01 || poly.length < 4) return;
ctx.save();
ctx.beginPath();
poly.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
ctx.closePath();
ctx.clip();
let minY = Infinity;
let maxY = -Infinity;
for (const pt of poly) {
if (pt.y < minY) minY = pt.y;
if (pt.y > maxY) maxY = pt.y;
}
const sweepY = minY + (maxY - minY) * Math.min(1, blinkAmt * 1.08);
const grad = ctx.createLinearGradient(0, minY, 0, sweepY);
grad.addColorStop(0, topCol);
grad.addColorStop(0.85, botCol);
grad.addColorStop(1, '#1c100d');
ctx.fillStyle = grad;
ctx.fillRect(0, minY - 2, w, sweepY - minY + 4);
ctx.restore();
};
const drawMouthCavity = (openAmt: number) => {
          if (openAmt <= 0.02 || mouthPoly.length < 4) return;

          let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
          for (const pt of mouthPoly) {
            if (pt.x < minX) minX = pt.x;
            if (pt.x > maxX) maxX = pt.x;
            if (pt.y < minY) minY = pt.y;
            if (pt.y > maxY) maxY = pt.y;
          }

          const cx = (minX + maxX) * 0.5;
          const seamY = (minY + maxY) * 0.5;
          const mouthW = Math.max(24, (maxX - minX) * 1.38);
          const dropPx = openAmt * h * 0.032;
          const chinSliceH = h * 0.14;

          // 1. Translate the lower lip & chin block downward rigidly so the lower lip never stretches
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(cx, seamY + dropPx + chinSliceH * 0.42, mouthW * 0.58, chinSliceH * 0.52, 0, 0, Math.PI * 2);
          ctx.clip();
          ctx.drawImage(
            img,
            cx - mouthW * 0.65, seamY, mouthW * 1.3, chinSliceH,
            cx - mouthW * 0.65, seamY + dropPx, mouthW * 1.3, chinSliceH
          );
          ctx.restore();

          // 2. Paint the dark inner mouth cavity + subtle upper teeth in the separated gap
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(cx - mouthW * 0.44, seamY + 1);
          ctx.quadraticCurveTo(cx, seamY - dropPx * 0.12, cx + mouthW * 0.44, seamY + 1);
          ctx.quadraticCurveTo(cx, seamY + dropPx * 1.18, cx - mouthW * 0.44, seamY + 1);
          ctx.closePath();
          ctx.fillStyle = "#190709";
          ctx.fill();

          if (dropPx > 4) {
            ctx.clip();
            ctx.fillStyle = "rgba(220, 210, 204, 0.85)";
            ctx.fillRect(cx - mouthW * 0.24, seamY, mouthW * 0.48, Math.min(dropPx * 0.34, h * 0.009));
          }
          ctx.restore();
        };

        mesh.onBeforeRender = () => {
const dict = mesh.morphTargetDictionary;
const inf = mesh.morphTargetInfluences;
if (!dict || !inf) return;
const blinkL = inf.at(dict['eyeBlinkLeft'] ?? -1) ?? 0;
const blinkR = inf.at(dict['eyeBlinkRight'] ?? -1) ?? 0;
const blink = Math.max(blinkL, blinkR);
const jaw = inf.at(dict['jawOpen'] ?? -1) ?? 0;
if (Math.abs(blink - lastBlink) > 0.008 || Math.abs(jaw - lastMouth) > 0.008 || debugEnabled !== lastDebug || offsetsDirty) {
lastBlink = blink;
lastMouth = jaw;
ctx.drawImage(img, 0, 0, w, h);
drawMouthCavity(jaw);
drawEyeBlink(leftEyePoly, blink, leftLidTopColor, leftLidBotColor);
drawEyeBlink(rightEyePoly, blink, rightLidTopColor, rightLidBotColor);
            drawDebugContours();
            lastDebug = debugEnabled;
        offsetsDirty = false;
texture.needsUpdate = true;
}
};
// Ensure eyeBlinkLeft & eyeBlinkRight exist in morphTargetDictionary so LipSyncController updates them
const dummyBlinkL = new Float32Array(count * 3);
const dummyBlinkR = new Float32Array(count * 3);
geometry.morphAttributes.position.push(
          makeAttr(dummyBlinkL, 'eyeBlinkLeft'),
makeAttr(dummyBlinkR, 'eyeBlinkRight')
);
mesh.updateMorphTargets();
const rebuildMouthMorphs = (yOffset: number) => {
      const targetMouthY = mouthCenter.y + yOffset;
      const attrs = geometry.morphAttributes.position as THREE.BufferAttribute[];
      const jawAttr = attrs.at(0);
      const aaAttr = attrs.at(1);
      const oAttr = attrs.at(2);
      const eAttr = attrs.at(3);
      if (!jawAttr || !aaAttr || !oAttr || !eAttr) return;

      const jawArr = jawAttr.array as Float32Array;
      const aaArr = aaAttr.array as Float32Array;
      const oArr = oAttr.array as Float32Array;
      const eArr = eAttr.array as Float32Array;

      for (let i = 0; i < count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const u = vx / width + 0.5;
        const v = 0.5 - vy / height;

        const dx = (u - mouthCenter.x) / (mouthCenter.rx * 1.45);
        const dy = (v - (targetMouthY + 0.042)) / 0.075;
        const gauss = Math.exp(-(dx * dx * 1.35 + dy * dy * 1.65));
        const seamFade = THREE.MathUtils.smoothstep(v, targetMouthY - 0.008, targetMouthY + 0.016);
        const weight = gauss * seamFade;

        if (weight > 0.001) {
          const drop = -weight * 0.008;
          jawArr.set(Float32Array.of(0, drop, 0), i * 3);
          aaArr.set(Float32Array.of(0, drop * 1.15, 0), i * 3);
          oArr.set(Float32Array.of(-(u - mouthCenter.x) * weight * 0.14, drop * 0.92, 0), i * 3);
          eArr.set(Float32Array.of((u - mouthCenter.x) * weight * 0.14, drop * 0.52, 0), i * 3);
        } else {
          jawArr.set(Float32Array.of(0, 0, 0), i * 3);
          aaArr.set(Float32Array.of(0, 0, 0), i * 3);
          oArr.set(Float32Array.of(0, 0, 0), i * 3);
          eArr.set(Float32Array.of(0, 0, 0), i * 3);
        }
      }

      jawAttr.needsUpdate = true;
      aaAttr.needsUpdate = true;
      oAttr.needsUpdate = true;
      eAttr.needsUpdate = true;
    };

    mesh.userData.setCalibration = (next: CalibrationOffsets) => {
      offsets = next;
      leftEyePoly = transformPoly(baseLeftPoly, -next.eyeOffsetX, next.eyeOffsetY, next.eyeScale);
      rightEyePoly = transformPoly(baseRightPoly, next.eyeOffsetX, next.eyeOffsetY, next.eyeScale);
      mouthPoly = transformPoly(baseMouthPoly, 0, next.mouthOffsetY, 1.0);
      offsetsDirty = true;
      rebuildMouthMorphs(next.mouthOffsetY);
    };
    mesh.userData.setDebugLandmarks = (val: boolean) => {
          debugEnabled = val;
        };
        return { mesh, status };
}
private loadImage(url: string): Promise<HTMLImageElement> {
return new Promise((resolve, reject) => {
const img = new Image();
img.crossOrigin = 'anonymous';
img.onload = () => resolve(img);
img.onerror = reject;
img.src = url;
});
}
}
