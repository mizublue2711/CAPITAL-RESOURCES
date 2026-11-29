import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

/**
 * Structural MotionValue interface compatible with Framer Motion's MotionValue<number>
 * without coupling satellite projects to `framer-motion` at compile or runtime.
 */
export interface MotionValue<T = number> {
  get: () => T;
}

/**
 * Standard SSOT PBR 6-File Texture Slot contract (Law 5).
 */
export interface Pbr6Slot {
  albedo?: string;
  normal?: string;
  roughness?: string;
  metallic?: string;
  emissive?: string;
  ao?: string;
}

/**
 * Spatial contract mirrored from `FrostedMetricCapsule.meta.json` (Law 6).
 */
export const FROSTED_METRIC_CAPSULE_META = {
  id: '3d.FrostedMetricCapsule',
  boundingBox: { x: 1.2, y: 2.4, z: 0.8 },
  pivots: {
    center: [0, 0, 0] as readonly [number, number, number],
    base: [0, -1.2, 0] as readonly [number, number, number],
  },
  sockets: {
    metricBaseAnchor: [0, -1.2, 0] as readonly [number, number, number],
    ambientBounceLightTarget: [0, 1.2, 0.35] as readonly [number, number, number],
    subscriptLabelSlot: [0.65, -0.9, 0.4] as readonly [number, number, number],
  },
} as const;

export interface FrostedMetricCapsuleProps {
  /**
   * Normalized timeline driver in [0.0, 1.0].
   * - 0.0 -> 0.5: Ramps internal amber neon core emission and frosted opal subsurface scattering.
   * - 0.5 -> 1.0: Tilts assembly 8 degrees for specular edge sweep and elastically drifts the two `%` serum micro-droplets.
   */
  progress?: number | MotionValue<number>;
  /**
   * Numeric or formatted metric string rendered as bold filleted 3D geometry (e.g. "30", "98", "4.5").
   */
  value?: string | number;
  /**
   * Show the superscript `%` symbol with two zero-gravity glass serum micro-droplets.
   */
  showPercent?: boolean;
  /**
   * Toggle the translucent outer frosted opal capsule shell framing the 1.2 x 2.4 x 0.8 volume.
   */
  showCapsuleShell?: boolean;
  /**
   * Enable the warm amber specular bounce PointLight at `ambientBounceLightTarget`.
   */
  enableBounceLight?: boolean;
  /**
   * Enable the soft multi-layered contact ambient-occlusion shadow plane at `metricBaseAnchor`.
   */
  enableContactShadow?: boolean;
  /**
   * Standard PBR 6-File Texture Slot overrides for the frosted opal outer shell.
   */
  pbr?: Pbr6Slot;
  /**
   * Optional explicit CSS variable / color overrides. Accepts hex or `var(--cap-...)` expressions.
   */
  glassTint?: string;
  neonAmber?: string;
  radiusToken?: string | number;
  /**
   * Optional DOM element used as the style root when resolving `var(--cap-...)` custom properties.
   */
  themeElement?: HTMLElement | null;
  /**
   * Standard Three.js group transform props (compatible across R3F v8 & v9).
   */
  position?: [number, number, number] | THREE.Vector3;
  rotation?: [number, number, number] | THREE.Euler;
  scale?: number | [number, number, number] | THREE.Vector3;
  visible?: boolean;
}

interface ResolvedCapTokens {
  glassTint: string;
  neonAmber: string;
  amberDeep: string;
  radius: number;
  roughness: number;
  transmission: number;
  shadowColor: string;
}

const DEFAULT_TOKENS: ResolvedCapTokens = {
  glassTint: '#F8F8F8',
  neonAmber: '#FF6800',
  amberDeep: '#FF5B00',
  radius: 0.065,
  roughness: 0.3,
  transmission: 0.8,
  shadowColor: '#1C0E05',
};

// Explicit CSS variable declarations adhering to Law 4 (Dynamic CSS Variables).
const CAP_CSS_VARS = {
  glassTint: 'var(--cap-glass-tint, #F8F8F8)',
  neonAmber: 'var(--cap-neon-amber, #FF6800)',
  amberDeep: 'var(--cap-amber-deep, #FF5B00)',
  radius: 'var(--cap-radius, 0.065)',
  roughness: 'var(--cap-glass-roughness, 0.30)',
  transmission: 'var(--cap-glass-transmission, 0.80)',
  shadowColor: 'var(--cap-shadow-color, #1C0E05)',
} as const;

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * Deterministic damped-elastic wave purely driven by normalized progress t in [0, 1].
 */
function elasticDrift(t: number, phaseOffset: number): number {
  const x = clamp01(t);
  const envelope = Math.sin(x * Math.PI);
  const oscillation =
    Math.sin(x * Math.PI * 2.5 + phaseOffset) * Math.exp(-1.35 * x);
  return (envelope * 0.65 + oscillation * 0.45);
}

function resolveProgressValue(
  progress: number | MotionValue<number> | undefined
): number {
  if (typeof progress === 'number') {
    return clamp01(progress);
  }
  if (progress && typeof progress.get === 'function') {
    return clamp01(progress.get());
  }
  return 0;
}

function extractCssVarName(expr: string): { name: string | null; fallback: string } {
  const match = expr.trim().match(/^var\(\s*(--[a-zA-Z0-9_-]+)\s*(?:,\s*([^)]+))?\)$/);
  if (!match) {
    return { name: null, fallback: expr.trim() };
  }
  return {
    name: match[1],
    fallback: (match[2] ?? '').trim(),
  };
}

function resolveCssValue(
  expr: string,
  computed: CSSStyleDeclaration | null,
  fallback: string
): string {
  const { name, fallback: exprFallback } = extractCssVarName(expr);
  if (name && computed) {
    const raw = computed.getPropertyValue(name).trim();
    if (raw.length > 0) return raw;
  }
  if (!name && expr.trim().length > 0) {
    return expr.trim();
  }
  return exprFallback || fallback;
}

