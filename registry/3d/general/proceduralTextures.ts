// Central SSOT Procedural Textures - Unified
import * as THREE from 'three';



/**
 * Zero-404 Procedural Texture Generator for Three.js.
 * Strictly uses HTML5 Canvas Textures with SRGBColorSpace and maximum anisotropy.
 */

export class ProceduralTextureManager {
  private maxAnisotropy: number = 16;

  constructor(renderer?: THREE.WebGLRenderer) {
    if (renderer) {
      this.maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    }
  }

  public setMaxAnisotropy(val: number) {
    this.maxAnisotropy = Math.max(1, val);
  }

  /**
   * High-contrast technical CAD crosshairs and 1px grid
   */
  public createCADGridTexture(size = 1024): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    // Dark technical background with alpha
    ctx.fillStyle = '#06070c';
    ctx.fillRect(0, 0, size, size);

    // 1px micro grid
    ctx.strokeStyle = '#181b2a';
    ctx.lineWidth = 1;
    const step = size / 16;

    for (let x = 0; x <= size; x += step) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, size);
      ctx.stroke();
    }
    for (let y = 0; y <= size; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(size, y + 0.5);
      ctx.stroke();
    }

    // Corner crosshairs (+) and telemetry indices
    ctx.strokeStyle = '#00E5FF';
    ctx.lineWidth = 1.5;
    const crossSize = 12;

    for (let x = step; x < size; x += step * 2) {
      for (let y = step; y < size; y += step * 2) {
        ctx.beginPath();
        ctx.moveTo(x - crossSize, y);
        ctx.lineTo(x + crossSize, y);
        ctx.moveTo(x, y - crossSize);
        ctx.lineTo(x, y + crossSize);
        ctx.stroke();

        // Technical coordinate labels
        ctx.fillStyle = '#3a4463';
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.fillText(`+${Math.floor(x)},${Math.floor(y)}`, x + 6, y - 6);
      }
    }

    // Border registration marks
    ctx.strokeStyle = '#5322FF';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, size - 2, size - 2);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = this.maxAnisotropy;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    return texture;
  }

  /**
   * Gold-plated high-tech PCB traces and micro-logic circuit bus
   */
  public createPCBTracesTexture(size = 1024): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    // Matte graphite substrate
    ctx.fillStyle = '#0c0d12';
    ctx.fillRect(0, 0, size, size);

    // Subtle substrate ground plane noise
    for (let i = 0; i < 2000; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? '#11131a' : '#08090d';
      ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
    }

    // Gold circuit bus traces (#ffd700 / #00E5FF dual-tone)
    const traceCount = 36;
    for (let i = 0; i < traceCount; i++) {
      const isCyan = i % 5 === 0;
      ctx.strokeStyle = isCyan ? '#00E5FF' : '#e6b800';
      ctx.lineWidth = isCyan ? 2 : 1.5;

      const y = (size / traceCount) * i + 10;
      ctx.beginPath();
      ctx.moveTo(20, y);

      let curX = 20;
      let curY = y;
      while (curX < size - 40) {
        const segLen = 40 + Math.random() * 80;
        curX += segLen;
        const turn = (Math.random() - 0.5) * 30;
        curY += turn;
        ctx.lineTo(curX, curY);

        // Circular solder via / test pad
        if (Math.random() > 0.6) {
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(curX, curY, isCyan ? 3.5 : 2.5, 0, Math.PI * 2);
          ctx.fillStyle = isCyan ? '#ffffff' : '#ffea75';
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(curX, curY);
        }
      }
      ctx.lineTo(size - 20, curY);
      ctx.stroke();
    }

    // IC Chips / surface mount pads
    ctx.fillStyle = '#1c1f2e';
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 1;
    for (let b = 0; b < 6; b++) {
      const bx = 120 + (b % 3) * 280;
      const by = 140 + Math.floor(b / 3) * 440;
      ctx.fillRect(bx, by, 160, 100);
      ctx.strokeRect(bx, by, 160, 100);

      // Chip pin markings
      for (let p = 0; p < 12; p++) {
        ctx.fillStyle = '#e6b800';
        ctx.fillRect(bx + 10 + p * 12, by - 6, 6, 6);
        ctx.fillRect(bx + 10 + p * 12, by + 100, 6, 6);
      }

      // Engraved chip typography
      ctx.fillStyle = '#8e9aaf';
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillText(`NPU-CORE 0${b + 1} // 60FPS`, bx + 16, by + 45);
      ctx.fillStyle = '#00E5FF';
      ctx.fillText(`DETERMINISTIC`, bx + 16, by + 65);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = this.maxAnisotropy;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    return texture;
  }

  /**
   * Monolith Typographic Ribbon with Swiss Cyber-Brutalist telemetry,
   * live code coordinates, and ArtificialCraft branding.
   */
  public createMonolithTelemetryRibbon(width = 2048, height = 256): {
    texture: THREE.CanvasTexture;
    update: (time: number, frame: number) => void;
  } {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = this.maxAnisotropy;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;

    const update = (time: number, frame: number) => {
      // Clear with dark tech panel
      ctx.fillStyle = '#05060a';
      ctx.fillRect(0, 0, width, height);

      // Top and bottom 1px technical cyan lines
      ctx.fillStyle = '#00E5FF';
      ctx.fillRect(0, 0, width, 2);
      ctx.fillRect(0, height - 2, width, 2);

      // Scrolling offset based on deterministic time
      const scrollX = (time * 120) % width;

      // Draw repeating Swiss Brutalist badges and typography
      ctx.font = 'bold 26px "JetBrains Mono", monospace';
      const items = [
        'ARTIFICIALCRAFT // CRAFT MEETS CODE',
        'SYSTEM ARCHITECTURE: ZERO-404 PBR',
        'TIMELINE: 30.000s DETERMINISTIC 60FPS',
        'DIFY THINKS // N8N EXECUTES',
        'CALIPER PRECISION // ZERO DRIFT',
        'STUDIO PBR: ACES FILMIC + PMREM',
        'AUDIT GATE: 4-MODEL CONSENSUS',
        'HTTPS://ARTIFICIALCRAFT.SPACE',
      ];

      const blockWidth = 640;
      for (let i = -1; i < Math.ceil(width / blockWidth) + 2; i++) {
        const x = i * blockWidth - scrollX;
        const index = Math.abs(i) % items.length;
        const text = items[index];

        // Background highlight block for certain items
        if (index % 2 === 0) {
          ctx.fillStyle = '#0f1325';
          ctx.fillRect(x, 10, blockWidth - 20, height - 20);
          ctx.strokeStyle = '#5322FF';
          ctx.lineWidth = 1;
          ctx.strokeRect(x, 10, blockWidth - 20, height - 20);
        }

        // Accent indicator dot
        ctx.fillStyle = index % 2 === 0 ? '#00E5FF' : '#5322FF';
        ctx.fillRect(x + 15, height / 2 - 4, 8, 8);

        // Text
        ctx.fillStyle = index % 2 === 0 ? '#FFFFFF' : '#8e9aaf';
        ctx.fillText(text, x + 35, height / 2 + 8);

        // Sub-telemetry line
        ctx.font = '12px "JetBrains Mono", monospace';
        ctx.fillStyle = '#525c76';
        const hex = (frame * 137 + i * 991).toString(16).toUpperCase().padStart(8, '0');
        ctx.fillText(`0x${hex} // TICK: ${frame} // T: ${time.toFixed(3)}s`, x + 35, height / 2 + 34);
        ctx.font = 'bold 26px "JetBrains Mono", monospace';
      }

      texture.needsUpdate = true;
    };

    update(0, 0);

    return { texture, update };
  }

  /**
   * High-fidelity Brushed Titanium / Anisotropic Metal Normal & Bump Map
   */
  public createBrushedMetalNormalMap(size = 512): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    const imgData = ctx.createImageData(size, size);
    const data = imgData.data;

    // Linear horizontal hairline striations
    for (let y = 0; y < size; y++) {
      const lineNoise = Math.sin(y * 1.8) * 0.15 + (Math.random() - 0.5) * 0.25;
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const noise = (Math.random() - 0.5) * 0.08 + lineNoise;

        // Normal map encoding: R = X (tangent), G = Y (bitangent), B = Z (up)
        const nx = Math.floor(128 + noise * 50);
        const ny = 128;
        const nz = 250;

        data[idx] = nx;
        data[idx + 1] = ny;
        data[idx + 2] = nz;
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(imgData, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.NoColorSpace; // Data maps are linear
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(2, 2);
    texture.anisotropy = this.maxAnisotropy;
    return texture;
  }

  /**
   * Carbon Fiber twill weave bump/specular map
   */
  public createCarbonWeaveTexture(size = 256): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    const unit = 16;
    for (let x = 0; x < size; x += unit) {
      for (let y = 0; y < size; y += unit) {
        const isDiagonal = ((x / unit) + (y / unit)) % 2 === 0;
        ctx.fillStyle = isDiagonal ? '#141416' : '#222328';
        ctx.fillRect(x, y, unit, unit);

        // Twill fiber striations
        ctx.strokeStyle = isDiagonal ? '#0a0a0c' : '#32343c';
        ctx.lineWidth = 1;
        for (let s = 0; s < unit; s += 3) {
          ctx.beginPath();
          if (isDiagonal) {
            ctx.moveTo(x + s, y);
            ctx.lineTo(x + s, y + unit);
          } else {
            ctx.moveTo(x, y + s);
            ctx.lineTo(x + unit, y + s);
          }
          ctx.stroke();
        }
      }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(4, 4);
    texture.anisotropy = this.maxAnisotropy;
    return texture;
  }

  /**
   * Radial soft contact shadow texture for grounding the Monolith
   */
  public createContactShadowTexture(size = 512): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.clearRect(0, 0, size, size);

    // Deep radial gradient
    const gradient = ctx.createRadialGradient(
      size / 2, size / 2, size * 0.05,
      size / 2, size / 2, size * 0.48
    );
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0.95)');
    gradient.addColorStop(0.3, 'rgba(0, 0, 0, 0.7)');
    gradient.addColorStop(0.65, 'rgba(2, 4, 12, 0.3)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.ellipse(size / 2, size / 2, size * 0.45, size * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.NoColorSpace;
    return texture;
  }
}



