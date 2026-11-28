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
import { AbsoluteFill, interpolate, random, useCurrentFrame } from 'remotion';


export interface VolumetricFogHUDProps extends BasePresetProps {}

export const VolumetricFogHUD: React.FC<VolumetricFogHUDProps> = ({
  frame: computedFrame,
  progress,
  backgroundColor = '#040608',
  primaryColor = '#00E5FF',
  accentColor,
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

  const flickerSeed = Math.floor(frame / 3);
  const isFlickering = random(flickerSeed) > 0.85;

  const fog1X = interpolate(Math.sin(frame * 0.01), [-1, 1], [-10, 10]);
  const fog1Y = interpolate(Math.cos(frame * 0.015), [-1, 1], [-8, 8]);

  return (
    <AbsoluteFill
      className={className}
      style={{
        backgroundColor,
        overflow: 'hidden',
        fontFamily: "'JetBrains Mono', monospace",
        ...style,
      }}
    >
      {/* Volumetric Light Fog Blobs */}
      <div
        style={{
          position: 'absolute',
          top: '20%',
          left: '30%',
          width: '600px',
          height: '600px',
          borderRadius: '50%',
          background: `radial-gradient(circle, ${primaryColor}25 0%, transparent 70%)`,
          filter: 'blur(80px)',
          transform: `translate(${fog1X}%, ${fog1Y}%)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: '10%',
          right: '25%',
          width: '800px',
          height: '800px',
          borderRadius: '50%',
          background: `radial-gradient(circle, ${effectiveAccent}18 0%, transparent 70%)`,
          filter: 'blur(100px)',
          transform: `translate(${-fog1X}%, ${-fog1Y}%)`,
        }}
      />

      {/* Mechanical HUD indicators */}
      <div
        style={{
          position: 'absolute',
          top: '40px',
          left: '40px',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          color: effectiveAccent,
          opacity: isFlickering ? 0.3 : 0.9,
        }}
      >
        <div
          style={{
            width: '12px',
            height: '12px',
            borderRadius: '50%',
            backgroundColor: effectiveAccent,
            boxShadow: `0 0 10px ${effectiveAccent}`,
          }}
        />
        <span style={{ fontSize: '13px', letterSpacing: '2px' }}>
          ATMOS_DENSITY: 84.2% // FOG_LAYER_ACTIVE
        </span>
      </div>
    </AbsoluteFill>
  );
};