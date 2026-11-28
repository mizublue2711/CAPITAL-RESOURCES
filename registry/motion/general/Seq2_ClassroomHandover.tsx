// Central SSOT Seq2_ClassroomHandover - Brand-Agnostic Classroom Handover Sequence
import React from 'react';
import { useCurrentFrame, useVideoConfig, spring, interpolate } from 'remotion';

export interface Seq2_ClassroomHandoverProps {
  /** Animation progress 0..1 (overrides frame when provided) */
  progress?: number;
  /** Custom children or props slot */
  children?: React.ReactNode;
  /** Classroom topic headline */
  title?: string;
  /** Accent glow color */
  accentColor?: string;
}

export const Seq2_ClassroomHandover: React.FC<Seq2_ClassroomHandoverProps> = ({
  progress,
  children,
  title = 'Interactive Handover',
  accentColor = '#38bdf8',
}) => {
  let hookFrame = 0;
  let fps = 30;
  try {
    hookFrame = useCurrentFrame();
    const config = useVideoConfig();
    fps = config.fps || 30;
  } catch {
    hookFrame = 0;
  }

  const frame = progress !== undefined ? Math.round(progress * 120) : hookFrame;

  // 1. Entrance Title Spring
  const titleSpring = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 100 },
  });
  const titleTranslateY = interpolate(titleSpring, [0, 1], [-60, 0]);
  const titleOpacity = interpolate(titleSpring, [0, 0.4, 1], [0, 1, 1]);

  // 2. Central Device Handover Spring
  const deviceSpring = spring({
    frame: Math.max(0, frame - 15),
    fps,
    config: { damping: 12, stiffness: 90 },
  });
  const deviceScale = interpolate(deviceSpring, [0, 1], [0.82, 1]);
  const deviceTranslateY = interpolate(deviceSpring, [0, 1], [80, 0]);

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minWidth: 960,
        minHeight: 540,
        background: '#090d16',
        color: '#ffffff',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: `radial-gradient(circle at 50% 50%, ${accentColor}22 0%, transparent 70%)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: 60,
          textAlign: 'center',
          transform: `translateY(${titleTranslateY}px)`,
          opacity: titleOpacity,
        }}
      >
        <h2 style={{ fontSize: 36, fontWeight: 800, margin: 0, letterSpacing: '-0.02em' }}>{title}</h2>
      </div>

      <div
        style={{
          transform: `translateY(${deviceTranslateY}px) scale(${deviceScale})`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {children || (
          <div
            style={{
              width: 440,
              height: 280,
              borderRadius: 24,
              border: `2px solid ${accentColor}55`,
              background: 'rgba(15, 23, 42, 0.85)',
              backdropFilter: 'blur(16px)',
              padding: 24,
              boxShadow: `0 20px 40px -10px ${accentColor}33`,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              alignItems: 'center',
            }}
          >
            <div style={{ fontSize: 18, fontWeight: 600, color: accentColor }}>Handover Telemetry Active</div>
            <div style={{ fontSize: 13, color: '#94a3b8', marginTop: 8 }}>Dynamic Box & Tablet Rig</div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Seq2_ClassroomHandover;
