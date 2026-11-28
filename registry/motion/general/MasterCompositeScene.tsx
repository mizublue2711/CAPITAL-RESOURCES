// Central SSOT MasterCompositeScene - Unified Multi-Sequence Stage
import React from 'react';
import { useCurrentFrame, useVideoConfig, interpolate, Easing } from 'remotion';

export interface MasterCompositeSceneProps {
  /** Animation progress 0..1 (overrides frame when provided) */
  progress?: number;
  /** Active sequence index (1..6) */
  activeSequence?: number;
  /** Primary accent color */
  accentColor?: string;
  /** Sequence headline */
  headline?: string;
  /** Custom children for active scene */
  children?: React.ReactNode;
}

export const MasterCompositeScene: React.FC<MasterCompositeSceneProps> = ({
  progress,
  activeSequence = 1,
  accentColor = '#06b6d4',
  headline = 'Master Director Presentation',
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

  const frame = progress !== undefined ? Math.round(progress * 150) : hookFrame;

  const cameraZoom = interpolate(frame, [0, 60], [1.8, 1.0], {
    easing: Easing.bezier(0.16, 1, 0.3, 1),
    extrapolateRight: 'clamp',
  });

  const fadeOut = interpolate(frame, [130, 150], [1, 0], {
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
        background: '#030712',
        color: '#ffffff',
        overflow: 'hidden',
        opacity: fadeOut,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          transform: `scale(${cameraZoom})`,
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'transform 0.1s ease-out',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div style={{ fontSize: 13, letterSpacing: '0.2em', color: accentColor, fontWeight: 700 }}>
            SEQUENCE {activeSequence} / 6
          </div>
          <h1 style={{ fontSize: 36, fontWeight: 800, margin: '8px 0 0 0' }}>{headline}</h1>
        </div>

        <div style={{ width: '80%', maxWidth: 800, minHeight: 320 }}>
          {children || (
            <div
              style={{
                width: '100%',
                height: '100%',
                borderRadius: 24,
                border: '1px solid rgba(255, 255, 255, 0.1)',
                background: 'rgba(17, 24, 39, 0.6)',
                backdropFilter: 'blur(20px)',
                padding: 32,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: `0 20px 50px rgba(0, 0, 0, 0.5), 0 0 40px ${accentColor}22`,
              }}
            >
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 20, fontWeight: 600 }}>Decoupled SSOT Stage Active</div>
                <div style={{ fontSize: 14, color: '#9ca3af', marginTop: 8 }}>Frame: {frame} | Progress: {(frame / 150).toFixed(2)}</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MasterCompositeScene;
