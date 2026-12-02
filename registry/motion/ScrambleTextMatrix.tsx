import React, { useMemo } from 'react';

export interface ScrambleTextMatrixProps {
  /** Animation progress 0.0 -> 1.0 driving character deciphering */
  progress?: number;
  /** Target decoded text */
  text: string;
  /** Scramble cycling frequency factor (default: 8) */
  scrambleSpeed?: number;
  /** Scramble glyph alphabet */
  charset?: string;
  /** Color for resolved text */
  color?: string;
  /** Color for unresolved scrambling glyphs */
  unsolvedColor?: string;
  /** Monospace font family */
  fontFamily?: string;
  /** Optional container class */
  className?: string;
  /** Optional container style */
  style?: React.CSSProperties;
}

const DEFAULT_CHARSET = '0123456789ABCDEF#$@%&*';

/**
 * Deterministic pseudo-random character selector
 */
function getPseudoRandomChar(index: number, step: number, charset: string): string {
  // LCG pseudo-hash based on character index and quantized step
  const hash = (index * 9301 + step * 49297 + 233280) % 233280;
  const charIdx = hash % charset.length;
  return charset[charIdx];
}

/**
 * ScrambleTextMatrix (Tier-1 Universal Primitive)
 * Cyberpunk / Hacker matrix cipher text decoding effect.
 * 100% deterministic math, zero external runtime dependencies.
 */
export const ScrambleTextMatrix: React.FC<ScrambleTextMatrixProps> = ({
  progress = 0,
  text,
  scrambleSpeed = 8,
  charset = DEFAULT_CHARSET,
  color,
  unsolvedColor = 'rgba(255, 255, 255, 0.4)',
  fontFamily,
  className,
  style,
}) => {
  const clampedProgress = Math.min(1, Math.max(0, progress));
  const effectiveColor = color || 'var(--cap-accent-cyan, #00e5ff)';
  const effectiveFontFamily = fontFamily || 'var(--cap-font-mono, "SF Mono", "Fira Code", monospace)';

  const totalLength = text.length;
  const solvedCount = Math.floor(clampedProgress * totalLength);

  // Discrete time step for character flipping
  const step = Math.floor(clampedProgress * 60 * (scrambleSpeed / 4));

  const renderedChars = useMemo(() => {
    return text.split('').map((targetChar, index) => {
      // Spaces remain spaces
      if (targetChar === ' ') {
        return { char: ' ', isSolved: true };
      }

      if (index < solvedCount || clampedProgress >= 1) {
        return { char: targetChar, isSolved: true };
      }

      // Pseudo-random deterministic glyph
      const scrambleChar = getPseudoRandomChar(index, step, charset);
      return { char: scrambleChar, isSolved: false };
    });
  }, [text, solvedCount, clampedProgress, step, charset]);

  return (
    <span
      className={className}
      style={{
        display: 'inline-block',
        fontFamily: effectiveFontFamily,
        letterSpacing: '0.05em',
        userSelect: 'none',
        ...style,
      }}
    >
      {renderedChars.map((item, idx) => (
        <span
          key={idx}
          style={{
            color: item.isSolved ? effectiveColor : unsolvedColor,
            transition: 'color 0.15s ease',
          }}
        >
          {item.char}
        </span>
      ))}
    </span>
  );
};

export default ScrambleTextMatrix;
