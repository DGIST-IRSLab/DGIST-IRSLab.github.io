import React, { useEffect, useId, useRef } from 'react';

/**
 * Synthesizes a bright, magical "뾰로롱~" celesta arpeggio via Web Audio API.
 */
export function playPosePpyororongChime(opening = true) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = opening
      ? [1046.5, 1318.5, 1568.0, 1975.5, 2093.0, 2637.0] // C6 -> E6 -> G6 -> B6 -> C7 -> E7 ("뾰로롱~✨")
      : [1568.0, 1318.5, 1046.5]; // G6 -> E6 -> C6

    notes.forEach((freq, idx) => {
      const t0 = now + idx * 0.052;
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();
      const overtoneGain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.012, t0 + 0.2);

      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2, t0);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.06, t0 + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.25);

      overtoneGain.gain.setValueAtTime(0.0001, t0);
      overtoneGain.gain.linearRampToValueAtTime(0.018, t0 + 0.01);
      overtoneGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);

      osc.connect(gain);
      overtone.connect(overtoneGain);
      gain.connect(ctx.destination);
      overtoneGain.connect(ctx.destination);

      osc.start(t0);
      overtone.start(t0);
      osc.stop(t0 + 0.27);
      overtone.stop(t0 + 0.18);
    });

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 950);
  } catch {
    // Ignore audio errors if blocked by browser autoplay policy
  }
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface ProjectedPt {
  x: number;
  y: number;
  scale: number;
}

type JointName =
  | 'nose'
  | 'eyeL'
  | 'eyeR'
  | 'earL'
  | 'earR'
  | 'neck'
  | 'shoulderL'
  | 'shoulderR'
  | 'elbowL'
  | 'elbowR'
  | 'wristL'
  | 'wristR'
  | 'handR'
  | 'spine'
  | 'pelvis'
  | 'hipL'
  | 'hipR'
  | 'kneeL'
  | 'kneeR'
  | 'ankleL'
  | 'ankleR';

interface BoneDef {
  from: JointName;
  to: JointName;
  color: string;
  width: number;
  opacity?: number;
}

interface KeypointDef {
  id: JointName;
  color: string;
  r: number;
}

// COCO-17 + 3D Human Pose limb topology (Center: Cyan, Left: IRS Blue, Right/Wave: High-Doppler Coral-Gold)
const BONES: BoneDef[] = [
  // Legs
  { from: 'pelvis', to: 'hipL', color: '#38bdf8', width: 2.5 },
  { from: 'hipL', to: 'kneeL', color: '#1791FF', width: 2.8 },
  { from: 'kneeL', to: 'ankleL', color: '#1791FF', width: 2.6 },
  { from: 'pelvis', to: 'hipR', color: '#fb7185', width: 2.5 },
  { from: 'hipR', to: 'kneeR', color: '#f43f5e', width: 2.8 },
  { from: 'kneeR', to: 'ankleR', color: '#f43f5e', width: 2.6 },

  // Spine & Shoulders
  { from: 'pelvis', to: 'spine', color: '#47FFFF', width: 2.8 },
  { from: 'spine', to: 'neck', color: '#47FFFF', width: 2.8 },
  { from: 'neck', to: 'shoulderL', color: '#38bdf8', width: 2.6 },
  { from: 'neck', to: 'shoulderR', color: '#fb923c', width: 2.6 },

  // Relaxed Arm (viewer-left)
  { from: 'shoulderL', to: 'elbowL', color: '#1791FF', width: 2.7 },
  { from: 'elbowL', to: 'wristL', color: '#38bdf8', width: 2.5 },

  // Waving Arm (viewer-right, warm Doppler highlight)
  { from: 'shoulderR', to: 'elbowR', color: '#ff6b6b', width: 2.9 },
  { from: 'elbowR', to: 'wristR', color: '#fb923c', width: 2.8 },
  { from: 'wristR', to: 'handR', color: '#fbbf24', width: 2.5 },

  // COCO 5-Keypoint Head Crown
  { from: 'neck', to: 'nose', color: '#47FFFF', width: 2.1, opacity: 0.9 },
  { from: 'nose', to: 'eyeL', color: '#47FFFF', width: 1.8, opacity: 0.92 },
  { from: 'nose', to: 'eyeR', color: '#47FFFF', width: 1.8, opacity: 0.92 },
  { from: 'eyeL', to: 'earL', color: '#38bdf8', width: 1.6, opacity: 0.85 },
  { from: 'eyeR', to: 'earR', color: '#fb7185', width: 1.6, opacity: 0.85 },
];

