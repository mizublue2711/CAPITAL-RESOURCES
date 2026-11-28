export interface BasePresetProps {
  frame?: number;
  /** Animation progress 0..1 for standard timeline drivers */
  progress?: number;
  backgroundColor?: string;
  primaryColor?: string;
  accentColor?: string;
  className?: string;
  style?: React.CSSProperties;
}

import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';


export interface IsometricGridBgProps extends BasePresetProps {
  gridSize?: number;
  gridRows?: number;
  gridCols?: number;
}

export const IsometricGridBg: React.FC<IsometricGridBgProps> = ({
  frame: computedFrame,
  progress,
  backgroundColor = '#050505',
  primaryColor = '#00E5FF',
  accentColor,
  gridRows = 16,
  gridCols = 16,
  className,
  style,
}) => {
  const computedFrame = progress !== undefined ? Math.round(progress * 150) : computedFrame;
  const effectiveAccent = accentColor || primaryColor;
  let hookFrame = 0;
  let isInRemotion = true;
  try {
    hookFrame = useCurrentFrame();
  } catch {
    hookFrame = 0;
    isInRemotion = false;
  }

  const [animFrame, setAnimFrame] = React.useState(0);

  React.useEffect(() => {
    if (computedFrame !== undefined || isInRemotion) return;
    let animId: number;
    let startTime = performance.now();
    const loop = (now: number) => {
      const elapsed = (now - startTime) / 1000;
      setAnimFrame(Math.floor(elapsed * 60));
      animId = requestAnimationFrame(loop);
    };
    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [computedFrame, isInRemotion]);

  const frame = computedFrame ?? (isInRemotion ? hookFrame : animFrame);

  const planeYTranslation = interpolate(frame % 180, [0, 180], [0, 60]);

  return (
    <AbsoluteFill
      className={className}
      style={{
        backgroundColor,
        overflow: 'hidden',
        perspective: '1200px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        ...style,
      }}
    >
      <div
        style={{
          width: '2000px',
          height: '2000px',
          display: 'grid',
          gridTemplateColumns: `repeat(${gridCols}, 1fr)`,
          gridTemplateRows: `repeat(${gridRows}, 1fr)`,
          gap: '12px',
          transform: `rotateX(60deg) rotateZ(-45deg) translateY(${planeYTranslation}px)`,
          transformStyle: 'preserve-3d',
        }}
      >
        {Array.from({ length: gridRows * gridCols }).map((_, idx) => {
          const r = Math.floor(idx / gridCols);
          const c = idx % gridCols;

          const distFromCenter = Math.sqrt((r - gridRows / 2) ** 2 + (c - gridCols / 2) ** 2);
          const pulseWave = Math.sin(distFromCenter * 0.5 - frame * 0.08);
          const opacity = interpolate(pulseWave, [-1, 1], [0.08, 0.65]);
          const elevation = interpolate(pulseWave, [-1, 1], [0, 24]);
          const isPeak = opacity > 0.45;
          const tileBorder = isPeak ? effectiveAccent : primaryColor;

          return (
            <div
              key={idx}
              style={{
                borderRadius: '6px',
                border: `1px solid ${tileBorder}`,
                backgroundColor: `${tileBorder}10`,
                boxShadow: isPeak ? `0 0 15px ${effectiveAccent}40` : 'none',
                opacity,
                transform: `translateZ(${elevation}px)`,
                transition: 'none',
              }}
            />
          );
        })}
      </div>
    </AbsoluteFill>
  );
};