/**
 * Generates the Outdoor Courtyard Honed Obsidian Concrete (#09090B) texture
 * (Roughness: 0.15 satin-honed finish) incised with 1px micro drainage channels.
 */
export function createSwissGridTexture(renderer?: THREE.WebGLRenderer): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Honed Obsidian #09090B concrete base
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle satin-honed mineral sheen variations
  ctx.fillStyle = 'rgba(255, 255, 255, 0.015)';
  for (let i = 0; i < 700; i++) {
    const gx = (i * 73) % 512;
    const gy = (i * 137) % 512;
    ctx.fillRect(gx, gy, 2, 2);
  }

  // Incised micro drainage channels (64px sub-grid)
  ctx.strokeStyle = 'rgba(0, 229, 255, 0.075)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Primary 1px Swiss Tactical CAD drainage trench
  ctx.strokeStyle = 'rgba(83, 34, 255, 0.32)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(1, 1, 510, 510);

  // Corner CAD drainage intersection sumps
  ctx.strokeStyle = 'rgba(0, 229, 255, 0.65)';
  ctx.lineWidth = 1.5;
  const crossSize = 14;
  const coords = [
    [0, 0],
    [256, 256],
  ];
  for (const [cx, cy] of coords) {
    ctx.beginPath();
    ctx.moveTo(cx - crossSize, cy);
    ctx.lineTo(cx + crossSize, cy);
    ctx.moveTo(cx, cy - crossSize);
    ctx.lineTo(cx + crossSize, cy);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(28, 28);
  if (renderer) {
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  }
  return texture;
}