// 17 COCO keypoints + neck/pelvis/waving hand tip
const KEYPOINTS: KeypointDef[] = [
  { id: 'ankleL', color: '#1791FF', r: 2.7 },
  { id: 'ankleR', color: '#f43f5e', r: 2.7 },
  { id: 'kneeL', color: '#1791FF', r: 2.9 },
  { id: 'kneeR', color: '#f43f5e', r: 2.9 },
  { id: 'hipL', color: '#38bdf8', r: 2.8 },
  { id: 'hipR', color: '#fb7185', r: 2.8 },
  { id: 'pelvis', color: '#47FFFF', r: 2.7 },
  { id: 'spine', color: '#47FFFF', r: 2.5 },
  { id: 'neck', color: '#47FFFF', r: 2.8 },
  { id: 'shoulderL', color: '#1791FF', r: 3.1 },
  { id: 'shoulderR', color: '#ff6b6b', r: 3.1 },
  { id: 'elbowL', color: '#38bdf8', r: 2.8 },
  { id: 'wristL', color: '#38bdf8', r: 2.8 },
  { id: 'elbowR', color: '#fb923c', r: 3.1 },
  { id: 'wristR', color: '#fbbf24', r: 3.1 },
  { id: 'handR', color: '#fde047', r: 3.4 },
  { id: 'earL', color: '#38bdf8', r: 2.1 },
  { id: 'earR', color: '#fb7185', r: 2.1 },
  { id: 'eyeL', color: '#47FFFF', r: 2.2 },
  { id: 'eyeR', color: '#47FFFF', r: 2.2 },
  { id: 'nose', color: '#ffffff', r: 2.5 },
];

interface RadarCloudSeed {
  anchor: JointName;
  ox: number;
  oy: number;
  oz: number;
  phase: number;
  highDoppler?: boolean;
}

// Sparse mmWave radar point-cloud reflections around body & high-Doppler waving arm
const RADAR_SEEDS: RadarCloudSeed[] = [
  { anchor: 'handR', ox: 0.05, oy: 0.04, oz: 0.04, phase: 0.2, highDoppler: true },
  { anchor: 'handR', ox: -0.05, oy: 0.05, oz: -0.03, phase: 1.4, highDoppler: true },
  { anchor: 'wristR', ox: 0.06, oy: -0.02, oz: 0.05, phase: 2.5, highDoppler: true },
  { anchor: 'elbowR', ox: 0.05, oy: 0.03, oz: -0.04, phase: 3.7, highDoppler: true },
  { anchor: 'shoulderR', ox: 0.04, oy: 0.05, oz: 0.05, phase: 0.9 },
  { anchor: 'shoulderL', ox: -0.05, oy: 0.03, oz: 0.04, phase: 2.1 },
  { anchor: 'spine', ox: 0.06, oy: 0.04, oz: 0.08, phase: 4.2 },
  { anchor: 'spine', ox: -0.07, oy: -0.03, oz: 0.07, phase: 5.1 },
  { anchor: 'pelvis', ox: 0.05, oy: 0.02, oz: -0.06, phase: 1.8 },
  { anchor: 'kneeL', ox: -0.04, oy: 0.05, oz: 0.05, phase: 3.2 },
  { anchor: 'kneeR', ox: 0.05, oy: -0.04, oz: 0.04, phase: 4.8 },
  { anchor: 'nose', ox: 0.02, oy: 0.06, oz: 0.04, phase: 2.9 },
];

const CARD_SPARKLES = [
  { id: 0, left: -4, top: 14, dx: -18, dy: -28, size: 16, color: '#47FFFF', delay: 0 },
  { id: 1, left: 16, top: -3, dx: -12, dy: -32, size: 13, color: '#1791FF', delay: 45 },
  { id: 2, left: 52, top: -5, dx: 4, dy: -36, size: 18, color: '#fbbf24', delay: 25 },
  { id: 3, left: 86, top: -2, dx: 16, dy: -30, size: 14, color: '#a78bfa', delay: 70 },
  { id: 4, left: 101, top: 22, dx: 22, dy: -24, size: 17, color: '#47FFFF', delay: 35 },
  { id: 5, left: 102, top: 58, dx: 20, dy: -18, size: 13, color: '#fbbf24', delay: 90 },
  { id: 6, left: -5, top: 62, dx: -20, dy: -20, size: 14, color: '#38bdf8', delay: 80 },
  { id: 7, left: 26, top: 94, dx: -14, dy: -26, size: 12, color: '#fb7185', delay: 60 },
  { id: 8, left: 76, top: 95, dx: 14, dy: -28, size: 15, color: '#1791FF', delay: 50 },
];

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (t: number) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};

