import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { JointPoint, MannequinFrame, MuscleZone, PoseKey } from '../types/fitness';
import { POSES } from '../data/poses';

export interface MannequinGuideProps {
  poseKey: PoseKey;
  /** Animation playback speed multiplier (default 1) */
  speed?: number;
  /** Pause free playback */
  paused?: boolean;
  /**
   * Optional controlled normalized phase (0..1).
   * 0 = start/top, 0.5 = peak/bottom, 1 = end/top.
   * When provided (e.g., synced to 3-2-1 Strength Timer), overrides internal rAF loop.
   */
  controlledProgress?: number;
  /** Highlights active muscle/tendon zones with a stronger pulse (e.g., during 2s bottom hold) */
  emphasizeHold?: boolean;
  /** Compact size for inline cards vs full hero size */
  size?: 'sm' | 'md' | 'lg';
  /** Optional subtle caption displayed in corner */
  badgeLabel?: string;
  className?: string;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

function lerpPoint(a: JointPoint, b: JointPoint, t: number): JointPoint {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

function interpolateFrame(
  f0: MannequinFrame,
  f1: MannequinFrame,
  f2: MannequinFrame,
  progress: number
): MannequinFrame {
  const clamped = Math.max(0, Math.min(1, progress));
  const useFirstHalf = clamped <= 0.5;
  const localT = easeInOutSine(useFirstHalf ? clamped * 2 : (clamped - 0.5) * 2);
  const a = useFirstHalf ? f0 : f1;
  const b = useFirstHalf ? f1 : f2;

  return {
    head: lerpPoint(a.head, b.head, localT),
    neck: lerpPoint(a.neck, b.neck, localT),
    shoulderL: lerpPoint(a.shoulderL, b.shoulderL, localT),
    shoulderR: lerpPoint(a.shoulderR, b.shoulderR, localT),
    elbowL: lerpPoint(a.elbowL, b.elbowL, localT),
    elbowR: lerpPoint(a.elbowR, b.elbowR, localT),
    handL: lerpPoint(a.handL, b.handL, localT),
    handR: lerpPoint(a.handR, b.handR, localT),
    hip: lerpPoint(a.hip, b.hip, localT),
    kneeL: lerpPoint(a.kneeL, b.kneeL, localT),
    kneeR: lerpPoint(a.kneeR, b.kneeR, localT),
    ankleL: lerpPoint(a.ankleL, b.ankleL, localT),
    ankleR: lerpPoint(a.ankleR, b.ankleR, localT),
    footL: lerpPoint(a.footL, b.footL, localT),
    footR: lerpPoint(a.footR, b.footR, localT),
  };
}

/**
 * Generates a smooth, rounded anatomical tapered segment SVG path between two joints.
 * Produces organic human limb contours (e.g., fuller biceps/quads tapering to elbow/ankle)
 * instead of uniform stick lines.
 */
function taperedSegmentPath(
  a: JointPoint,
  b: JointPoint,
  rA: number,
  rB: number,
  bulge = 0,
  bulgeAt = 0.35
): string {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.5) {
    return `M ${a.x - rA} ${a.y} a ${rA} ${rA} 0 1 0 ${rA * 2} 0 a ${rA} ${rA} 0 1 0 ${-rA * 2} 0`;
  }
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  const ax1 = a.x + nx * rA;
  const ay1 = a.y + ny * rA;
  const bx1 = b.x + nx * rB;
  const by1 = b.y + ny * rB;

  const bx2 = b.x - nx * rB;
  const by2 = b.y - ny * rB;
  const ax2 = a.x - nx * rA;
  const ay2 = a.y - ny * rA;

  // Control points for natural muscle curvature along the limb
  const midR = lerp(rA, rB, bulgeAt) + bulge;
  const mx1 = lerp(a.x, b.x, bulgeAt) + nx * midR;
  const my1 = lerp(a.y, b.y, bulgeAt) + ny * midR;
  const mx2 = lerp(a.x, b.x, bulgeAt) - nx * (lerp(rA, rB, bulgeAt) + bulge * 0.55);
  const my2 = lerp(a.y, b.y, bulgeAt) - ny * (lerp(rA, rB, bulgeAt) + bulge * 0.55);

  // Rounded semicircular end-caps
  const capAx = a.x - ux * rA * 1.15;
  const capAy = a.y - uy * rA * 1.15;
  const capBx = b.x + ux * rB * 1.15;
  const capBy = b.y + uy * rB * 1.15;

  return [
    `M ${ax1.toFixed(1)} ${ay1.toFixed(1)}`,
    `Q ${mx1.toFixed(1)} ${my1.toFixed(1)} ${bx1.toFixed(1)} ${by1.toFixed(1)}`,
    `Q ${capBx.toFixed(1)} ${capBy.toFixed(1)} ${bx2.toFixed(1)} ${by2.toFixed(1)}`,
    `Q ${mx2.toFixed(1)} ${my2.toFixed(1)} ${ax2.toFixed(1)} ${ay2.toFixed(1)}`,
    `Q ${capAx.toFixed(1)} ${capAy.toFixed(1)} ${ax1.toFixed(1)} ${ay1.toFixed(1)}`,
    'Z',
  ].join(' ');
}

function getAngleDeg(from: JointPoint, to: JointPoint): number {
  return (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
}

/** Smoothly curved human torso (broad chest/shoulders -> trim waist -> rounded hips) */
function sculptedTorsoPath(
  shoulders: JointPoint,
  hip: JointPoint,
  chestHalfW: number,
  waistHalfW: number,
  hipHalfW: number
): string {
  const dx = hip.x - shoulders.x;
  const dy = hip.y - shoulders.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) return '';
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  // Shoulder line & hip line points
  const sL = { x: shoulders.x + nx * chestHalfW, y: shoulders.y + ny * chestHalfW };
  const sR = { x: shoulders.x - nx * chestHalfW, y: shoulders.y - ny * chestHalfW };
  const wL = {
    x: lerp(shoulders.x, hip.x, 0.58) + nx * waistHalfW,
    y: lerp(shoulders.y, hip.y, 0.58) + ny * waistHalfW,
  };
  const wR = {
    x: lerp(shoulders.x, hip.x, 0.58) - nx * waistHalfW,
    y: lerp(shoulders.y, hip.y, 0.58) - ny * waistHalfW,
  };
  const hL = { x: hip.x + nx * hipHalfW, y: hip.y + ny * hipHalfW };
  const hR = { x: hip.x - nx * hipHalfW, y: hip.y - ny * hipHalfW };

  const topCap = { x: shoulders.x - ux * chestHalfW * 0.55, y: shoulders.y - uy * chestHalfW * 0.55 };
  const botCap = { x: hip.x + ux * hipHalfW * 0.85, y: hip.y + uy * hipHalfW * 0.85 };

  return [
    `M ${sL.x.toFixed(1)} ${sL.y.toFixed(1)}`,
    `Q ${wL.x.toFixed(1)} ${wL.y.toFixed(1)} ${hL.x.toFixed(1)} ${hL.y.toFixed(1)}`,
    `Q ${botCap.x.toFixed(1)} ${botCap.y.toFixed(1)} ${hR.x.toFixed(1)} ${hR.y.toFixed(1)}`,
    `Q ${wR.x.toFixed(1)} ${wR.y.toFixed(1)} ${sR.x.toFixed(1)} ${sR.y.toFixed(1)}`,
    `Q ${topCap.x.toFixed(1)} ${topCap.y.toFixed(1)} ${sL.x.toFixed(1)} ${sL.y.toFixed(1)}`,
    'Z',
  ].join(' ');
}

/** Organic anatomical highlight band drawn directly along active muscle/tendon segments */
function MuscleHighlightSegments({
  frame,
  shoulderMid,
  zones,
  pulse,
}: {
  frame: MannequinFrame;
  shoulderMid: JointPoint;
  zones: MuscleZone[];
  pulse: boolean;
}) {
  const has = (z: MuscleZone) => zones.includes(z);
  const segs: { a: JointPoint; b: JointPoint; w: number; opacity?: number }[] = [];

  if (has('chest')) {
    segs.push({
      a: {
        x: lerp(shoulderMid.x, frame.hip.x, 0.08),
        y: lerp(shoulderMid.y, frame.hip.y, 0.08),
      },
      b: {
        x: lerp(shoulderMid.x, frame.hip.x, 0.36),
        y: lerp(shoulderMid.y, frame.hip.y, 0.36),
      },
      w: 15,
    });
  }
  if (has('core') || has('obliques')) {
    segs.push({
      a: {
        x: lerp(shoulderMid.x, frame.hip.x, 0.36),
        y: lerp(shoulderMid.y, frame.hip.y, 0.36),
      },
      b: {
        x: lerp(shoulderMid.x, frame.hip.x, 0.78),
        y: lerp(shoulderMid.y, frame.hip.y, 0.78),
      },
      w: 13.5,
    });
  }
  if (has('lats') || has('upper-back') || has('spine')) {
    segs.push({
      a: {
        x: lerp(shoulderMid.x, frame.hip.x, 0.14),
        y: lerp(shoulderMid.y, frame.hip.y, 0.14),
      },
      b: {
        x: lerp(shoulderMid.x, frame.hip.x, 0.56),
        y: lerp(shoulderMid.y, frame.hip.y, 0.56),
      },
      w: 14,
      opacity: 0.72,
    });
  }
  if (has('shoulders')) {
    segs.push({
      a: frame.shoulderL,
      b: lerpPoint(frame.shoulderL, frame.elbowL, 0.42),
      w: 12,
    });
  }
  if (has('triceps')) {
    segs.push({
      a: lerpPoint(frame.shoulderL, frame.elbowL, 0.25),
      b: lerpPoint(frame.shoulderL, frame.elbowL, 0.9),
      w: 10,
    });
  }
  if (has('wrists')) {
    segs.push({
      a: lerpPoint(frame.elbowL, frame.handL, 0.75),
      b: frame.handL,
      w: 9,
    });
  }
  if (has('glutes') || has('hips') || has('groin')) {
    segs.push({
      a: lerpPoint(shoulderMid, frame.hip, 0.85),
      b: lerpPoint(frame.hip, frame.kneeL, 0.28),
      w: 16,
    });
  }
  if (has('quads')) {
    segs.push({
      a: lerpPoint(frame.hip, frame.kneeL, 0.18),
      b: lerpPoint(frame.hip, frame.kneeL, 0.82),
      w: 14,
    });
  }
  if (has('hamstrings')) {
    segs.push({
      a: lerpPoint(frame.hip, frame.kneeL, 0.22),
      b: lerpPoint(frame.hip, frame.kneeL, 0.88),
      w: 13.5,
    });
  }
  if (has('knees')) {
    segs.push({
      a: lerpPoint(frame.hip, frame.kneeL, 0.86),
      b: lerpPoint(frame.kneeL, frame.ankleL, 0.16),
      w: 12.5,
    });
  }
  if (has('calves')) {
    segs.push({
      a: lerpPoint(frame.kneeL, frame.ankleL, 0.18),
      b: lerpPoint(frame.kneeL, frame.ankleL, 0.72),
      w: 11,
    });
  }
  if (has('achilles')) {
    segs.push({
      a: lerpPoint(frame.kneeL, frame.ankleL, 0.72),
      b: frame.ankleL,
      w: 9.5,
    });
  }

  return (
    <g
      className={pulse ? 'animate-pulse-soft' : undefined}
      style={{ pointerEvents: 'none' }}
    >
      {segs.map((s, idx) => (
        <line
          key={idx}
          x1={s.a.x}
          y1={s.a.y}
          x2={s.b.x}
          y2={s.b.y}
          stroke="var(--figure-highlight)"
          strokeWidth={s.w}
          strokeLinecap="round"
          opacity={(s.opacity ?? 1) * (pulse ? 0.56 : 0.36)}
        />
      ))}
    </g>
  );
}

/** Human-shaped shoe / rounded foot */
function FootShape({
  ankle,
  foot,
  color,
  opacity = 1,
}: {
  ankle: JointPoint;
  foot: JointPoint;
  color: string;
  opacity?: number;
}) {
  const dx = foot.x - ankle.x;
  const dy = foot.y - ankle.y;
  const len = Math.max(10, Math.hypot(dx, dy));
  const ux = dx / Math.max(0.1, Math.hypot(dx, dy));
  const uy = dy / Math.max(0.1, Math.hypot(dx, dy));
  const tip = { x: ankle.x + ux * (len * 1.08), y: ankle.y + uy * (len * 1.08) };
  const heel = { x: ankle.x - ux * 3.5, y: ankle.y - uy * 3.5 };
  return (
    <path
      d={taperedSegmentPath(heel, tip, 4.3, 3.3, 0.8, 0.5)}
      fill={color}
      opacity={opacity}
    />
  );
}

/** Soft sculpted palm / hand */
function HandShape({
  elbow,
  hand,
  color,
  opacity = 1,
}: {
  elbow: JointPoint;
  hand: JointPoint;
  color: string;
  opacity?: number;
}) {
  const angle = getAngleDeg(elbow, hand);
  return (
    <ellipse
      cx={hand.x}
      cy={hand.y}
      rx={4.8}
      ry={3.1}
      fill={color}
      opacity={opacity}
      transform={`rotate(${angle.toFixed(1)} ${hand.x.toFixed(1)} ${hand.y.toFixed(1)})`}
    />
  );
}

/** Sculpted human head with subtle oval silhouette aligned to the neck */
function HeadShape({
  head,
  neck,
  facingHintX,
  color,
  isFrontOrTop,
}: {
  head: JointPoint;
  neck: JointPoint;
  facingHintX: number;
  color: string;
  isFrontOrTop: boolean;
}) {
  const dx = head.x - neck.x;
  const dy = head.y - neck.y;
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  // Subtle direction dot/nose contour in side views so facing reads intuitively
  const faceSign = facingHintX >= 0 ? 1 : -1;

  return (
    <g transform={`translate(${head.x.toFixed(1)} ${head.y.toFixed(1)}) rotate(${angle.toFixed(1)})`}>
      {/* Sculpted oval cranium */}
      <ellipse cx="0" cy="0" rx={isFrontOrTop ? 9.5 : 8.8} ry={isFrontOrTop ? 11.2 : 10.6} fill={color} />
      {!isFrontOrTop && (
        <>
          {/* Subtle nose / brow ridge silhouette for clear facing direction */}
          <path
            d={`M ${(faceSign * 7.2).toFixed(1)} -2.5 Q ${(faceSign * 10.6).toFixed(1)} 0.2 ${(faceSign * 7.6).toFixed(1)} 3.2`}
            fill={color}
          />
          {/* Subtle hair bun / back contour */}
          <ellipse
            cx={-faceSign * 3.8}
            cy={-4.6}
            rx={4.2}
            ry={3.2}
            fill={color}
            opacity="0.92"
          />
        </>
      )}
      {isFrontOrTop && (
        <ellipse cx="0" cy="-4.5" rx={7.8} ry={4.2} fill={color} opacity="0.9" />
      )}
    </g>
  );
}

export const MannequinGuide: React.FC<MannequinGuideProps> = ({
  poseKey,
  speed = 1,
  paused = false,
  controlledProgress,
  emphasizeHold = false,
  size = 'md',
  badgeLabel,
  className = '',
}) => {
  const pose = POSES[poseKey] ?? POSES['steady-jog'];
  const [internalProgress, setInternalProgress] = useState(0);
  const rafRef = useRef<number | null>(null);
  const elapsedRef = useRef(0);
  const lastTsRef = useRef<number | null>(null);

  const isControlled = controlledProgress !== undefined;

  useEffect(() => {
    elapsedRef.current = 0;
    lastTsRef.current = null;
    setInternalProgress(0);
  }, [poseKey]);

  useEffect(() => {
    if (isControlled || paused) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastTsRef.current = null;
      return;
    }

    const cycleMs = Math.max(400, pose.cycleMs / Math.max(0.15, speed));

    const tick = (ts: number) => {
      if (lastTsRef.current === null) {
        lastTsRef.current = ts;
      }
      const delta = ts - lastTsRef.current;
      lastTsRef.current = ts;
      elapsedRef.current = (elapsedRef.current + delta) % cycleMs;
      const raw = elapsedRef.current / cycleMs;

      let shaped = raw;
      if (pose.holdPeak) {
        if (raw < 0.44) {
          shaped = (raw / 0.44) * 0.5;
        } else if (raw < 0.72) {
          shaped = 0.5;
        } else {
          shaped = 0.5 + ((raw - 0.72) / 0.28) * 0.5;
        }
      }

      setInternalProgress(shaped);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastTsRef.current = null;
    };
  }, [isControlled, paused, pose.cycleMs, pose.holdPeak, speed]);

