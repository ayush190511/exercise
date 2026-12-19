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

/** Crisp stick segment with rounded anatomical end caps */
function Stick({
  a,
  b,
  width,
  color = 'var(--figure-body)',
  opacity = 1,
}: {
  a: JointPoint;
  b: JointPoint;
  width: number;
  color?: string;
  opacity?: number;
}) {
  return (
    <line
      x1={a.x}
      y1={a.y}
      x2={b.x}
      y2={b.y}
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      opacity={opacity}
    />
  );
}

/** Clean burnt-copper active muscle / tendon highlight directly along the stickman segments */
function StickHighlightOverlay({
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
  const segs: { a: JointPoint; b: JointPoint; w: number }[] = [];

  if (has('chest')) {
    segs.push({
      a: lerpPoint(shoulderMid, frame.hip, 0.08),
      b: lerpPoint(shoulderMid, frame.hip, 0.42),
      w: 11.5,
    });
  }
  if (has('lats') || has('upper-back') || has('spine')) {
    segs.push({
      a: lerpPoint(shoulderMid, frame.hip, 0.1),
      b: lerpPoint(shoulderMid, frame.hip, 0.56),
      w: 11,
    });
  }
  if (has('core') || has('obliques')) {
    segs.push({
      a: lerpPoint(shoulderMid, frame.hip, 0.4),
      b: lerpPoint(shoulderMid, frame.hip, 0.85),
      w: 11,
    });
  }
  if (has('shoulders')) {
    segs.push({
      a: frame.shoulderL,
      b: lerpPoint(frame.shoulderL, frame.elbowL, 0.4),
      w: 10.5,
    });
  }
  if (has('triceps')) {
    segs.push({
      a: lerpPoint(frame.shoulderL, frame.elbowL, 0.2),
      b: lerpPoint(frame.shoulderL, frame.elbowL, 0.92),
      w: 9.2,
    });
  }
  if (has('wrists')) {
    segs.push({
      a: lerpPoint(frame.elbowL, frame.handL, 0.72),
      b: frame.handL,
      w: 8.5,
    });
  }
  if (has('glutes') || has('hips') || has('groin')) {
    segs.push({
      a: lerpPoint(shoulderMid, frame.hip, 0.85),
      b: lerpPoint(frame.hip, frame.kneeL, 0.28),
      w: 12.5,
    });
  }
  if (has('quads') || has('hamstrings')) {
    segs.push({
      a: lerpPoint(frame.hip, frame.kneeL, 0.18),
      b: lerpPoint(frame.hip, frame.kneeL, 0.85),
      w: 10.5,
    });
  }
  if (has('knees')) {
    segs.push({
      a: lerpPoint(frame.hip, frame.kneeL, 0.84),
      b: lerpPoint(frame.kneeL, frame.ankleL, 0.18),
      w: 10,
    });
  }
  if (has('calves')) {
    segs.push({
      a: lerpPoint(frame.kneeL, frame.ankleL, 0.18),
      b: lerpPoint(frame.kneeL, frame.ankleL, 0.76),
      w: 9.5,
    });
  }
  if (has('achilles')) {
    segs.push({
      a: lerpPoint(frame.kneeL, frame.ankleL, 0.72),
      b: frame.ankleL,
      w: 8.5,
    });
  }

  return (
    <g
      className={pulse ? 'animate-pulse-soft' : undefined}
      style={{ pointerEvents: 'none' }}
    >
      {segs.map((s, idx) => (
        <React.Fragment key={idx}>
          <line
            x1={s.a.x}
            y1={s.a.y}
            x2={s.b.x}
            y2={s.b.y}
            stroke="var(--figure-highlight)"
            strokeWidth={s.w + 4}
            strokeLinecap="round"
            opacity={pulse ? 0.28 : 0.14}
          />
          <line
            x1={s.a.x}
            y1={s.a.y}
            x2={s.b.x}
            y2={s.b.y}
            stroke="var(--figure-highlight)"
            strokeWidth={Math.max(4.5, s.w * 0.52)}
            strokeLinecap="round"
            opacity={pulse ? 0.92 : 0.65}
          />
        </React.Fragment>
      ))}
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

  // Human-ratio stroke weights (~7.5-head athletic stickman)
  // Head radius ~9.2px (diameter 18.4px ≈ 1 head on a ~140px standing frame)
  const HEAD_R = 9.2;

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
            x="88"
            y="16"
            width="104"
            height="178"
            rx="12"
            fill="none"
            stroke="var(--figure-prop)"
            strokeWidth="1.8"
            strokeDasharray="4 4"
            opacity="0.58"
          />
        ) : (
          <>
            <line
              x1="20"
              y1="176"
              x2="260"
              y2="176"
              stroke="var(--figure-prop)"
              strokeWidth="1.6"
              strokeLinecap="round"
              opacity="0.55"
            />
            {pose.prop === 'mat' && (
              <rect
                x="30"
                y="174"
                width="220"
                height="4.5"
                rx="2.25"
                fill="var(--figure-prop)"
                opacity="0.4"
              />
            )}
          </>
        )}

        {pose.prop === 'wall' && (
          <g opacity="0.72">
            <line
              x1={pose.propConfig?.wallX ?? 98}
              y1="20"
              x2={pose.propConfig?.wallX ?? 98}
              y2="176"
              stroke="var(--figure-prop)"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </g>
        )}

        {pose.prop === 'doorframe' && (
          <g opacity="0.75">
            <rect
              x={(pose.propConfig?.doorX ?? 192) - 4}
              y="18"
              width="9"
              height="158"
              rx="2"
              fill="none"
              stroke="var(--figure-prop)"
              strokeWidth="2.2"
            />
            <line
              x1={(pose.propConfig?.doorX ?? 192) + 0.5}
              y1="18"
              x2={(pose.propConfig?.doorX ?? 192) + 28}
              y2="18"
              stroke="var(--figure-prop)"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </g>
        )}

        {pose.prop === 'chair' && (
          <g opacity="0.75">
            <line
              x1={(pose.propConfig?.chairX ?? 46) - 18}
              y1={pose.propConfig?.chairY ?? 126}
              x2={(pose.propConfig?.chairX ?? 46) + 28}
              y2={pose.propConfig?.chairY ?? 126}
              stroke="var(--figure-prop)"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <line
              x1={(pose.propConfig?.chairX ?? 46) - 14}
              y1={pose.propConfig?.chairY ?? 126}
              x2={(pose.propConfig?.chairX ?? 46) - 14}
              y2="176"
              stroke="var(--figure-prop)"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <line
              x1={(pose.propConfig?.chairX ?? 46) + 24}
              y1={pose.propConfig?.chairY ?? 126}
              x2={(pose.propConfig?.chairX ?? 46) + 24}
              y2="176"
              stroke="var(--figure-prop)"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <line
              x1={(pose.propConfig?.chairX ?? 46) - 14}
              y1="78"
              x2={(pose.propConfig?.chairX ?? 46) - 14}
              y2={pose.propConfig?.chairY ?? 126}
              stroke="var(--figure-prop)"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* ── FAR / BACK LIMBS (clean depth separation) ── */}
        <g>
          <Stick a={frame.hip} b={frame.kneeR} width={5.8} color="var(--figure-body-back)" opacity={isFrontOrTop ? 1 : 0.72} />
          <Stick a={frame.kneeR} b={frame.ankleR} width={5.0} color="var(--figure-body-back)" opacity={isFrontOrTop ? 1 : 0.72} />
          <Stick a={frame.ankleR} b={frame.footR} width={4.6} color="var(--figure-body-back)" opacity={isFrontOrTop ? 1 : 0.72} />

          <Stick a={frame.shoulderR} b={frame.elbowR} width={4.6} color="var(--figure-body-back)" opacity={isFrontOrTop ? 1 : 0.68} />
          <Stick a={frame.elbowR} b={frame.handR} width={4.0} color="var(--figure-body-back)" opacity={isFrontOrTop ? 1 : 0.68} />
        </g>

        {/* ── SPINE, SHOULDERS, NECK & PROPORTIONAL HEAD ── */}
        <g>
          {/* Spine (shoulder midpoint to pelvis) */}
          <Stick a={shoulderMid} b={frame.hip} width={6.8} />
          {/* Shoulder bar (natural anatomical width in front/top views) */}
          {isFrontOrTop && (
            <Stick a={frame.shoulderL} b={frame.shoulderR} width={5.6} />
          )}
          {/* Pelvis hint bar for front/top symmetry */}
          {isFrontOrTop && (
            <circle cx={frame.hip.x} cy={frame.hip.y} r="4.2" fill="var(--figure-body)" />
          )}
          {/* Neck */}
          <Stick a={shoulderMid} b={frame.neck} width={4.2} />
          {/* Clean proportional head */}
          <circle cx={frame.head.x} cy={frame.head.y} r={HEAD_R} fill="var(--figure-body)" />
        </g>

        {/* ── NEAR / FRONT LIMBS (crisp stickman proportions) ── */}
        <g>
          <Stick a={frame.hip} b={frame.kneeL} width={6.2} />
          <Stick a={frame.kneeL} b={frame.ankleL} width={5.2} />
          <Stick a={frame.ankleL} b={frame.footL} width={4.8} />

          <Stick a={frame.shoulderL} b={frame.elbowL} width={4.8} />
          <Stick a={frame.elbowL} b={frame.handL} width={4.2} />
        </g>

        {/* ── SUBTLE ARTICULATED JOINT PINS ── */}
        {[frame.shoulderL, frame.elbowL, frame.hip, frame.kneeL, frame.ankleL].map(
          (pt, idx) => (
            <circle
              key={idx}
              cx={pt.x}
              cy={pt.y}
              r="1.65"
              fill="var(--figure-joint)"
              opacity="0.85"
            />
          )
        )}

        {/* ── ACTIVE MUSCLE / TENDON HIGHLIGHTS ── */}
        <StickHighlightOverlay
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