function project3D(p: Vec3, yaw: number, pitch: number, popScale: number): ProjectedPt {
  const rx = p.x * popScale;
  const ry = (p.y - 0.86) * popScale;
  const rz = p.z * popScale;

  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const x1 = rx * cosY + rz * sinY;
  const z1 = -rx * sinY + rz * cosY;
  const y1 = ry;

  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const y2 = y1 * cosP - z1 * sinP;
  const z2 = y1 * sinP + z1 * cosP;

  const camDist = Math.max(1.8, 3.25 - z2);
  const scale = 274 / camDist;

  return {
    x: 100 + x1 * scale,
    y: 124 - y2 * scale,
    scale,
  };
}

interface PoseKeypointStageProps {
  isClosing: boolean;
}

export const PoseKeypointStage: React.FC<PoseKeypointStageProps> = ({ isClosing }) => {
  const uid = useId().replace(/:/g, '');
  const glowFilterId = `pose-kp-glow-${uid}`;
  const gridGroupRef = useRef<SVGGElement>(null);
  const groundRingRef = useRef<SVGEllipseElement>(null);
  const headHaloRef = useRef<SVGCircleElement>(null);
  const waveArc1Ref = useRef<SVGPathElement>(null);
  const waveArc2Ref = useRef<SVGPathElement>(null);
  const boneRefs = useRef<(SVGLineElement | null)[]>([]);
  const kpOuterRefs = useRef<(SVGCircleElement | null)[]>([]);
  const kpCoreRefs = useRef<(SVGCircleElement | null)[]>([]);
  const radarDotRefs = useRef<(SVGCircleElement | null)[]>([]);

  useEffect(() => {
    let rafId = 0;
    const tStart = performance.now();

    const gridRange = [-0.6, -0.3, 0, 0.3, 0.6];

    const renderFrame = (now: number) => {
      const elapsed = (now - tStart) * 0.001;

      // Elastic "뾰로롱" bloom on entry
      const entryProgress = clamp(elapsed / 0.42, 0, 1);
      const springOvershoot =
        entryProgress < 1
          ? 0.45 + 0.55 * (1 - Math.pow(1 - entryProgress, 3)) + Math.sin(entryProgress * Math.PI) * 0.08
          : 1;

      // Smooth arm raise into friendly waving motion
      const raise = smoothstep((elapsed - 0.06) / 0.32);
      const wavePhase = elapsed * 11.2;
      const waveSwing = Math.sin(wavePhase) * raise;
      const bodyBounce = Math.abs(Math.sin(wavePhase * 0.5)) * 0.022 * raise;
      const hipSway = Math.sin(wavePhase * 0.5) * 0.018 * raise;

      // Gentle 3D camera orbit to showcase true 3D pose estimation depth
      const yaw = Math.sin(elapsed * 1.75) * 0.21;
      const pitch = 0.18;

      // Head cheerful tilt toward waving hand
      const headTilt = (0.09 + 0.035 * Math.sin(wavePhase * 0.5)) * raise;
      const cosH = Math.cos(headTilt);
      const sinH = Math.sin(headTilt);
      const headPivotY = 1.32 + bodyBounce;
      const tiltHead = (hx: number, hy: number, hz: number): Vec3 => {
        const dy = hy - headPivotY;
        return {
          x: hipSway * 0.7 + hx * cosH + dy * sinH,
          y: headPivotY - hx * sinH + dy * cosH,
          z: hz,
        };
      };

      // Right arm (viewer-right): down pose -> raised waving pose
      const shoulderR: Vec3 = {
        x: 0.2 + hipSway * 0.6,
        y: 1.26 + bodyBounce + 0.02 * raise,
        z: 0.02,
      };
      const elbowDown: Vec3 = { x: 0.28, y: 1.0 + bodyBounce, z: 0.04 };
      const wristDown: Vec3 = { x: 0.25, y: 0.79 + bodyBounce, z: 0.09 };

      const elbowUp: Vec3 = {
        x: 0.43 + 0.02 * waveSwing,
        y: 1.34 + bodyBounce + 0.018 * Math.cos(wavePhase),
        z: 0.08,
      };
      const forearmAngle = 1.76 + 0.46 * waveSwing;
      const wristUp: Vec3 = {
        x: elbowUp.x + 0.23 * Math.cos(forearmAngle),
        y: elbowUp.y + 0.23 * Math.sin(forearmAngle),
        z: 0.14,
      };
      const handAngle = forearmAngle + 0.22 * Math.sin(wavePhase - 0.35) * raise;

      const elbowR: Vec3 = {
        x: lerp(elbowDown.x, elbowUp.x, raise),
        y: lerp(elbowDown.y, elbowUp.y, raise),
        z: lerp(elbowDown.z, elbowUp.z, raise),
      };
      const wristR: Vec3 = {
        x: lerp(wristDown.x, wristUp.x, raise),
        y: lerp(wristDown.y, wristUp.y, raise),
        z: lerp(wristDown.z, wristUp.z, raise),
      };
      const handR: Vec3 = {
        x: wristR.x + 0.085 * lerp(0.05, Math.cos(handAngle), raise),
        y: wristR.y + 0.085 * lerp(-0.95, Math.sin(handAngle), raise),
        z: wristR.z + 0.02,
      };

      // Left arm (viewer-left): natural counter-sway
      const shoulderL: Vec3 = {
        x: -0.2 + hipSway * 0.6,
        y: 1.25 + bodyBounce,
        z: 0.0,
      };
      const elbowL: Vec3 = {
        x: -0.28 - 0.015 * waveSwing,
        y: 1.01 + bodyBounce,
        z: 0.04,
      };
      const wristL: Vec3 = {
        x: -0.24 - 0.022 * waveSwing,
        y: 0.8 + bodyBounce,
        z: 0.09,
      };

      const joints3D: Record<JointName, Vec3> = {
        ankleL: { x: -0.14, y: 0.03, z: 0.02 },
        ankleR: { x: 0.14, y: 0.03, z: -0.02 },
        kneeL: { x: -0.13 + hipSway * 0.4, y: 0.44 + bodyBounce * 0.45, z: 0.04 },
        kneeR: { x: 0.13 + hipSway * 0.4, y: 0.44 + bodyBounce * 0.45, z: 0.01 },
        hipL: { x: -0.12 + hipSway, y: 0.84 + bodyBounce * 0.8, z: 0.0 },
        hipR: { x: 0.12 + hipSway, y: 0.84 + bodyBounce * 0.8, z: 0.0 },
        pelvis: { x: hipSway, y: 0.85 + bodyBounce * 0.8, z: 0.0 },
        spine: { x: hipSway * 0.8, y: 1.07 + bodyBounce * 0.9, z: 0.01 },
        neck: { x: hipSway * 0.65, y: 1.28 + bodyBounce, z: 0.02 },
        shoulderL,
        shoulderR,
        elbowL,
        elbowR,
        wristL,
        wristR,
        handR,
        nose: tiltHead(0.0, 1.44, 0.12),
        eyeL: tiltHead(-0.046, 1.48, 0.09),
        eyeR: tiltHead(0.046, 1.48, 0.09),
        earL: tiltHead(-0.095, 1.46, 0.02),
        earR: tiltHead(0.095, 1.46, 0.02),
      };

      const proj = {} as Record<JointName, ProjectedPt>;
      (Object.keys(joints3D) as JointName[]).forEach((k) => {
        proj[k] = project3D(joints3D[k], yaw, pitch, springOvershoot);
      });

      // Update 3D perspective radar floor grid
      if (gridGroupRef.current) {
        const lines = gridGroupRef.current.children;
        let lineIdx = 0;
        for (let i = 0; i < gridRange.length; i++) {
          const g = gridRange[i];
          const a = project3D({ x: g, y: 0, z: -0.48 }, yaw, pitch, 1);
          const b = project3D({ x: g, y: 0, z: 0.48 }, yaw, pitch, 1);
          const el1 = lines[lineIdx++] as SVGLineElement | undefined;
          if (el1) {
            el1.setAttribute('x1', a.x.toFixed(1));
            el1.setAttribute('y1', a.y.toFixed(1));
            el1.setAttribute('x2', b.x.toFixed(1));
            el1.setAttribute('y2', b.y.toFixed(1));
          }

          const zVal = g * 0.8;
          const c = project3D({ x: -0.6, y: 0, z: zVal }, yaw, pitch, 1);
          const d = project3D({ x: 0.6, y: 0, z: zVal }, yaw, pitch, 1);
          const el2 = lines[lineIdx++] as SVGLineElement | undefined;
          if (el2) {
            el2.setAttribute('x1', c.x.toFixed(1));
            el2.setAttribute('y1', c.y.toFixed(1));
            el2.setAttribute('x2', d.x.toFixed(1));
            el2.setAttribute('y2', d.y.toFixed(1));
          }
        }
      }

      if (groundRingRef.current) {
        const footCenter = project3D({ x: hipSway * 0.4, y: 0.01, z: 0 }, yaw, pitch, 1);
        const pulse = 1 + 0.08 * Math.sin(elapsed * 4.5);
        groundRingRef.current.setAttribute('cx', footCenter.x.toFixed(1));
        groundRingRef.current.setAttribute('cy', footCenter.y.toFixed(1));
        groundRingRef.current.setAttribute('rx', (22 * pulse).toFixed(1));
        groundRingRef.current.setAttribute('ry', (5.4 * pulse).toFixed(1));
      }

      // Subtle glowing head wireframe circle behind COCO face crown
      if (headHaloRef.current) {
        const headCenter = project3D(tiltHead(0, 1.46, 0.04), yaw, pitch, springOvershoot);
        headHaloRef.current.setAttribute('cx', headCenter.x.toFixed(1));
        headHaloRef.current.setAttribute('cy', headCenter.y.toFixed(1));
        headHaloRef.current.setAttribute('r', (10.5 * springOvershoot).toFixed(1));
      }

      // Update limb bones
      BONES.forEach((bone, i) => {
        const line = boneRefs.current[i];
        if (!line) return;
        const p1 = proj[bone.from];
        const p2 = proj[bone.to];
        line.setAttribute('x1', p1.x.toFixed(1));
        line.setAttribute('y1', p1.y.toFixed(1));
        line.setAttribute('x2', p2.x.toFixed(1));
        line.setAttribute('y2', p2.y.toFixed(1));
      });

      // Update glowing pose keypoints
      KEYPOINTS.forEach((kp, i) => {
        const p = proj[kp.id];
        const outer = kpOuterRefs.current[i];
        const core = kpCoreRefs.current[i];
        const depthBoost = clamp(p.scale / 90, 0.88, 1.16);
        const r = kp.r * depthBoost;
        if (outer) {
          outer.setAttribute('cx', p.x.toFixed(1));
          outer.setAttribute('cy', p.y.toFixed(1));
          outer.setAttribute('r', r.toFixed(2));
        }
        if (core) {
          core.setAttribute('cx', p.x.toFixed(1));
          core.setAttribute('cy', p.y.toFixed(1));
          core.setAttribute('r', (r * 0.46).toFixed(2));
        }
      });

      // Update waving motion arc lines near handR
      const hp = proj.handR;
      const arcAlpha = raise * (0.45 + 0.45 * Math.abs(Math.cos(wavePhase)));
      if (waveArc1Ref.current) {
        waveArc1Ref.current.setAttribute(
          'd',
          `M ${(hp.x + 7).toFixed(1)} ${(hp.y - 7).toFixed(1)} Q ${(hp.x + 13).toFixed(1)} ${hp.y.toFixed(1)} ${(hp.x + 8).toFixed(1)} ${(hp.y + 8).toFixed(1)}`
        );
        waveArc1Ref.current.setAttribute('opacity', arcAlpha.toFixed(2));
      }
      if (waveArc2Ref.current) {
        waveArc2Ref.current.setAttribute(
          'd',
          `M ${(hp.x - 8).toFixed(1)} ${(hp.y - 8).toFixed(1)} Q ${(hp.x - 14).toFixed(1)} ${(hp.y - 1).toFixed(1)} ${(hp.x - 7).toFixed(1)} ${(hp.y + 6).toFixed(1)}`
        );
        waveArc2Ref.current.setAttribute('opacity', (arcAlpha * 0.82).toFixed(2));
      }

      // Update mmWave Doppler point-cloud reflections
      RADAR_SEEDS.forEach((seed, i) => {
        const dot = radarDotRefs.current[i];
        if (!dot) return;
        const base = joints3D[seed.anchor];
        const jitterX = Math.sin(elapsed * 4.2 + seed.phase) * 0.022;
        const jitterY = Math.cos(elapsed * 3.7 + seed.phase * 1.3) * 0.022;
        const pt = project3D(
          {
            x: base.x + seed.ox + jitterX,
            y: base.y + seed.oy + jitterY,
            z: base.z + seed.oz,
          },
          yaw,
          pitch,
          springOvershoot
        );
        const twinkle = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 6.5 + seed.phase));
        dot.setAttribute('cx', pt.x.toFixed(1));
        dot.setAttribute('cy', pt.y.toFixed(1));
        dot.setAttribute('opacity', (seed.highDoppler ? twinkle * raise : twinkle * 0.75).toFixed(2));
      });

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      className={`pose-kp-overlay ${isClosing ? 'is-closing' : ''}`}
      aria-label="Jaehyeon Kim Radar 3D Human Pose Estimation animation"
      role="status"
    >
      {/* 3D Human Pose Keypoint & mmWave Point-Cloud Viewport */}
      <svg
        viewBox="0 0 200 250"
        preserveAspectRatio="xMidYMid meet"
        className="pose-kp-svg"
        aria-hidden="true"
      >
        <defs>
          <filter id={glowFilterId} x="-35%" y="-35%" width="170%" height="170%">
            <feGaussianBlur stdDeviation="1.8" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Perspective 3D Radar Ground Grid */}
        <g ref={gridGroupRef} stroke="rgba(71, 255, 255, 0.18)" strokeWidth="0.85">
          {Array.from({ length: 10 }).map((_, idx) => (
            <line key={idx} x1="0" y1="0" x2="0" y2="0" />
          ))}
        </g>

        {/* Radar Target Ground Ring */}
        <ellipse
          ref={groundRingRef}
          cx="100"
          cy="196"
          rx="20"
          ry="5"
          fill="rgba(23, 145, 255, 0.16)"
          stroke="rgba(71, 255, 255, 0.42)"
          strokeWidth="1"
        />

        {/* Sparse mmWave Radar Point-Cloud Dots */}
        <g>
          {RADAR_SEEDS.map((seed, idx) => (
            <circle
              key={idx}
              ref={(el) => {
                radarDotRefs.current[idx] = el;
              }}
              cx="100"
              cy="140"
              r={seed.highDoppler ? '2.1' : '1.6'}
              fill={seed.highDoppler ? '#fde047' : '#38bdf8'}
              opacity="0"
            />
          ))}
        </g>

        {/* Subtle Head Silhouette Ring behind COCO Face Keypoints */}
        <circle
          ref={headHaloRef}
          cx="100"
          cy="92"
          r="11.5"
          fill="rgba(23, 145, 255, 0.12)"
          stroke="rgba(71, 255, 255, 0.35)"
          strokeWidth="1.1"
          strokeDasharray="2.5 2"
        />

        {/* Skeleton Limb Bones */}
        <g filter={`url(#${glowFilterId})`} strokeLinecap="round">
          {BONES.map((bone, idx) => (
            <line
              key={`${bone.from}-${bone.to}`}
              ref={(el) => {
                boneRefs.current[idx] = el;
              }}
              x1="100"
              y1="145"
              x2="100"
              y2="145"
              stroke={bone.color}
              strokeWidth={bone.width}
              opacity={bone.opacity ?? 0.96}
            />
          ))}
        </g>

        {/* Waving Hand Motion Arcs */}
        <path
          ref={waveArc1Ref}
          d=""
          fill="none"
          stroke="#fde047"
          strokeWidth="1.7"
          strokeLinecap="round"
          opacity="0"
        />
        <path
          ref={waveArc2Ref}
          d=""
          fill="none"
          stroke="#fb923c"
          strokeWidth="1.5"
          strokeLinecap="round"
          opacity="0"
        />

        {/* Glowing Keypoint Joints */}
        <g>
          {KEYPOINTS.map((kp, idx) => (
            <g key={kp.id}>
              <circle
                ref={(el) => {
                  kpOuterRefs.current[idx] = el;
                }}
                cx="100"
                cy="145"
                r={kp.r}
                fill={kp.color}
                stroke="rgba(11, 17, 30, 0.65)"
                strokeWidth="0.7"
              />
              <circle
                ref={(el) => {
                  kpCoreRefs.current[idx] = el;
                }}
                cx="100"
                cy="145"
                r={kp.r * 0.46}
                fill="#ffffff"
              />
            </g>
          ))}
        </g>
      </svg>

      {/* Bottom Research Interest Caption in Lab Font */}
      <div className="pose-kp-research-caption">
        <span className="pose-kp-ri-label">Research Interest :</span>{' '}
        <span className="pose-kp-ri-value">Radar 3D Human Pose Estimation</span>
      </div>

      <style>{`
        .pose-kp-overlay {
          position: absolute;
          inset: 0;
          z-index: 6;
          background: radial-gradient(
            circle at 52% 44%,
            rgba(15, 27, 48, 0.84) 0%,
            rgba(9, 15, 28, 0.93) 100%
          );
          backdrop-filter: blur(3.5px);
          -webkit-backdrop-filter: blur(3.5px);
          pointer-events: none;
          overflow: hidden;
          animation: poseOverlayEnter 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        .pose-kp-overlay.is-closing {
          animation: poseOverlayExit 0.32s cubic-bezier(0.4, 0, 0.2, 1) forwards;
        }

        @keyframes poseOverlayEnter {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes poseOverlayExit {
          from {
            opacity: 1;
          }
          to {
            opacity: 0;
          }
        }

        .pose-kp-svg {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          display: block;
        }

        .pose-kp-research-caption {
          position: absolute;
          left: 0;
          right: 0;
          bottom: 0;
          z-index: 4;
          padding: 7px 8px 8px;
          background: rgba(8, 13, 24, 0.88);
          border-top: 1px solid rgba(71, 255, 255, 0.24);
          text-align: center;
          font-family: var(--font-sans);
          font-size: clamp(10px, 0.92vw, 11.5px);
          line-height: 1.35;
          letter-spacing: -0.01em;
          color: #ffffff;
          animation: poseCaptionSlideUp 0.36s cubic-bezier(0.16, 1, 0.3, 1) 0.1s both;
        }

        .pose-kp-ri-label {
          display: inline-block;
          font-weight: 600;
          color: #60a5fa;
        }

        .pose-kp-ri-value {
          display: inline-block;
          font-weight: 700;
          color: #ffffff;
        }

        @keyframes poseCaptionSlideUp {
          from {
            opacity: 0;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @media (max-width: 640px) {
          .pose-kp-research-caption {
            padding: 4px 4px 5px;
            font-size: 8px;
            line-height: 1.25;
          }

          .pose-kp-ri-label,
          .pose-kp-ri-value {
            display: inline;
          }
        }
      `}</style>
    </div>
  );
};