  const progress = isControlled ? controlledProgress! : internalProgress;

  const frame = useMemo(
    () => interpolateFrame(pose.keyframes[0], pose.keyframes[1], pose.keyframes[2], progress),
    [pose.keyframes, progress]
  );

  const shoulderMid = useMemo(
    () => ({
      x: (frame.shoulderL.x + frame.shoulderR.x) / 2,
      y: (frame.shoulderL.y + frame.shoulderR.y) / 2,
    }),
    [frame.shoulderL, frame.shoulderR]
  );

  const autoHoldPulse =
    emphasizeHold || (pose.holdPeak && progress > 0.44 && progress < 0.56);

  const heightClass =
    size === 'sm' ? 'h-24' : size === 'lg' ? 'h-56 sm:h-64' : 'h-44 sm:h-48';

  const isOverheadMatPose =
    pose.key === 'reverse-snow-angel' || pose.key === 'prone-ytw';
  const isFrontViewPose = pose.key === 'butterfly-fold';
  const isFrontOrTop = isOverheadMatPose || isFrontViewPose;

  // Estimate facing direction from feet/hands relative to hip
  const facingHintX =
    pose.key === 'doorway-chest-stretch' ||
    pose.key === 'doorframe-row' ||
    pose.key === 'single-leg-calf-raise' ||
    pose.key === 'isometric-wall-sit'
      ? (frame.handL.x - shoulderMid.x)
      : (frame.footL.x + frame.handL.x) / 2 - frame.hip.x;