/**
 * Generates Indoor Cleanroom Brutalist Stone-Gray Concrete (#121215) texture:
 * Monolithic textured cast concrete scored with wide square tiles and 1px Swiss Grid micro-joints.
 */
export function createBrutalistWallTexture(renderer?: THREE.WebGLRenderer): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Brutalist dark stone-gray #121215 base
  ctx.fillStyle = '#121215';
  ctx.fillRect(0, 0, 512, 512);

  // Raw cast-concrete tactile grain
  for (let i = 0; i < 1800; i++) {
    const gx = (i * 97) % 512;
    const gy = (i * 193) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.022)' : 'rgba(0,0,0,0.28)';
    ctx.fillRect(gx, gy, 3, 2);
  }

  // Wide square monolithic tiles (256x256) with 1px Swiss Grid micro-seams
  ctx.strokeStyle = '#070709';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 256) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Subtle 1px Swiss CAD registration highlight along tile seams
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1;
  for (let i = 2; i <= 512; i += 256) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Formwork tie-rod indentations in tile corners
  ctx.fillStyle = '#08080a';
  for (const tx of [32, 224, 288, 480]) {
    for (const ty of [32, 224, 288, 480]) {
      ctx.beginPath();
      ctx.arc(tx, ty, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(6, 2);
  if (renderer) {
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  }
  return texture;
}

/**
 * Generates Matte Anti-Glare Dark Titanium Cladding (#18181E) texture
 * with 1px precision seams and micro-rivet fasteners.
 */
export function createTitaniumCladdingTexture(renderer?: THREE.WebGLRenderer): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Matte anti-glare Titanium #18181E base
  ctx.fillStyle = '#18181e';
  ctx.fillRect(0, 0, 512, 512);

  // Fine brushed horizontal micro-anisotropy lines
  ctx.fillStyle = 'rgba(255, 255, 255, 0.016)';
  for (let y = 0; y < 512; y += 3) {
    ctx.fillRect(0, y, 512, 1);
  }

  // 1px Swiss Grid panel joints
  ctx.strokeStyle = '#0e0e12';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Precision micro-rivet fasteners (1px inner cyan registration)
  for (let x = 16; x < 512; x += 128) {
    for (let y = 16; y < 512; y += 128) {
      ctx.fillStyle = '#27272a';
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(0, 229, 255, 0.55)';
      ctx.beginPath();
      ctx.arc(x, y, 1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 4);
  if (renderer) {
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  }
  return texture;
}

/**
 * Generates an illuminated status badge texture for the Exposed Pipeline Arch Valve Joints:
 */
export function createValveStatusBadgeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, 512, 96);

  ctx.strokeStyle = '#00E5FF';
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, 504, 88);

  ctx.fillStyle = 'rgba(0, 229, 255, 0.12)';
  ctx.fillRect(8, 8, 496, 80);

  ctx.fillStyle = '#00E5FF';
  ctx.font = '700 24px "JetBrains Mono", monospace';
  ctx.fillText('CONDUIT VALVE // ZOD SCHEMA LOCK: 100%', 20, 42);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.fillText('DETERMINISTIC THROUGHPUT · 0.000% DRIFT · 60 FPS', 20, 72);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Generates the Lead Plumber Dossier schematic texture with Zod Schema Valve & Next.js API Weld diagrams.
 */
export function createDossierSchematicTexture(
  hovered: boolean,
  activeAgentName: string,
  scanYNormalized: number,
  projectName?: string,
  slogan?: string,
  primaryColor?: string,
  accentColor?: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;

  updateDossierCanvas(
    ctx,
    canvas.width,
    canvas.height,
    hovered,
    activeAgentName,
    scanYNormalized,
    projectName,
    slogan,
    primaryColor,
    accentColor
  );

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function updateDossierCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  hovered: boolean,
  activeAgentName: string,
  scanYNormalized: number,
  projectName?: string,
  slogan?: string,
  primaryColor?: string,
  accentColor?: string
) {
  const primary = primaryColor || '#5322FF';
  const accent = accentColor || '#00E5FF';

  ctx.clearRect(0, 0, w, h);

  // Sterile Obsidian Cleanroom CAD plate background (#09090B)
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, w, h);

  // Technical 1px Swiss CAD grid lines
  ctx.strokeStyle = hovered ? 'rgba(0, 229, 255, 0.16)' : 'rgba(113, 113, 122, 0.12)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Outer chamfered tactical frame
  ctx.strokeStyle = hovered ? accent : primary;
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 16, w - 32, h - 32);

  // Header classification bar
  ctx.fillStyle = hovered ? 'rgba(0, 229, 255, 0.15)' : 'rgba(83, 34, 255, 0.2)';
  ctx.fillRect(28, 28, w - 56, 72);

  ctx.fillStyle = accent;
  ctx.font = '700 22px "JetBrains Mono", monospace';
  const headerTitle = projectName ? `${projectName.toUpperCase()} // LEAD PLUMBER DOSSIER` : 'CLEANROOM TERMINAL // LEAD PLUMBER DOSSIER [01:00 AM MIDNIGHT]';
  ctx.fillText(headerTitle, 48, 58);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 16px "JetBrains Mono", monospace';
  ctx.fillText('HYDRO-KINETIC PYLON TELEMETRY TARGET · 1PX CYAN LASER RECEIVER', 48, 86);

  // Left Column: ZOD SCHEMA VALVE SCHEMATIC
  ctx.strokeStyle = hovered ? accent : '#3F3F46';
  ctx.lineWidth = 2;
  ctx.strokeRect(40, 124, 448, 360);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 20px "Space Grotesk", sans-serif';
  ctx.fillText('SCHEMATIC A: ZOD SCHEMA CHECK VALVE', 60, 158);

  const vx = 264;
  const vy = 275;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(vx - 110, vy - 55);
  ctx.lineTo(vx + 110, vy + 55);
  ctx.lineTo(vx + 110, vy - 55);
  ctx.lineTo(vx - 110, vy + 55);
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = hovered ? accent : primary;
  ctx.beginPath();
  ctx.arc(vx, vy, 22, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#E4E4E7';
  ctx.font = '500 15px "JetBrains Mono", monospace';
  ctx.fillText('z.object({ payload: z.strict(), drift: z.literal(0) })', 60, 385);
  ctx.fillStyle = '#10B981';
  ctx.fillText('STATUS: OPERATIONAL // ZERO DRIFT — 0% MEMORY LEAK', 60, 415);
  ctx.fillStyle = '#A1A1AA';
  ctx.fillText('QUARTZ CONDUIT TRANSMISSION: 0.95 DETERMINISTIC', 60, 445);

  // Right Column: NEXT.JS API WELD & COURTYARD PYLON RECEIVER
  ctx.strokeStyle = hovered ? primary : '#3F3F46';
  ctx.lineWidth = 2;
  ctx.strokeRect(520, 124, 464, 360);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 20px "Space Grotesk", sans-serif';
  ctx.fillText('SCHEMATIC B: NEXT.JS API WELD & PYLON BEAM', 540, 158);

  const nodesY = [215, 275, 335];
  ctx.strokeStyle = primary;
  ctx.lineWidth = 4;
  for (const ny of nodesY) {
    ctx.beginPath();
    ctx.moveTo(555, ny);
    ctx.lineTo(945, ny);
    ctx.stroke();

    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    for (let wx = 610; wx <= 900; wx += 70) {
      ctx.beginPath();
      ctx.moveTo(wx, ny - 10);
      ctx.lineTo(wx, ny + 10);
      ctx.stroke();
    }
    ctx.strokeStyle = primary;
    ctx.lineWidth = 4;
  }

  ctx.fillStyle = accent;
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.fillText(`ACTIVE PYLON LASER: [ ${activeAgentName.toUpperCase()} ] -> CLEANROOM WALL`, 540, 395);

  ctx.fillStyle = '#D4D4D8';
  ctx.font = '500 15px "JetBrains Mono", monospace';
  ctx.fillText('COURTYARD HYDRO-MIRROR HEAT SINK: 60.0 FPS', 540, 425);
  ctx.fillText('BACKPRESSURE REGULATOR: DETERMINISTIC LOCK', 540, 455);

  // Bottom Dossier Manifesto Quote
  ctx.fillStyle = 'rgba(18, 18, 21, 0.95)';
  ctx.fillRect(40, 504, w - 80, 96);
  ctx.strokeStyle = hovered ? accent : 'rgba(0, 229, 255, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(40, 504, w - 80, 96);

  ctx.fillStyle = '#FAFAFA';
  ctx.font = '600 18px "Space Grotesk", sans-serif';
  if (slogan) {
    ctx.fillText(`"${slogan}"`, 60, 554);
  } else {
    ctx.fillText(
      '"Outside on the Obsidian Water Mirror, the 5 Magnetic Pylons do the heavy lifting;',
      60,
      542
    );
    ctx.fillText(
      'inside the Cleanroom, the Lead Plumber seals every Zod Schema valve."',
      60,
      572
    );
  }

  // 1px Cyan Raycast Laser Scan Line
  const scanY = Math.max(24, Math.min(h - 24, scanYNormalized * h));
  const grad = ctx.createLinearGradient(0, scanY - 24, 0, scanY + 24);
  grad.addColorStop(0, 'rgba(0, 229, 255, 0)');
  grad.addColorStop(0.5, 'rgba(0, 229, 255, 0.35)');
  grad.addColorStop(1, 'rgba(0, 229, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(20, scanY - 24, w - 40, 48);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, scanY);
  ctx.lineTo(w - 20, scanY);
  ctx.stroke();
}

/**
 * Creates a soft radial contact shadow texture for grounding 3D stations on the floor.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const gradient = ctx.createRadialGradient(128, 128, 12, 128, 128, 120);
  gradient.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  gradient.addColorStop(0.55, 'rgba(9, 9, 11, 0.42)');
  gradient.addColorStop(1, 'rgba(9, 9, 11, 0)');

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);

  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}


import {
  ExplodedComponentSpec,
  ScreenSlotConfig,
  ThemePalette,
} from './types';
import { languageManager } from './i18n/languageManager';

/**
 * Renders an individual Screen Slot texture for Zone 01 Surface UI Glass Screens (Slots 0..3).
 * Displays the loaded screenshot (or custom uploaded image) for that screen slot with
 * crisp 1px Swiss Grid framing, top telemetry bar, and bottom caption strip.
 */
export function createZone01ScreenSlotTexture(
  options: {
    slot: ScreenSlotConfig;
    globalTitle: string;
    globalSubtitle: string;
    customHtml: string;
    imageElement?: HTMLImageElement | null;
    isSelectedSlot?: boolean;
  },
  palette: ThemePalette,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;

  const { slot, imageElement, isSelectedSlot } = options;

  // Deep Midnight background
  ctx.fillStyle = '#050508';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle 1px Swiss grid background
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= canvas.width; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y <= canvas.height; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Draw the screenshot or uploaded image in the main viewport area
  const imgX = 14;
  const imgY = 58;
  const imgW = canvas.width - 28;
  const imgH = canvas.height - 134;

  if (imageElement && imageElement.complete && imageElement.naturalWidth > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(imgX, imgY, imgW, imgH);
    ctx.clip();

    // Draw top/hero portion of the tall screenshot with cover-top alignment
    const srcW = imageElement.naturalWidth;
    const srcH = imageElement.naturalHeight;
    const targetAspect = imgW / imgH;
    const cropH = Math.min(srcH, srcW / targetAspect);
    // For Slot 3 (Deploy section), crop lower part of the page; for Slots 0,1,2 crop top playground area
    const srcY =
      slot.slotIndex === 3 && srcH > cropH * 1.35
        ? Math.floor((srcH - cropH) * 0.68)
        : 0;

    ctx.drawImage(
      imageElement,
      0,
      srcY,
      srcW,
      cropH,
      imgX,
      imgY,
      imgW,
      imgH
    );

    // Subtle vignette scrim at bottom of image for legibility
    const grad = ctx.createLinearGradient(0, imgY + imgH - 90, 0, imgY + imgH);
    grad.addColorStop(0, 'rgba(5, 5, 8, 0)');
    grad.addColorStop(1, 'rgba(5, 5, 8, 0.85)');
    ctx.fillStyle = grad;
    ctx.fillRect(imgX, imgY + imgH - 90, imgW, 90);
    ctx.restore();
  } else {
    // Procedural fallback while image loads
    ctx.fillStyle = 'rgba(15, 17, 26, 0.92)';
    ctx.fillRect(imgX, imgY, imgW, imgH);
    ctx.fillStyle = slot.accentCss;
    ctx.font = '700 28px "JetBrains Mono", monospace';
    ctx.fillText(slot.nodeTitle, 42, 160);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '400 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(slot.subtitle, 42, 205);
  }

  // Top Header Strip
  ctx.fillStyle = 'rgba(9, 9, 18, 0.96)';
  ctx.fillRect(8, 8, canvas.width - 16, 48);
  const isVi = languageManager.getLanguage() === 'vi';
  const displayTitle = (isVi && slot.nodeTitle_vi) ? slot.nodeTitle_vi : slot.nodeTitle;
  const displaySubtitle = (isVi && slot.subtitle_vi) ? slot.subtitle_vi : slot.subtitle;
  const displayBadge = (isVi && slot.badge_vi) ? slot.badge_vi : slot.badge;

  ctx.strokeStyle = slot.accentCss;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(8, 8, canvas.width - 16, 48);

  ctx.fillStyle = slot.accentCss;
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillText(
    `${isVi ? 'MÀN HÌNH' : 'SCREEN'} 0${slot.slotIndex + 1} // ${displayBadge}`,
    24,
    38
  );

  ctx.fillStyle = isSelectedSlot ? '#10B981' : '#94A3B8';
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(
    isSelectedSlot
      ? (isVi ? '[MỤC TIÊU THAY THẾ · SẴN SÀNG]' : '[ACTIVE SWAP TARGET · READY]')
      : 'ARTIFICIALCRAFT.SPACE // 60 FPS',
    canvas.width - 24,
    38
  );
  ctx.textAlign = 'left';

  // Bottom Telemetry & Title Strip
  const botY = canvas.height - 72;
  ctx.fillStyle = 'rgba(9, 9, 18, 0.96)';
  ctx.fillRect(8, botY, canvas.width - 16, 64);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.lineWidth = 1;
  ctx.strokeRect(8, botY, canvas.width - 16, 64);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillText(displayTitle.slice(0, 44), 24, botY + 27);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '400 15px "JetBrains Mono", monospace';
  ctx.fillText(displaySubtitle.slice(0, 68), 24, botY + 50);

  // Outer 1px Swiss Frame
  ctx.strokeStyle = isSelectedSlot ? '#00E5FF' : palette.primaryCss;
  ctx.lineWidth = isSelectedSlot ? 4 : 2;
  ctx.strokeRect(3, 3, canvas.width - 6, canvas.height - 6);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a crisp procedural texture for Zone 02 Exploded Page & Component Matrix modules,
 * embedding the corresponding screen slot's live image preview on the right half!
 */
export function createExplodedComponentTexture(
  spec: ExplodedComponentSpec,
  palette: ThemePalette,
  maxAnisotropy = 4,
  imageElement?: HTMLImageElement | null
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 896;
  canvas.height = 480;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = 'rgba(8, 9, 15, 0.96)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const hexCss =
    '#' + spec.accentHex.toString(16).padStart(6, '0').toUpperCase();

  // Swiss grid background
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= canvas.width; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y <= canvas.height; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Border
  ctx.strokeStyle = hexCss;
  ctx.lineWidth = 3;
  ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);

  const isVi = languageManager.getLanguage() === 'vi';
  const displayBadge = (isVi && spec.badge_vi) ? spec.badge_vi : spec.badge;
  const displayDesc = (isVi && spec.description_vi) ? spec.description_vi : spec.description;

  // Header strip
  ctx.fillStyle = 'rgba(20, 21, 28, 0.96)';
  ctx.fillRect(7, 7, canvas.width - 14, 54);

  ctx.fillStyle = hexCss;
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillText(`${displayBadge} · ${spec.fpsTarget}`, 24, 40);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 16px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(spec.filePath, canvas.width - 24, 40);
  ctx.textAlign = 'left';

  // Left Column: Title, Description & Code Preview
  const leftW = 460;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(spec.title, 24, 102);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '400 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(displayDesc.slice(0, 52), 24, 134);

  // Code box
  ctx.fillStyle = 'rgba(5, 5, 8, 0.94)';
  ctx.fillRect(24, 154, leftW, 240);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(24, 154, leftW, 240);

  ctx.fillStyle = palette.primaryCss;
  ctx.font = '400 15px "JetBrains Mono", monospace';
  const codeLines = spec.codePreview.split('\n');
  codeLines.forEach((line, idx) => {
    ctx.fillText(line.slice(0, 44), 38, 192 + idx * 30);
  });

  // Right Column: Live Screenshot Preview Frame
  const prevX = 502;
  const prevY = 78;
  const prevW = canvas.width - prevX - 22;
  const prevH = 316;

  ctx.fillStyle = '#050508';
  ctx.fillRect(prevX, prevY, prevW, prevH);

  if (imageElement && imageElement.complete && imageElement.naturalWidth > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(prevX, prevY, prevW, prevH);
    ctx.clip();
    const srcW = imageElement.naturalWidth;
    const srcH = imageElement.naturalHeight;
    const cropH = Math.min(srcH, srcW / (prevW / prevH));
    const srcY =
      spec.screenSlotIndex === 3 && srcH > cropH * 1.3
        ? Math.floor((srcH - cropH) * 0.68)
        : 0;
    ctx.drawImage(
      imageElement,
      0,
      srcY,
      srcW,
      cropH,
      prevX,
      prevY,
      prevW,
      prevH
    );
    ctx.restore();
  }

  ctx.strokeStyle = hexCss;
  ctx.lineWidth = 2;
  ctx.strokeRect(prevX, prevY, prevW, prevH);

  // Bottom Metrics Bar
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.fillText(
    `RENDER: ${spec.metrics.renderMs}  ·  AST NODES: ${spec.metrics.astNodes}  ·  MEM: ${spec.metrics.memoryKb} KB  ·  SCREEN SLOT 0${
      spec.screenSlotIndex + 1
    }`,
    24,
    442
  );

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a compact label plate texture for 3D Directory Tree nodes in Zone 03,
 * honoring the node's `colorHex` (#00E5FF, #10B981, #5322FF) and `layer` (foreground / midground).
 */
export function createNodeLabelTexture(
  name: string,
  kind: 'folder' | 'file',
  tokens: number,
  expanded: boolean,
  palette: ThemePalette,
  maxAnisotropy = 4,
  customColorHex?: string,
  layerName?: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = kind === 'folder' ? '#14151E' : '#0A0B12';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const strokeColor =
    customColorHex ||
    (kind === 'folder'
      ? expanded
        ? palette.primaryCss
        : palette.secondaryCss
      : palette.accentCss);

  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

  ctx.fillStyle = strokeColor;
  ctx.font = '700 18px "JetBrains Mono", monospace';
  const layerBadge = (layerName || 'midground').toUpperCase();
  const tagText =
    kind === 'folder'
      ? expanded
        ? `[DIR · ${layerBadge}]`
        : `[DIR · CLICK TO BRANCH]`
      : `[FILE · ${layerBadge}]`;
  ctx.fillText(tagText, 22, 42);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`~${tokens} TOKENS`, canvas.width - 22, 42);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 30px "JetBrains Mono", monospace';
  ctx.fillText(name.slice(0, 25), 22, 102);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Creates a procedural metallic/brushed bump & roughness map for Titanium #18181E monoliths.
 */
export function createTitaniumRoughnessTexture(): THREE.DataTexture {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const y = Math.floor(i / size);
    const streak = ((y * 17) % 29) + ((i * 7) % 19);
    const val = 40 + (streak % 38);
    data[i * 4] = val;
    data[i * 4 + 1] = val;
    data[i * 4 + 2] = val;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a procedural fine-grain architectural concrete & 1px micro-drainage groove texture
 * for the Indoor Cleanroom concrete piers and Outdoor Courtyard Obsidian floor (#09090B).
 */
export function createObsidianConcreteFloorTexture(
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#09090B';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle architectural concrete micro-speckle
  for (let i = 0; i < 3200; i++) {
    const x = (i * 73) % 512;
    const y = (i * 137) % 512;
    const b = 12 + (i % 14);
    ctx.fillStyle = `rgb(${b}, ${b}, ${b + 3})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // 1px Swiss Grid micro-drainage channels
  ctx.strokeStyle = '#181822';
  ctx.lineWidth = 2;
  for (let g = 0; g <= 512; g += 128) {
    ctx.beginPath();
    ctx.moveTo(g, 0);
    ctx.lineTo(g, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, g);
    ctx.lineTo(512, g);
    ctx.stroke();
  }

  // Subtle cyan reflective micro-joint intersection ticks
  ctx.fillStyle = 'rgba(0, 229, 255, 0.32)';
  for (let gx = 0; gx <= 512; gx += 128) {
    for (let gy = 0; gy <= 512; gy += 128) {
      ctx.fillRect(gx - 3, gy - 1, 6, 2);
      ctx.fillRect(gx - 1, gy - 3, 2, 6);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 18);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a 2x2 glyph atlas texture ('0', '1', '+', '::') for the Deep Midnight 01:00 AM
 * Binary Galaxy Matrix particles in the Sky Dome.
 */
export function createBinaryMatrixAtlasTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 84px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const glyphs = [
    ['0', 64, 64],
    ['1', 192, 64],
    ['+', 64, 192],
    ['1', 192, 192],
  ] as const;

  for (const [char, x, y] of glyphs) {
    ctx.fillText(char, x, y);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a banner plaque texture for Zone headers and AI Core Monoliths.
 */
export function createMonolithBannerTexture(
  title: string,
  subtitle: string,
  accentCss: string,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = 'rgba(9, 9, 18, 0.95)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = accentCss;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

  ctx.fillStyle = accentCss;
  ctx.font = '700 34px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(title, canvas.width / 2, 82);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 22px "JetBrains Mono", monospace';
  ctx.fillText(subtitle, canvas.width / 2, 138);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}