export const PoseCardSparkles: React.FC = () => (
  <div className="pose-card-sparkles" aria-hidden="true">
    {CARD_SPARKLES.map((s) => (
      <svg
        key={s.id}
        viewBox="0 0 24 24"
        className="pose-sparkle-star"
        style={
          {
            left: `${s.left}%`,
            top: `${s.top}%`,
            width: `${s.size}px`,
            height: `${s.size}px`,
            color: s.color,
            '--pk-dx': `${s.dx}px`,
            '--pk-dy': `${s.dy}px`,
            animationDelay: `${s.delay}ms`,
          } as React.CSSProperties
        }
      >
        <path
          fill="currentColor"
          d="M12 1.5 L14.5 9.5 L22.5 12 L14.5 14.5 L12 22.5 L9.5 14.5 L1.5 12 L9.5 9.5 Z"
        />
      </svg>
    ))}

    <style>{`
      .pose-card-sparkles {
        position: absolute;
        inset: 0;
        z-index: 20;
        pointer-events: none;
        overflow: visible;
      }

      .pose-sparkle-star {
        position: absolute;
        opacity: 0;
        filter: drop-shadow(0 0 5px currentColor);
        animation: poseSparkleBurst 0.88s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }

      @keyframes poseSparkleBurst {
        0% {
          opacity: 0;
          transform: translate3d(0, 6px, 0) scale(0.2) rotate(-40deg);
        }
        32% {
          opacity: 1;
          transform: translate3d(calc(var(--pk-dx) * 0.5), calc(var(--pk-dy) * 0.5), 0)
            scale(1.22) rotate(20deg);
        }
        100% {
          opacity: 0;
          transform: translate3d(var(--pk-dx), var(--pk-dy), 0) scale(0.18) rotate(110deg);
        }
      }
    `}</style>
  </div>
);
