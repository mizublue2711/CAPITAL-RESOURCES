/**
 * ProceduralShaders.ts
 * Pure Mathematical GLSL Shader Chunks & ShaderMaterial Definitions
 * 
 * SSOT 3D Procedural Shaders:
 *  1. ChromaticAberrationShader: Deterministic RGB-split channel shift
 *  2. ScanlineCRTShader: CRT scanline raster, barrel distortion & vignette
 *  3. ProceduralPlasmaShader: Harmonic sine/perlin multi-frequency fluid plasma
 * 
 * References: https://github.com/kiselas/every-frame-is-code/tree/main
 * Capabilities: 100% GPU procedural math, zero asset coupling, zero GSAP.
 */

import * as THREE from 'three';

export interface ShaderDefinition {
  uniforms: { [uniform: string]: THREE.IUniform };
  vertexShader: string;
  fragmentShader: string;
}

/**
 * 1. ChromaticAberrationShader
 * Separates RGB channels with a deterministic progress curve:
 * offset = sin(progress * PI) * maxOffset
 */
export const ChromaticAberrationShader: ShaderDefinition = {
  uniforms: {
    tDiffuse: { value: null },
    uProgress: { value: 0.0 },
    uMaxOffset: { value: 0.035 },
    uDirection: { value: new THREE.Vector2(1.0, 0.5) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uProgress;
    uniform float uMaxOffset;
    uniform vec2 uDirection;
    varying vec2 vUv;

    #define PI 3.14159265359

    void main() {
      float shift = sin(clamp(uProgress, 0.0, 1.0) * PI) * uMaxOffset;
      vec2 dir = normalize(uDirection);
      vec2 rOffset = dir * shift;
      vec2 bOffset = -dir * shift;

      float r = texture2D(tDiffuse, vUv + rOffset).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv + bOffset).b;
      float a = texture2D(tDiffuse, vUv).a;

      gl_FragColor = vec4(r, g, b, a);
    }
  `,
};

/**
 * 2. ScanlineCRTShader
 * Simulates vintage CRT cathode raster scanlines, barrel curvature, and corner vignette
 */
export const ScanlineCRTShader: ShaderDefinition = {
  uniforms: {
    tDiffuse: { value: null },
    uProgress: { value: 0.0 },
    uTime: { value: 0.0 },
    uScanlineDensity: { value: 600.0 },
    uScanlineIntensity: { value: 0.25 },
    uCurvature: { value: 0.08 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uProgress;
    uniform float uTime;
    uniform float uScanlineDensity;
    uniform float uScanlineIntensity;
    uniform float uCurvature;
    varying vec2 vUv;

    #define PI 3.14159265359

    vec2 curveUv(vec2 uv, float bend) {
      vec2 centered = uv * 2.0 - 1.0;
      vec2 offset = centered.yx / vec2(bend, bend);
      centered += centered * (offset * offset);
      return centered * 0.5 + 0.5;
    }

    void main() {
      vec2 uv = curveUv(vUv, 6.0 / max(uCurvature, 0.001));

      if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
        gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
      }

      vec4 color = texture2D(tDiffuse, uv);
      float scanline = sin((uv.y + uTime * 0.05 + uProgress * 0.2) * uScanlineDensity * PI * 2.0);
      float raster = 1.0 - (uScanlineIntensity * 0.5 * (scanline + 1.0));
      color.rgb *= raster;

      float vignette = uv.x * uv.y * (1.0 - uv.x) * (1.0 - uv.y);
      vignette = clamp(pow(16.0 * vignette, 0.25), 0.0, 1.0);
      color.rgb *= vignette;

      gl_FragColor = color;
    }
  `,
};



/**
 * 3. ProceduralPlasmaShader
 * Multi-frequency harmonic mathematical plasma. Zero textures required.
 * Generates organic flowing colors with palette controls.
 */
export const ProceduralPlasmaShader: ShaderDefinition = {
  uniforms: {
    uProgress: { value: 0.0 },
    uTime: { value: 0.0 },
    uScale: { value: 4.0 },
    uColorA: { value: new THREE.Color('#00F0FF') },
    uColorB: { value: new THREE.Color('#FFB700') },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uProgress;
    uniform float uTime;
    uniform float uScale;
    uniform vec3 uColorA;
    uniform vec3 uColorB;
    varying vec2 vUv;

    #define PI 3.14159265359

    void main() {
      vec2 uv = vUv * uScale;
      float t = (uTime + uProgress * 2.0) * 0.8;

      float v1 = sin(uv.x + t);
      float v2 = sin(uv.y + t * 0.7);
      float v3 = sin(uv.x + uv.y + t * 1.1);
      float cx = uv.x + 0.5 * sin(t * 0.33);
      float cy = uv.y + 0.5 * cos(t * 0.5);
      float v4 = sin(sqrt(cx * cx + cy * cy + 1.0) + t);

      float val = (v1 + v2 + v3 + v4) * 0.25;
      float wave = val * 0.5 + 0.5;

      vec3 finalColor = mix(uColorA, uColorB, wave);
      float dist = length(vUv - 0.5);
      float glow = smoothstep(0.65, 0.1, dist);
      finalColor += vec3(glow * 0.15);

      gl_FragColor = vec4(finalColor, 1.0);
    }
  `,
};

/**
 * Factory helper to construct Three.js ShaderMaterial with deep uniform cloning
 */
export function createProceduralShaderMaterial(
  definition: ShaderDefinition,
  customUniforms: { [key: string]: any } = {}
): THREE.ShaderMaterial {
  const clonedUniforms = THREE.UniformsUtils.clone(definition.uniforms);

  for (const [key, value] of Object.entries(customUniforms)) {
    if (clonedUniforms[key]) {
      clonedUniforms[key].value = value;
    } else {
      clonedUniforms[key] = { value };
    }
  }

  return new THREE.ShaderMaterial({
    uniforms: clonedUniforms,
    vertexShader: definition.vertexShader,
    fragmentShader: definition.fragmentShader,
  });
}
