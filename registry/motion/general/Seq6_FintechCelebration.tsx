// Central SSOT Seq6_FintechCelebration - Brand-Agnostic Fintech 3D Flip Celebration
import React from 'react';
import { useCurrentFrame, useVideoConfig, spring, interpolate } from 'remotion';

export interface Seq6_FintechCelebrationProps {
  /** Animation progress 0..1 (overrides frame when provided) */
  progress?: number;
  /** Card primary accent color */
  cardColor?: string;
  /** Card holder display name */
  holderName?: string;
  /** Optional custom card content */
  children?: React.ReactNode;
}

export const Seq6_FintechCelebration: React.FC<Seq6_FintechCelebrationProps> = ({
  progress,
  cardColor = '#3b82f6',
  holderName = 'VALUED MEMBER',
  children,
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

  // 1. Entrance Spring
  const enterSpring = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 95 },
  });
  const headerOpacity = interpolate(enterSpring, [0, 0.4, 1], [0, 1, 1]);

  // 2. Card Spring 3D Flip Entrance
  const cardEntrance = spring({
    frame: Math.max(0, frame - 10),
    fps,
    config: { damping: 13, stiffness: 85, mass: 0.9 },
  });

  const cardRotateY = interpolate(cardEntrance, [0, 1], [-75, 0]);
  const cardRotateX = interpolate(cardEntrance, [0, 1], [24, 6]);
  const cardTranslateY = interpolate(cardEntrance, [0, 1], [80, 0]);
  const cardScale = interpolate(cardEntrance, [0, 1], [0.65, 1]);
  const cardOpacity = interpolate(cardEntrance, [0, 0.3], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minWidth: 960,
        minHeight: 540,
        background: '#040711',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        perspective: 1200,
      }}
    >
      <div style={{ opacity: headerOpacity, textAlign: 'center', marginBottom: 30 }}>
        <h2 style={{ color: '#ffffff', fontSize: 32, fontWeight: 700, margin: 0 }}>Smart Fintech Card</h2>
      </div>

      <div
        style={{
          transform: `translateY(${cardTranslateY}px) scale(${cardScale}) rotateY(${cardRotateY}deg) rotateX(${cardRotateX}deg)`,
          opacity: cardOpacity,
          transformStyle: 'preserve-3d',
        }}
      >
        {children || (
          <div
            style={{
              width: 420,
              height: 260,
              borderRadius: 20,
              background: `linear-gradient(135deg, ${cardColor}, #1e1b4b)`,
              boxShadow: '0 25px 50px -12px rgba(0,0,0,0.8), 0 0 30px rgba(59,130,246,0.3)',
              padding: 24,
              color: '#ffffff',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              border: '1px solid rgba(255,255,255,0.2)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 16, fontWeight: 700, letterSpacing: '0.1em' }}>CAPITAL CARD</span>
              <div style={{ width: 40, height: 28, background: '#f59e0b', borderRadius: 6 }} />
            </div>
            <div>
              <div style={{ fontSize: 18, letterSpacing: '0.15em', fontFamily: 'monospace' }}>•••• •••• •••• 8892</div>
              <div style={{ fontSize: 12, marginTop: 12, color: '#93c5fd' }}>{holderName}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Seq6_FintechCelebration;