  // Torso widths adapt naturally to side profile vs front/top view
  const chestW = isFrontOrTop ? 20 : 10.5;
  const waistW = isFrontOrTop ? 13.5 : 8.2;
  const hipW = isFrontOrTop ? 16 : 9.8;

  // Subtle floor contact shadow centered beneath the athlete
  const shadowCx = isFrontOrTop
    ? 140
    : (frame.footL.x + frame.footR.x + frame.hip.x) / 3;
  const shadowRx = isFrontOrTop ? 48 : Math.min(82, Math.max(32, Math.abs(frame.footL.x - frame.handL.x) * 0.46 + 22));

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-sand bg-surface/80 ${heightClass} ${className}`}
      role="img"
      aria-label={`Animated guide for ${pose.name}`}
    >
      <svg
        viewBox="0 0 280 210"
        className="h-full w-full select-none"
        preserveAspectRatio="xMidYMid meet"
      >
        {/* Minimal environment props */}
        {isOverheadMatPose ? (
          <rect
            x="92"
            y="16"
            width="96"
            height="178"
            rx="14"
            fill="var(--figure-prop)"
            fillOpacity="0.1"
            stroke="var(--figure-prop)"
            strokeWidth="1.8"
            strokeDasharray="4 4"
            opacity="0.6"
          />
        ) : (
          <>
            {/* Ground baseline */}
            <line
              x1="20"
              y1="176"
              x2="260"
              y2="176"
              stroke="var(--figure-prop)"
              strokeWidth="1.6"
              strokeLinecap="round"
              opacity="0.5"
            />
            {/* Soft grounding shadow under athlete */}
            <ellipse
              cx={shadowCx}
              cy="176.5"
              rx={shadowRx}
              ry="3.6"
              fill="var(--figure-body)"
              opacity="0.11"
            />
            {pose.prop === 'mat' && (
              <rect
                x="30"
                y="174"
                width="220"
                height="5"
                rx="2.5"
                fill="var(--figure-prop)"
                opacity="0.38"
              />
            )}
          </>
        )}

        {pose.prop === 'wall' && (
          <g opacity="0.72">
            <rect
              x={(pose.propConfig?.wallX ?? 98) - (pose.propConfig?.wallX && pose.propConfig.wallX > 150 ? 0 : 8)}
              y="20"
              width="8"
              height="156"
              rx="2"
              fill="var(--figure-prop)"
              opacity="0.35"
            />
            <line
              x1={pose.propConfig?.wallX ?? 98}
              y1="20"
              x2={pose.propConfig?.wallX ?? 98}
              y2="176"
              stroke="var(--figure-prop)"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </g>
        )}

        {pose.prop === 'doorframe' && (
          <g opacity="0.78">
            <rect
              x={(pose.propConfig?.doorX ?? 192) - 4}
              y="18"
              width="10"
              height="158"
              rx="2.5"
              fill="var(--figure-prop)"
              fillOpacity="0.22"
              stroke="var(--figure-prop)"
              strokeWidth="2"
            />
            <line
              x1={(pose.propConfig?.doorX ?? 192) + 1}
              y1="18"
              x2={(pose.propConfig?.doorX ?? 192) + 30}
              y2="18"
              stroke="var(--figure-prop)"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </g>
        )}

        {pose.prop === 'chair' && (
          <g opacity="0.78">
            <rect
              x={(pose.propConfig?.chairX ?? 46) - 18}
              y={(pose.propConfig?.chairY ?? 126) - 3}
              width="48"
              height="6"
              rx="3"
              fill="var(--figure-prop)"
            />
            <line
              x1={(pose.propConfig?.chairX ?? 46) - 14}
              y1={pose.propConfig?.chairY ?? 126}
              x2={(pose.propConfig?.chairX ?? 46) - 14}
              y2="176"
              stroke="var(--figure-prop)"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <line
              x1={(pose.propConfig?.chairX ?? 46) + 24}
              y1={pose.propConfig?.chairY ?? 126}
              x2={(pose.propConfig?.chairX ?? 46) + 24}
              y2="176"
              stroke="var(--figure-prop)"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <line
              x1={(pose.propConfig?.chairX ?? 46) - 14}
              y1="78"
              x2={(pose.propConfig?.chairX ?? 46) - 14}
              y2={pose.propConfig?.chairY ?? 126}
              stroke="var(--figure-prop)"
              strokeWidth="3.8"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* ── FAR / BACK LIMBS (soft muted depth tone) ── */}
        <g>
          {/* Back Leg */}
          <path
            d={taperedSegmentPath(frame.hip, frame.kneeR, 8.2, 5.8, 1.4, 0.38)}
            fill="var(--figure-body-back)"
            opacity={isFrontOrTop ? 1 : 0.85}
          />
          <path
            d={taperedSegmentPath(frame.kneeR, frame.ankleR, 5.4, 3.1, 1.9, 0.3)}
            fill="var(--figure-body-back)"
            opacity={isFrontOrTop ? 1 : 0.85}
          />
          <FootShape ankle={frame.ankleR} foot={frame.footR} color="var(--figure-body-back)" opacity={isFrontOrTop ? 1 : 0.85} />

          {/* Back Arm */}
          <path
            d={taperedSegmentPath(frame.shoulderR, frame.elbowR, 5.6, 4.0, 0.8, 0.35)}
            fill="var(--figure-body-back)"
            opacity={isFrontOrTop ? 1 : 0.82}
          />
          <path
            d={taperedSegmentPath(frame.elbowR, frame.handR, 3.9, 2.7, 0.7, 0.3)}
            fill="var(--figure-body-back)"
            opacity={isFrontOrTop ? 1 : 0.82}
          />
          <HandShape elbow={frame.elbowR} hand={frame.handR} color="var(--figure-body-back)" opacity={isFrontOrTop ? 1 : 0.82} />
        </g>

        {/* ── SCULPTED HUMAN TORSO, NECK & HEAD ── */}
        <g>
          {/* Neck */}
          <path
            d={taperedSegmentPath(shoulderMid, frame.neck, 4.8, 4.2, 0.2, 0.5)}
            fill="var(--figure-body)"
          />
          {/* Broad-shouldered athletic torso tapering to waist & rounded hips */}
          <path
            d={sculptedTorsoPath(shoulderMid, frame.hip, chestW, waistW, hipW)}
            fill="var(--figure-body)"
          />
          {/* Front-view shoulder bridge */}
          {isFrontOrTop && (
            <path
              d={taperedSegmentPath(frame.shoulderL, frame.shoulderR, 7.2, 7.2, 1.5, 0.5)}
              fill="var(--figure-body)"
            />
          )}
          {/* Subtle waistband / athletic line separating torso & pelvis */}
          {(() => {
            const dx = frame.hip.x - shoulderMid.x;
            const dy = frame.hip.y - shoulderMid.y;
            const len = Math.max(1, Math.hypot(dx, dy));
            const nx = -dy / len;
            const ny = dx / len;
            const cx = lerp(shoulderMid.x, frame.hip.x, 0.72);
            const cy = lerp(shoulderMid.y, frame.hip.y, 0.72);
            const hw = hipW * 0.82;
            return (
              <line
                x1={cx + nx * hw}
                y1={cy + ny * hw}
                x2={cx - nx * hw}
                y2={cy - ny * hw}
                stroke="var(--figure-joint)"
                strokeWidth="1.2"
                strokeLinecap="round"
                opacity="0.32"
              />
            );
          })()}
          {/* Head */}
          <HeadShape
            head={frame.head}
            neck={frame.neck}
            facingHintX={facingHintX}
            color="var(--figure-body)"
            isFrontOrTop={isFrontOrTop}
          />
        </g>

        {/* ── NEAR / FRONT LIMBS (crisp full-contrast silhouette) ── */}
        <g>
          {/* Front Leg: thigh -> knee blend -> sculpted calf -> rounded shoe/foot */}
          <path
            d={taperedSegmentPath(frame.hip, frame.kneeL, 8.8, 6.2, 1.8, 0.36)}
            fill="var(--figure-body)"
          />
          <circle cx={frame.kneeL.x} cy={frame.kneeL.y} r="5.3" fill="var(--figure-body)" />
          <path
            d={taperedSegmentPath(frame.kneeL, frame.ankleL, 5.7, 3.2, 2.2, 0.28)}
            fill="var(--figure-body)"
          />
          <FootShape ankle={frame.ankleL} foot={frame.footL} color="var(--figure-body)" />

          {/* Front Arm: deltoid cap -> bicep taper -> forearm -> oval hand */}
          <circle cx={frame.shoulderL.x} cy={frame.shoulderL.y} r="6.1" fill="var(--figure-body)" />
          <path
            d={taperedSegmentPath(frame.shoulderL, frame.elbowL, 6.0, 4.3, 1.0, 0.35)}
            fill="var(--figure-body)"
          />
          <circle cx={frame.elbowL.x} cy={frame.elbowL.y} r="3.9" fill="var(--figure-body)" />
          <path
            d={taperedSegmentPath(frame.elbowL, frame.handL, 4.2, 2.8, 0.85, 0.28)}
            fill="var(--figure-body)"
          />
          <HandShape elbow={frame.elbowL} hand={frame.handL} color="var(--figure-body)" />
        </g>

        {/* ── ANATOMICAL ACTIVE MUSCLE / TENDON HIGHLIGHTS ── */}
        <MuscleHighlightSegments
          frame={frame}
          shoulderMid={shoulderMid}
          zones={pose.targetZones}
          pulse={Boolean(autoHoldPulse)}
        />
      </svg>

      {badgeLabel && (
        <span className="pointer-events-none absolute top-2.5 left-2.5 rounded-full border border-sand bg-elevated/90 px-2.5 py-0.5 text-[11px] font-medium text-muted backdrop-blur-xs">
          {badgeLabel}
        </span>
      )}

      {size !== 'sm' && (
        <span className="pointer-events-none absolute right-2.5 bottom-2.5 rounded-full bg-elevated/88 px-2.5 py-0.5 text-[10px] font-medium tracking-wide text-accent backdrop-blur-xs">
          {pose.zoneLabel}
        </span>
      )}
    </div>
  );
};