function parseRadiusToWorldUnits(raw: string | number, fallback: number): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return THREE.MathUtils.clamp(raw > 1 ? raw * 0.0085 : raw, 0.015, 0.14);
  }
  const trimmed = String(raw).trim();
  const numeric = parseFloat(trimmed);
  if (!Number.isFinite(numeric)) return fallback;
  if (trimmed.endsWith('px')) {
    // Map design fillet radius (~6-8px) cleanly into 3D world bevel units
    return THREE.MathUtils.clamp(numeric * 0.0085, 0.015, 0.14);
  }
  if (trimmed.endsWith('rem')) {
    return THREE.MathUtils.clamp(numeric * 0.12, 0.015, 0.14);
  }
  return THREE.MathUtils.clamp(numeric > 1 ? numeric * 0.0085 : numeric, 0.015, 0.14);
}

function parseUnitFloat(raw: string, fallback: number, min: number, max: number): number {
  const n = parseFloat(raw);
  return Number.isFinite(n) ? THREE.MathUtils.clamp(n, min, max) : fallback;
}

function resolveCapTokens(
  themeElement: HTMLElement | null | undefined,
  overrides: {
    glassTint?: string;
    neonAmber?: string;
    radiusToken?: string | number;
  }
): ResolvedCapTokens {
  let computed: CSSStyleDeclaration | null = null;
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const target = themeElement ?? document.documentElement;
    if (target) {
      computed = window.getComputedStyle(target);
    }
  }

  const glassTint = resolveCssValue(
    overrides.glassTint ?? CAP_CSS_VARS.glassTint,
    computed,
    DEFAULT_TOKENS.glassTint
  );
  const neonAmber = resolveCssValue(
    overrides.neonAmber ?? CAP_CSS_VARS.neonAmber,
    computed,
    DEFAULT_TOKENS.neonAmber
  );
  const amberDeep = resolveCssValue(
    CAP_CSS_VARS.amberDeep,
    computed,
    DEFAULT_TOKENS.amberDeep
  );
  const radiusExpr =
    overrides.radiusToken !== undefined
      ? String(overrides.radiusToken)
      : CAP_CSS_VARS.radius;
  const resolvedRadiusStr = resolveCssValue(
    radiusExpr,
    computed,
    String(DEFAULT_TOKENS.radius)
  );
  const roughnessStr = resolveCssValue(
    CAP_CSS_VARS.roughness,
    computed,
    String(DEFAULT_TOKENS.roughness)
  );
  const transmissionStr = resolveCssValue(
    CAP_CSS_VARS.transmission,
    computed,
    String(DEFAULT_TOKENS.transmission)
  );
  const shadowColor = resolveCssValue(
    CAP_CSS_VARS.shadowColor,
    computed,
    DEFAULT_TOKENS.shadowColor
  );

  return {
    glassTint,
    neonAmber,
    amberDeep,
    radius: parseRadiusToWorldUnits(resolvedRadiusStr, DEFAULT_TOKENS.radius),
    roughness: parseUnitFloat(roughnessStr, DEFAULT_TOKENS.roughness, 0.15, 0.65),
    transmission: parseUnitFloat(transmissionStr, DEFAULT_TOKENS.transmission, 0.4, 0.95),
    shadowColor,
  };
}

/**
 * Generates a subtle procedural micro-frosted glass roughness/normal canvas map
 * used as fallback when no external PBR textures are provided in `pbr`.
 */
function createProceduralFrostedRoughnessTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const data = img.data;
  // Deterministic LCG micro-grain for silky frosted glass dispersion (zero Math.random drift)
  let seed = 133742;
  for (let i = 0; i < data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const grain = (seed >>> 24) / 255;
    const val = Math.round(185 + grain * 42); // Fine satin frosted micro-texture
    data[i] = val;
    data[i + 1] = val;
    data[i + 2] = val;
    data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Ensures `uv2` exists on any BufferGeometry so PBR `aoMap` renders accurately.
 */
function ensureUv2(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const uv = geometry.getAttribute('uv');
  if (uv && !geometry.getAttribute('uv2')) {
    geometry.setAttribute('uv2', new THREE.BufferAttribute(new Float32Array(uv.array), 2));
  }
  return geometry;
}

/**
 * Rounded rectangle helper in CCW winding for outer shape or CW winding for holes.
 */
function createRoundedRectPath(
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  clockwise = false
): THREE.Path {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  const path = new THREE.Path();
  if (!clockwise) {
    path.moveTo(x + rad, y);
    path.lineTo(x + w - rad, y);
    path.quadraticCurveTo(x + w, y, x + w, y + rad);
    path.lineTo(x + w, y + h - rad);
    path.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    path.lineTo(x + rad, y + h);
    path.quadraticCurveTo(x, y + h, x, y + h - rad);
    path.lineTo(x, y + rad);
    path.quadraticCurveTo(x, y, x + rad, y);
  } else {
    path.moveTo(x + rad, y);
    path.quadraticCurveTo(x, y, x, y + rad);
    path.lineTo(x, y + h - rad);
    path.quadraticCurveTo(x, y + h, x + rad, y + h);
    path.lineTo(x + w - rad, y + h);
    path.quadraticCurveTo(x + w, y + h, x + w, y + h - rad);
    path.lineTo(x + w, y + rad);
    path.quadraticCurveTo(x + w, y, x + w - rad, y);
    path.lineTo(x + rad, y);
  }
  path.closePath();
  return path;
}

function createRoundedRectShape(
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): THREE.Shape {
  const shape = new THREE.Shape();
  const rad = Math.min(r, w * 0.5, h * 0.5);
  shape.moveTo(x + rad, y);
  shape.lineTo(x + w - rad, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + rad);
  shape.lineTo(x + w, y + h - rad);
  shape.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  shape.lineTo(x + rad, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - rad);
  shape.lineTo(x, y + rad);
  shape.quadraticCurveTo(x, y, x + rad, y);
  shape.closePath();
  return shape;
}

/**
 * Procedural heavy/black geometric glyph library (`0-9`, `.`, `+`, `-`)
 * built in normalized [0..advanceWidth] x [0..1] space with bold rounded strokes
 * suitable for thick frosted glass extrusion with zero external font dependencies.
 */
interface GlyphSpec {
  shapes: THREE.Shape[];
  advance: number;
}

function buildBoldGlyph(char: string): GlyphSpec {
  switch (char) {
    case '0': {
      const outer = createRoundedRectShape(0.02, 0.0, 0.66, 1.0, 0.31);
      const hole = createRoundedRectPath(0.24, 0.22, 0.22, 0.56, 0.11, true);
      outer.holes.push(hole);
      return { shapes: [outer], advance: 0.72 };
    }

    case '1': {
      const s = new THREE.Shape();
      s.moveTo(0.2, 0.0);
      s.lineTo(0.46, 0.0);
      s.lineTo(0.46, 0.96);
      s.quadraticCurveTo(0.46, 1.0, 0.42, 1.0);
      s.lineTo(0.22, 1.0);
      s.lineTo(0.04, 0.84);
      s.lineTo(0.04, 0.66);
      s.lineTo(0.2, 0.76);
      s.closePath();
      return { shapes: [s], advance: 0.56 };
    }

    case '2': {
      const s = new THREE.Shape();
      s.moveTo(0.03, 0.0);
      s.lineTo(0.67, 0.0);
      s.lineTo(0.67, 0.21);
      s.lineTo(0.32, 0.21);
      s.lineTo(0.57, 0.48);
      s.quadraticCurveTo(0.68, 0.6, 0.68, 0.74);
      s.quadraticCurveTo(0.68, 1.0, 0.36, 1.0);
      s.quadraticCurveTo(0.05, 1.0, 0.03, 0.72);
      s.lineTo(0.25, 0.72);
      s.quadraticCurveTo(0.26, 0.81, 0.36, 0.81);
      s.quadraticCurveTo(0.45, 0.81, 0.45, 0.71);
      s.quadraticCurveTo(0.45, 0.63, 0.38, 0.56);
      s.lineTo(0.03, 0.2);
      s.closePath();
      return { shapes: [s], advance: 0.72 };
    }

    case '3': {
      const s = new THREE.Shape();
      s.moveTo(0.04, 0.28);
      s.quadraticCurveTo(0.05, 0.0, 0.36, 0.0);
      s.quadraticCurveTo(0.68, 0.0, 0.68, 0.29);
      s.quadraticCurveTo(0.68, 0.45, 0.55, 0.51);
      s.quadraticCurveTo(0.66, 0.58, 0.66, 0.73);
      s.quadraticCurveTo(0.66, 1.0, 0.36, 1.0);
      s.quadraticCurveTo(0.06, 1.0, 0.05, 0.73);
      s.lineTo(0.26, 0.73);
      s.quadraticCurveTo(0.27, 0.81, 0.36, 0.81);
      s.quadraticCurveTo(0.44, 0.81, 0.44, 0.71);
      s.quadraticCurveTo(0.44, 0.6, 0.33, 0.6);
      s.lineTo(0.24, 0.6);
      s.lineTo(0.24, 0.42);
      s.lineTo(0.34, 0.42);
      s.quadraticCurveTo(0.45, 0.42, 0.45, 0.29);
      s.quadraticCurveTo(0.45, 0.19, 0.36, 0.19);
      s.quadraticCurveTo(0.26, 0.19, 0.25, 0.28);
      s.closePath();
      return { shapes: [s], advance: 0.72 };
    }

    case '4': {
      const outer = new THREE.Shape();
      outer.moveTo(0.4, 0.0);
      outer.lineTo(0.61, 0.0);
      outer.lineTo(0.61, 0.2);
      outer.lineTo(0.7, 0.2);
      outer.lineTo(0.7, 0.39);
      outer.lineTo(0.61, 0.39);
      outer.lineTo(0.61, 1.0);
      outer.lineTo(0.36, 1.0);
      outer.lineTo(0.02, 0.39);
      outer.lineTo(0.02, 0.2);
      outer.lineTo(0.4, 0.2);
      outer.closePath();

      const hole = new THREE.Path();
      hole.moveTo(0.4, 0.39);
      hole.lineTo(0.23, 0.39);
      hole.lineTo(0.4, 0.7);
      hole.closePath();
      outer.holes.push(hole);
      return { shapes: [outer], advance: 0.74 };
    }

    case '5': {
      const s = new THREE.Shape();
      s.moveTo(0.04, 0.28);
      s.quadraticCurveTo(0.05, 0.0, 0.36, 0.0);
      s.quadraticCurveTo(0.68, 0.0, 0.68, 0.33);
      s.quadraticCurveTo(0.68, 0.65, 0.39, 0.65);
      s.quadraticCurveTo(0.31, 0.65, 0.26, 0.61);
      s.lineTo(0.28, 0.8);
      s.lineTo(0.63, 0.8);
      s.lineTo(0.63, 1.0);
      s.lineTo(0.09, 1.0);
      s.lineTo(0.05, 0.46);
      s.lineTo(0.25, 0.44);
      s.quadraticCurveTo(0.29, 0.48, 0.36, 0.48);
      s.quadraticCurveTo(0.45, 0.48, 0.45, 0.33);
      s.quadraticCurveTo(0.45, 0.19, 0.36, 0.19);
      s.quadraticCurveTo(0.26, 0.19, 0.25, 0.28);
      s.closePath();
      return { shapes: [s], advance: 0.72 };
    }

    case '6': {
      const outer = new THREE.Shape();
      outer.moveTo(0.36, 0.0);
      outer.quadraticCurveTo(0.68, 0.0, 0.68, 0.32);
      outer.quadraticCurveTo(0.68, 0.64, 0.39, 0.64);
      outer.quadraticCurveTo(0.3, 0.64, 0.25, 0.59);
      outer.quadraticCurveTo(0.26, 0.81, 0.38, 0.81);
      outer.quadraticCurveTo(0.45, 0.81, 0.47, 0.74);
      outer.lineTo(0.67, 0.74);
      outer.quadraticCurveTo(0.64, 1.0, 0.37, 1.0);
      outer.quadraticCurveTo(0.03, 1.0, 0.03, 0.48);
      outer.quadraticCurveTo(0.03, 0.0, 0.36, 0.0);
      outer.closePath();

      const hole = createRoundedRectPath(0.25, 0.19, 0.21, 0.26, 0.1, true);
      outer.holes.push(hole);
      return { shapes: [outer], advance: 0.72 };
    }

    case '7': {
      const s = new THREE.Shape();
      s.moveTo(0.16, 0.0);
      s.lineTo(0.4, 0.0);
      s.lineTo(0.67, 0.82);
      s.lineTo(0.67, 1.0);
      s.lineTo(0.03, 1.0);
      s.lineTo(0.03, 0.79);
      s.lineTo(0.43, 0.79);
      s.closePath();
      return { shapes: [s], advance: 0.71 };
    }

    case '8': {
      const outer = createRoundedRectShape(0.03, 0.0, 0.65, 1.0, 0.3);
      const bottomHole = createRoundedRectPath(0.24, 0.17, 0.23, 0.24, 0.1, true);
      const topHole = createRoundedRectPath(0.25, 0.59, 0.21, 0.23, 0.095, true);
      outer.holes.push(bottomHole, topHole);
      return { shapes: [outer], advance: 0.72 };
    }

    case '9': {
      const outer = new THREE.Shape();
      outer.moveTo(0.35, 1.0);
      outer.quadraticCurveTo(0.03, 1.0, 0.03, 0.68);
      outer.quadraticCurveTo(0.03, 0.36, 0.32, 0.36);
      outer.quadraticCurveTo(0.41, 0.36, 0.46, 0.41);
      outer.quadraticCurveTo(0.45, 0.19, 0.33, 0.19);
      outer.quadraticCurveTo(0.26, 0.19, 0.24, 0.26);
      outer.lineTo(0.04, 0.26);
      outer.quadraticCurveTo(0.07, 0.0, 0.34, 0.0);
      outer.quadraticCurveTo(0.68, 0.0, 0.68, 0.52);
      outer.quadraticCurveTo(0.68, 1.0, 0.35, 1.0);
      outer.closePath();

      const hole = createRoundedRectPath(0.25, 0.55, 0.21, 0.26, 0.1, true);
      outer.holes.push(hole);
      return { shapes: [outer], advance: 0.72 };
    }

    case '.': {
      const dot = createRoundedRectShape(0.04, 0.0, 0.22, 0.22, 0.11);
      return { shapes: [dot], advance: 0.3 };
    }

    case '-': {
      const bar = createRoundedRectShape(0.04, 0.4, 0.44, 0.2, 0.09);
      return { shapes: [bar], advance: 0.52 };
    }

    case '+': {
      const s = new THREE.Shape();
      s.moveTo(0.2, 0.24);
      s.lineTo(0.38, 0.24);
      s.lineTo(0.38, 0.42);
      s.lineTo(0.56, 0.42);
      s.lineTo(0.56, 0.6);
      s.lineTo(0.38, 0.6);
      s.lineTo(0.38, 0.78);
      s.lineTo(0.2, 0.78);
      s.lineTo(0.2, 0.6);
      s.lineTo(0.02, 0.6);
      s.lineTo(0.02, 0.42);
      s.lineTo(0.2, 0.42);
      s.closePath();
      return { shapes: [s], advance: 0.6 };
    }

    default: {
      // Fallback soft capsule bar for unsupported characters
      const bar = createRoundedRectShape(0.08, 0.1, 0.36, 0.8, 0.18);
      return { shapes: [bar], advance: 0.52 };
    }
  }
}

/**
 * Sculpted zero-gravity teardrop serum micro-droplet geometry (LatheGeometry).
 */
function createSerumDropletGeometry(radius = 0.068, height = 0.16): THREE.BufferGeometry {
  const points: THREE.Vector2[] = [];
  const segments = 24;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments; // 0 = bottom round belly, 1 = soft tapered top tip
    const y = (t - 0.42) * height;
    // Smooth organic teardrop profile with soft rounded apex (no sharp spike)
    const bulb = Math.sin(Math.pow(t, 0.72) * Math.PI);
    const taper = 1.0 - 0.42 * Math.pow(t, 1.6);
    const r = Math.max(0.0008, radius * bulb * taper);
    points.push(new THREE.Vector2(r, y));
  }
  const geo = new THREE.LatheGeometry(points, 32);
  geo.computeVertexNormals();
  return ensureUv2(geo);
}

