import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { JointPoint, MannequinFrame, PoseKey } from '../types/fitness';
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

function getHighlightCoords(
  frame: MannequinFrame,
  keys: (keyof MannequinFrame | 'torsoMid' | 'pelvis')[]
): JointPoint[] {
  return keys.map((k) => {
    if (k === 'torsoMid') {
      return {
        x: (frame.shoulderL.x + frame.shoulderR.x + frame.hip.x * 1.1) / 3.1,
        y: (frame.shoulderL.y + frame.shoulderR.y + frame.hip.y * 1.1) / 3.1,
      };
    }
    if (k === 'pelvis') return frame.hip;
    return frame[k];
  });
}

function Limb({
  a,
  b,
  width = 8.5,
  opacity = 1,
  color = 'var(--figure-body)',
}: {
  a: JointPoint;
  b: JointPoint;
  width?: number;
  opacity?: number;
  color?: string;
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

      // Subtle isometric hold around peak (0.5) when pose.holdPeak is true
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

  const highlightCoords = useMemo(
    () => getHighlightCoords(frame, pose.highlightPoints),
    [frame, pose.highlightPoints]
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
            y="18"
            width="96"
            height="174"
            rx="12"
            fill="none"
            stroke="var(--figure-prop)"
            strokeWidth="2"
            strokeDasharray="4 4"
            opacity="0.55"
          />
        ) : (
          <>
            {/* Ground / floor baseline */}
            <line
              x1="22"
              y1="176"
              x2="258"
              y2="176"
              stroke="var(--figure-prop)"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.55"
            />
            {pose.prop === 'mat' && (
              <rect
                x="34"
                y="174"
                width="212"
                height="5"
                rx="2.5"
                fill="var(--figure-prop)"
                opacity="0.4"
              />
            )}
          </>
        )}

        {pose.prop === 'wall' && (
          <g opacity="0.7">
            <line
              x1={pose.propConfig?.wallX ?? 98}
              y1="22"
              x2={pose.propConfig?.wallX ?? 98}
              y2="176"
              stroke="var(--figure-prop)"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <line
              x1={(pose.propConfig?.wallX ?? 98) + (pose.propConfig?.wallX && pose.propConfig.wallX > 150 ? 6 : -6)}
              y1="30"
              x2={(pose.propConfig?.wallX ?? 98) + (pose.propConfig?.wallX && pose.propConfig.wallX > 150 ? 6 : -6)}
              y2="170"
              stroke="var(--figure-prop)"
              strokeWidth="1.5"
              strokeDasharray="3 6"
              opacity="0.5"
            />
          </g>
        )}

        {pose.prop === 'doorframe' && (
          <g opacity="0.75">
            <rect
              x={(pose.propConfig?.doorX ?? 192) - 4}
              y="18"
              width="10"
              height="158"
              rx="2"
              fill="none"
              stroke="var(--figure-prop)"
              strokeWidth="2.5"
            />
            <line
              x1={(pose.propConfig?.doorX ?? 192) + 1}
              y1="18"
              x2={(pose.propConfig?.doorX ?? 192) + 28}
              y2="18"
              stroke="var(--figure-prop)"
              strokeWidth="2.5"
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
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <line
              x1={(pose.propConfig?.chairX ?? 46) - 14}
              y1={pose.propConfig?.chairY ?? 126}
              x2={(pose.propConfig?.chairX ?? 46) - 14}
              y2="176"
              stroke="var(--figure-prop)"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <line
              x1={(pose.propConfig?.chairX ?? 46) + 24}
              y1={pose.propConfig?.chairY ?? 126}
              x2={(pose.propConfig?.chairX ?? 46) + 24}
              y2="176"
              stroke="var(--figure-prop)"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <line
              x1={(pose.propConfig?.chairX ?? 46) - 14}
              y1="78"
              x2={(pose.propConfig?.chairX ?? 46) - 14}
              y2={pose.propConfig?.chairY ?? 126}
              stroke="var(--figure-prop)"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* Back/far limbs slightly softened for clean depth */}
        <Limb a={frame.hip} b={frame.kneeR} width={9.5} opacity={0.48} />
        <Limb a={frame.kneeR} b={frame.ankleR} width={8} opacity={0.48} />
        <Limb a={frame.ankleR} b={frame.footR} width={6.5} opacity={0.48} />

        <Limb a={frame.shoulderR} b={frame.elbowR} width={7} opacity={0.5} />
        <Limb a={frame.elbowR} b={frame.handR} width={6} opacity={0.5} />

        {/* Torso & Neck */}
        <Limb a={shoulderMid} b={frame.hip} width={15} opacity={0.94} />
        <Limb a={frame.shoulderL} b={frame.shoulderR} width={11} opacity={0.92} />
        <Limb a={frame.neck} b={shoulderMid} width={7} />

        {/* Head */}
        <circle cx={frame.head.x} cy={frame.head.y} r="10.5" fill="var(--figure-body)" />

        {/* Front/near limbs */}
        <Limb a={frame.hip} b={frame.kneeL} width={10} />
        <Limb a={frame.kneeL} b={frame.ankleL} width={8.5} />
        <Limb a={frame.ankleL} b={frame.footL} width={7} />

        <Limb a={frame.shoulderL} b={frame.elbowL} width={7.5} />
        <Limb a={frame.elbowL} b={frame.handL} width={6.5} />

        {/* Subtle articulated joint pins */}
        {[frame.shoulderL, frame.elbowL, frame.hip, frame.kneeL, frame.ankleL].map(
          (pt, idx) => (
            <circle
              key={idx}
              cx={pt.x}
              cy={pt.y}
              r="2.2"
              fill="var(--figure-joint)"
              opacity="0.72"
            />
          )
        )}

        {/* Active muscle / tendon burnt copper highlights */}
        {highlightCoords.map((pt, idx) => (
          <g key={idx}>
            <circle
              cx={pt.x}
              cy={pt.y}
              r={autoHoldPulse ? 14 : 10}
              fill="var(--figure-highlight)"
              opacity={autoHoldPulse ? 0.36 : 0.2}
              className={autoHoldPulse ? 'animate-pulse-soft' : undefined}
            />
            <circle
              cx={pt.x}
              cy={pt.y}
              r={autoHoldPulse ? 5.2 : 3.8}
              fill="var(--figure-highlight)"
              opacity={autoHoldPulse ? 0.96 : 0.72}
            />
          </g>
        ))}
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