/**
 * Custom GLSL volumetric amber neon core shader.
 * Produces a luminous inner heat gradient that scatters through the frosted opal shell.
 */
const AMBER_CORE_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormalView;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = position;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormalView = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const AMBER_CORE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uAmberColor;
  uniform vec3 uDeepAmberColor;
  uniform float uIntensity;
  uniform float uScatter;

  varying vec3 vNormalView;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  void main() {
    float ndotv = clamp(abs(dot(normalize(vNormalView), normalize(vViewDir))), 0.0, 1.0);
    float coreHotspot = pow(ndotv, 1.25);
    float rimGlow = pow(1.0 - ndotv, 2.2);

    // Subtle vertical luminance gradient for volumetric depth
    float verticalGrad = smoothstep(-1.1, 1.1, vLocalPos.y) * 0.2 + 0.9;

    vec3 baseCol = mix(uDeepAmberColor, uAmberColor, coreHotspot);
    vec3 whiteHotCenter = mix(baseCol, vec3(1.0, 0.9, 0.72), coreHotspot * 0.42 * uScatter);
    vec3 finalCol = (whiteHotCenter + uAmberColor * rimGlow * 0.55) * uIntensity * verticalGrad;

    float alpha = clamp(0.72 + coreHotspot * 0.28, 0.0, 1.0);
    gl_FragColor = vec4(finalCol, alpha);
  }
`;

/**
 * Custom GLSL soft multi-layered contact shadow & warm amber caustic bounce plane.
 */
const CONTACT_SHADOW_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CONTACT_SHADOW_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uShadowColor;
  uniform vec3 uAmberColor;
  uniform float uBounceStrength;

  varying vec2 vUv;

  void main() {
    vec2 centered = (vUv - 0.5) * 2.0;
    float dist = length(centered * vec2(1.0, 1.25));

    // Dual-layer soft AO falloff (no hard edge)
    float innerAo = exp(-dist * dist * 5.5) * 0.42;
    float outerPenumbra = exp(-dist * dist * 1.9) * 0.22;
    float aoAlpha = clamp(innerAo + outerPenumbra, 0.0, 0.65);

    // Warm amber subsurface bounce ring bleeding onto dock surface
    float causticRing = exp(-pow(dist - 0.34, 2.0) * 9.0) * 0.28 * uBounceStrength;

    vec3 color = mix(uShadowColor, uAmberColor, clamp(causticRing * 2.1, 0.0, 0.7));
    float alpha = clamp(aoAlpha + causticRing * 0.5, 0.0, 0.75) * smoothstep(1.0, 0.65, dist);

    gl_FragColor = vec4(color, alpha);
  }
`;

export const FrostedMetricCapsule: React.FC<FrostedMetricCapsuleProps> = ({
  progress = 0,
  value = '30',
  showPercent = true,
  showCapsuleShell = true,
  enableBounceLight = true,
  enableContactShadow = true,
  pbr,
  glassTint,
  neonAmber,
  radiusToken,
  themeElement,
  ...groupProps
}) => {
  const rootGroupRef = useRef<THREE.Group>(null);
  const rigGroupRef = useRef<THREE.Group>(null);
  const coreGroupRef = useRef<THREE.Group>(null);
  const upperDropletRef = useRef<THREE.Group>(null);
  const lowerDropletRef = useRef<THREE.Group>(null);
  const bounceLightRef = useRef<THREE.PointLight>(null);

  // Resolve CSS custom properties (`var(--cap-...)`) once and react to override prop changes
  const tokens = useMemo(
    () =>
      resolveCapTokens(themeElement, {
        glassTint,
        neonAmber,
        radiusToken,
      }),
    [themeElement, glassTint, neonAmber, radiusToken]
  );

  // Shared Frosted Milky Opal Glass PBR Materials (outer capsule shell + extruded digits)
  const shellMaterial = useMemo(() => {
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(tokens.glassTint),
      transmission: tokens.transmission,
      thickness: 0.72,
      ior: 1.47,
      roughness: tokens.roughness,
      metalness: 0.02,
      clearcoat: 0.35,
      clearcoatRoughness: 0.22,
      sheen: 0.65,
      sheenRoughness: 0.38,
      sheenColor: new THREE.Color('#FFFFFF'),
      attenuationColor: new THREE.Color(tokens.neonAmber),
      attenuationDistance: 0.75,
      emissive: new THREE.Color(tokens.neonAmber),
      emissiveIntensity: 0.08,
      iridescence: 0.16,
      iridescenceIOR: 1.33,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    });
  }, [tokens.glassTint, tokens.transmission, tokens.roughness, tokens.neonAmber]);

  const digitGlassMaterial = useMemo(() => {
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(tokens.glassTint),
      transmission: Math.min(0.85, tokens.transmission + 0.03),
      thickness: 0.55,
      ior: 1.49,
      roughness: tokens.roughness,
      metalness: 0.04,
      clearcoat: 0.48,
      clearcoatRoughness: 0.18,
      sheen: 0.75,
      sheenRoughness: 0.32,
      sheenColor: new THREE.Color('#FFFFFF'),
      attenuationColor: new THREE.Color(tokens.neonAmber),
      attenuationDistance: 0.52,
      emissive: new THREE.Color(tokens.neonAmber),
      emissiveIntensity: 0.14,
      transparent: true,
      opacity: 0.96,
    });
  }, [tokens.glassTint, tokens.transmission, tokens.roughness, tokens.neonAmber]);

  useEffect(() => {
    return () => {
      shellMaterial.dispose();
      digitGlassMaterial.dispose();
    };
  }, [shellMaterial, digitGlassMaterial]);

  // Procedural frosted micro-grain roughness fallback texture
  const proceduralRoughnessMap = useMemo(
    () => createProceduralFrostedRoughnessTexture(),
    []
  );

  useEffect(() => {
    return () => {
      proceduralRoughnessMap?.dispose();
    };
  }, [proceduralRoughnessMap]);

  // Build normalized 3D extruded glyph geometries & inner core geometries
  const glyphBundle = useMemo(() => {
    const rawStr = String(value ?? '30')
      .replace(/%/g, '')
      .trim() || '30';
    const chars = Array.from(rawStr);

    const parsed = chars.map((ch) => buildBoldGlyph(ch));
    const tracking = 0.075;
    const totalAdvance =
      parsed.reduce((acc, item) => acc + item.advance, 0) +
      Math.max(0, parsed.length - 1) * tracking;

    // Fit cleanly inside the 1.2 x 2.4 x 0.8 capsule envelope with visual dominance (~78%)
    const maxGlyphWidth = showPercent ? 0.78 : 0.94;
    const maxGlyphHeight = 1.05;
    const unitScale = Math.min(maxGlyphWidth / Math.max(totalAdvance, 0.5), maxGlyphHeight);
    const bevel = Math.min(tokens.radius, 0.075);
    const outerDepth = 0.28;
    const coreDepth = 0.14;

    const entries: Array<{
      key: string;
      outerGeo: THREE.BufferGeometry;
      coreGeo: THREE.BufferGeometry;
      xOffset: number;
    }> = [];

    let cursorX = -(totalAdvance * unitScale) * 0.5 - (showPercent ? 0.08 : 0);

    parsed.forEach((glyph, idx) => {
      const outerGeo = new THREE.ExtrudeGeometry(glyph.shapes, {
        depth: outerDepth,
        bevelEnabled: true,
        bevelThickness: bevel * 0.85,
        bevelSize: bevel * 0.65,
        bevelOffset: 0,
        bevelSegments: 8,
        curveSegments: 20,
      });
      outerGeo.scale(unitScale, unitScale, 1);
      outerGeo.translate(0, -0.5 * unitScale, -outerDepth * 0.5);
      outerGeo.computeVertexNormals();
      ensureUv2(outerGeo);

      const coreGeo = new THREE.ExtrudeGeometry(glyph.shapes, {
        depth: coreDepth,
        bevelEnabled: true,
        bevelThickness: bevel * 0.35,
        bevelSize: bevel * 0.22,
        bevelOffset: -0.025,
        bevelSegments: 5,
        curveSegments: 16,
      });
      coreGeo.scale(unitScale * 0.92, unitScale * 0.92, 1);
      coreGeo.translate(
        glyph.advance * unitScale * 0.04,
        -0.46 * unitScale,
        -coreDepth * 0.5
      );
      coreGeo.computeVertexNormals();
      ensureUv2(coreGeo);

      entries.push({
        key: `${idx}-${chars[idx]}`,
        outerGeo,
        coreGeo,
        xOffset: cursorX,
      });

      cursorX += (glyph.advance + tracking) * unitScale;
    });

    const percentAnchorX = cursorX + 0.06;
    const percentAnchorY = 0.28 * unitScale;

    return {
      entries,
      unitScale,
      percentAnchor: [percentAnchorX, percentAnchorY, 0.08] as const,
    };
  }, [value, showPercent, tokens.radius]);

  useEffect(() => {
    return () => {
      glyphBundle.entries.forEach((e) => {
        e.outerGeo.dispose();
        e.coreGeo.dispose();
      });
    };
  }, [glyphBundle]);

  // Outer frosted opal capsule shell (1.2 x 2.4 x 0.8 bounding envelope) & internal core chamber
  const shellGeometries = useMemo(() => {
    // Capsule radius = 0.58, cylinder length = 1.24 -> total height = 1.24 + 2*0.58 = 2.40
    // Width = 1.16, Z scaled by 0.68 -> depth = 0.79 (fits strictly inside 1.2 x 2.4 x 0.8)
    const outerCapsule = new THREE.CapsuleGeometry(0.58, 1.24, 24, 48);
    outerCapsule.scale(1.0, 1.0, 0.68);
    ensureUv2(outerCapsule);

    const innerAmberChamber = new THREE.CapsuleGeometry(0.32, 0.96, 18, 36);
    innerAmberChamber.scale(1.0, 1.0, 0.56);
    ensureUv2(innerAmberChamber);

    // Superscript `%` diagonal glass bar + sculpted serum micro-droplet
    const slashBar = new THREE.CapsuleGeometry(0.024, 0.28, 12, 20);
    ensureUv2(slashBar);

    const dropletGeo = createSerumDropletGeometry(0.058, 0.145);
    const dropletCoreGeo = createSerumDropletGeometry(0.032, 0.085);

    const contactPlane = new THREE.PlaneGeometry(1.75, 1.25);

    return {
      outerCapsule,
      innerAmberChamber,
      slashBar,
      dropletGeo,
      dropletCoreGeo,
      contactPlane,
    };
  }, []);

  useEffect(() => {
    return () => {
      shellGeometries.outerCapsule.dispose();
      shellGeometries.innerAmberChamber.dispose();
      shellGeometries.slashBar.dispose();
      shellGeometries.dropletGeo.dispose();
      shellGeometries.dropletCoreGeo.dispose();
      shellGeometries.contactPlane.dispose();
    };
  }, [shellGeometries]);

  // Volumetric Amber Neon Core ShaderMaterial (shared by capsule chamber & digit cores)
  const amberCoreMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: AMBER_CORE_VERTEX_SHADER,
      fragmentShader: AMBER_CORE_FRAGMENT_SHADER,
      uniforms: {
        uAmberColor: { value: new THREE.Color(tokens.neonAmber) },
        uDeepAmberColor: { value: new THREE.Color(tokens.amberDeep) },
        uIntensity: { value: 0.45 },
        uScatter: { value: 0.25 },
      },
      transparent: true,
      depthWrite: true,
      toneMapped: false,
    });
  }, [tokens.neonAmber, tokens.amberDeep]);

  // Contact AO + Warm Amber Bounce ShaderMaterial
  const contactShadowMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: CONTACT_SHADOW_VERTEX_SHADER,
      fragmentShader: CONTACT_SHADOW_FRAGMENT_SHADER,
      uniforms: {
        uShadowColor: { value: new THREE.Color(tokens.shadowColor) },
        uAmberColor: { value: new THREE.Color(tokens.neonAmber) },
        uBounceStrength: { value: 0.25 },
      },
      transparent: true,
      depthWrite: false,
    });
  }, [tokens.shadowColor, tokens.neonAmber]);

  useEffect(() => {
    return () => {
      amberCoreMaterial.dispose();
      contactShadowMaterial.dispose();
    };
  }, [amberCoreMaterial, contactShadowMaterial]);

  // Load optional PBR 6-File Slot textures (Law 5) with clean async disposal
  const pbrAlbedo = pbr?.albedo;
  const pbrNormal = pbr?.normal;
  const pbrRoughness = pbr?.roughness;
  const pbrMetallic = pbr?.metallic;
  const pbrEmissive = pbr?.emissive;
  const pbrAo = pbr?.ao;

  useEffect(() => {
    const materials: THREE.MeshPhysicalMaterial[] = [
      shellMaterial,
      digitGlassMaterial,
    ];

    let cancelled = false;
    const loader = new THREE.TextureLoader();
    const loadedTextures: THREE.Texture[] = [];

    const slotSpecs: Array<{
      url?: string;
      prop:
        | 'map'
        | 'normalMap'
        | 'roughnessMap'
        | 'metalnessMap'
        | 'emissiveMap'
        | 'aoMap';
      isColor: boolean;
      fallback?: THREE.Texture | null;
    }> = [
      { url: pbrAlbedo, prop: 'map', isColor: true },
      { url: pbrNormal, prop: 'normalMap', isColor: false },
      {
        url: pbrRoughness,
        prop: 'roughnessMap',
        isColor: false,
        fallback: proceduralRoughnessMap,
      },
      { url: pbrMetallic, prop: 'metalnessMap', isColor: false },
      { url: pbrEmissive, prop: 'emissiveMap', isColor: true },
      { url: pbrAo, prop: 'aoMap', isColor: false },
    ];

    slotSpecs.forEach(({ url, prop, isColor, fallback }) => {
      if (!url) {
        materials.forEach((mat) => {
          mat[prop] = fallback ?? null;
          mat.needsUpdate = true;
        });
        return;
      }

      loader.load(
        url,
        (tex) => {
          if (cancelled) {
            tex.dispose();
            return;
          }
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          tex.needsUpdate = true;
          loadedTextures.push(tex);
          materials.forEach((mat) => {
            mat[prop] = tex;
            mat.needsUpdate = true;
          });
        },
        undefined,
        () => {
          if (!cancelled && fallback) {
            materials.forEach((mat) => {
              mat[prop] = fallback;
              mat.needsUpdate = true;
            });
          }
        }
      );
    });

    return () => {
      cancelled = true;
      loadedTextures.forEach((t) => t.dispose());
    };
  }, [
    pbrAlbedo,
    pbrNormal,
    pbrRoughness,
    pbrMetallic,
    pbrEmissive,
    pbrAo,
    proceduralRoughnessMap,
    shellMaterial,
    digitGlassMaterial,
  ]);

  // Apply deterministic animation state from progress in [0.0, 1.0]
  const applyProgressState = (rawP: number) => {
    const p = clamp01(rawP);

    // Phase 1 (0.0 -> 0.5): Amber neon core ignition & frosted opal subsurface scattering
    const phase1 = smoothstep(0.0, 0.5, p);
    const coreIntensity = THREE.MathUtils.lerp(0.45, 2.55, phase1);
    const scatterAmount = THREE.MathUtils.lerp(0.2, 1.0, phase1);

    amberCoreMaterial.uniforms.uIntensity.value = coreIntensity;
    amberCoreMaterial.uniforms.uScatter.value = scatterAmount;
    contactShadowMaterial.uniforms.uBounceStrength.value = scatterAmount;

    if (coreGroupRef.current) {
      const coreBreath = THREE.MathUtils.lerp(0.92, 1.02, phase1);
      coreGroupRef.current.scale.setScalar(coreBreath);
    }

    shellMaterial.emissiveIntensity = THREE.MathUtils.lerp(0.04, 0.34, phase1);
    shellMaterial.attenuationDistance = THREE.MathUtils.lerp(0.95, 0.42, phase1);

    digitGlassMaterial.emissiveIntensity = THREE.MathUtils.lerp(0.08, 0.48, phase1);
    digitGlassMaterial.attenuationDistance = THREE.MathUtils.lerp(0.8, 0.34, phase1);

    if (bounceLightRef.current) {
      bounceLightRef.current.intensity = THREE.MathUtils.lerp(0.35, 3.2, phase1);
    }

    // Phase 2 (0.5 -> 1.0): 8-degree specular rim tilt + elastic `%` serum droplet drift
    const phase2 = clamp01((p - 0.5) / 0.5);
    const tiltEase = easeInOutCubic(phase2);

    if (rigGroupRef.current) {
      rigGroupRef.current.rotation.y = THREE.MathUtils.degToRad(8) * tiltEase;
      rigGroupRef.current.rotation.x = THREE.MathUtils.degToRad(-2.2) * tiltEase;
    }

    if (upperDropletRef.current) {
      const driftY = elasticDrift(phase2, 0.0) * 0.085;
      const driftX = elasticDrift(phase2, Math.PI * 0.5) * 0.028;
      const squash = 1.0 + elasticDrift(phase2, Math.PI * 0.25) * 0.06;
      upperDropletRef.current.position.set(-0.075 + driftX, 0.095 + driftY, 0.025);
      upperDropletRef.current.rotation.z = driftX * 3.5;
      upperDropletRef.current.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
    }

    if (lowerDropletRef.current) {
      const driftY = elasticDrift(phase2, Math.PI) * 0.075;
      const driftX = elasticDrift(phase2, Math.PI * 1.5) * 0.024;
      const squash = 1.0 + elasticDrift(phase2, Math.PI * 1.25) * 0.055;
      lowerDropletRef.current.position.set(0.085 + driftX, -0.09 + driftY, 0.02);
      lowerDropletRef.current.rotation.z = -driftX * 3.2;
      lowerDropletRef.current.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
    }
  };

  // Sync synchronously on prop updates (for deterministic Remotion/static frames)
  useEffect(() => {
    applyProgressState(resolveProgressValue(progress));
  });

  // Track MotionValue<number> smoothly inside R3F render loop with zero React re-renders
  useFrame(() => {
    applyProgressState(resolveProgressValue(progress));
  });

  return (
    <group
      ref={rootGroupRef}
      name="FrostedMetricCapsule"
      userData={{ meta: FROSTED_METRIC_CAPSULE_META }}
      {...groupProps}
    >
      {/* Articulated hero rig pivoted at [0, 0, 0] */}
      <group ref={rigGroupRef} name="capsule_rig">
        {/* 1. Outer Frosted Milky Opal Glass Capsule Shell (1.2 x 2.4 x 0.8 volume) */}
        {showCapsuleShell && (
          <mesh
            name="frosted_opal_capsule_shell"
            geometry={shellGeometries.outerCapsule}
            material={shellMaterial}
            castShadow
            receiveShadow
          />
        )}

        {/* 2. Internal Amber Neon Core Chamber (Volumetric Subsurface Driver) */}
        <group ref={coreGroupRef} name="amber_neon_core_group">
          {showCapsuleShell && (
            <mesh
              name="amber_neon_chamber_core"
              geometry={shellGeometries.innerAmberChamber}
              material={amberCoreMaterial}
              position={[0, 0, -0.08]}
            />
          )}

          {/* 3. Bold Extruded 3D Metric Numerals (Dual-Layer: Inner Amber Core + Outer Frosted Opal Shell) */}
          <group name="metric_numerals_group" position={[0, 0, 0.14]}>
            {glyphBundle.entries.map((entry) => (
              <group key={entry.key} position={[entry.xOffset, 0, 0]}>
                <mesh
                  name={`digit_amber_core_${entry.key}`}
                  geometry={entry.coreGeo}
                  material={amberCoreMaterial}
                />
                <mesh
                  name={`digit_frosted_shell_${entry.key}`}
                  geometry={entry.outerGeo}
                  material={digitGlassMaterial}
                  castShadow
                  receiveShadow
                />
              </group>
            ))}
          </group>
        </group>

        {/* 4. Superscript `%` Symbol with Two Floating Zero-Gravity Glass Serum Micro-Droplets */}
        {showPercent && (
          <group
            name="percent_serum_assembly"
            position={[
              glyphBundle.percentAnchor[0],
              glyphBundle.percentAnchor[1],
              glyphBundle.percentAnchor[2] + 0.12,
            ]}
          >
            {/* Diagonal Frosted Glass Slash */}
            <mesh
              name="percent_slash_bar"
              geometry={shellGeometries.slashBar}
              rotation={[0, 0, -0.56]}
              castShadow
            >
              <meshPhysicalMaterial
                color={tokens.glassTint}
                transmission={tokens.transmission}
                thickness={0.25}
                ior={1.48}
                roughness={Math.max(0.18, tokens.roughness - 0.05)}
                clearcoat={0.55}
                clearcoatRoughness={0.15}
                attenuationColor={tokens.neonAmber}
                attenuationDistance={0.4}
                emissive={tokens.neonAmber}
                emissiveIntensity={0.22}
              />
            </mesh>

            {/* Upper Serum Micro-Droplet */}
            <group ref={upperDropletRef} name="percent_serum_droplet_upper" position={[-0.075, 0.095, 0.025]}>
              <mesh geometry={shellGeometries.dropletCoreGeo} material={amberCoreMaterial} />
              <mesh geometry={shellGeometries.dropletGeo} castShadow>
                <meshPhysicalMaterial
                  color={tokens.glassTint}
                  transmission={0.84}
                  thickness={0.28}
                  ior={1.5}
                  roughness={0.22}
                  clearcoat={0.75}
                  clearcoatRoughness={0.1}
                  attenuationColor={tokens.neonAmber}
                  attenuationDistance={0.32}
                  emissive={tokens.neonAmber}
                  emissiveIntensity={0.18}
                />
              </mesh>
            </group>

            {/* Lower Serum Micro-Droplet */}
            <group ref={lowerDropletRef} name="percent_serum_droplet_lower" position={[0.085, -0.09, 0.02]}>
              <mesh geometry={shellGeometries.dropletCoreGeo} material={amberCoreMaterial} />
              <mesh geometry={shellGeometries.dropletGeo} castShadow>
                <meshPhysicalMaterial
                  color={tokens.glassTint}
                  transmission={0.84}
                  thickness={0.28}
                  ior={1.5}
                  roughness={0.22}
                  clearcoat={0.75}
                  clearcoatRoughness={0.1}
                  attenuationColor={tokens.neonAmber}
                  attenuationDistance={0.32}
                  emissive={tokens.neonAmber}
                  emissiveIntensity={0.18}
                />
              </mesh>
            </group>
          </group>
        )}
      </group>

      {/* 5. Standard Spatial Sockets (Law 6 — matches FrostedMetricCapsule.meta.json) */}
      <group
        name="socket_metricBaseAnchor"
        position={[
          FROSTED_METRIC_CAPSULE_META.sockets.metricBaseAnchor[0],
          FROSTED_METRIC_CAPSULE_META.sockets.metricBaseAnchor[1],
          FROSTED_METRIC_CAPSULE_META.sockets.metricBaseAnchor[2],
        ]}
      >
        {enableContactShadow && (
          <mesh
            name="contact_ao_shadow_plane"
            geometry={shellGeometries.contactPlane}
            material={contactShadowMaterial}
            rotation={[-Math.PI * 0.5, 0, 0]}
            position={[0, -0.02, 0]}
          />
        )}
      </group>

      <group
        name="socket_ambientBounceLightTarget"
        position={[
          FROSTED_METRIC_CAPSULE_META.sockets.ambientBounceLightTarget[0],
          FROSTED_METRIC_CAPSULE_META.sockets.ambientBounceLightTarget[1],
          FROSTED_METRIC_CAPSULE_META.sockets.ambientBounceLightTarget[2],
        ]}
      >
        {enableBounceLight && (
          <pointLight
            ref={bounceLightRef}
            name="warm_amber_specular_bounce_light"
            color={tokens.neonAmber}
            intensity={0.35}
            distance={4.5}
            decay={2}
          />
        )}
      </group>

      <group
        name="socket_subscriptLabelSlot"
        position={[
          FROSTED_METRIC_CAPSULE_META.sockets.subscriptLabelSlot[0],
          FROSTED_METRIC_CAPSULE_META.sockets.subscriptLabelSlot[1],
          FROSTED_METRIC_CAPSULE_META.sockets.subscriptLabelSlot[2],
        ]}
      />
    </group>
  );
};

export default FrostedMetricCapsule;
