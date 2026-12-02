#!/usr/bin/env node
/**
 * beat_quantizer.mjs
 * Audio Beat & Tempo Frame Quantizer for Remotion & Video Editors
 * 
 * Mathematical Model:
 *  framesPerBeat = (60 / bpm) * fps
 *  Quantizes timeline frames to exact musical downbeats, beats and sub-beats.
 * 
 * References: https://github.com/Vincentwei1021/video-shotcraft & https://github.com/Leonxlnx/escapement
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function snapToNearestBeat(frame, bpm = 120, fps = 60, division = 1) {
  const framesPerBeat = (60 / bpm) * fps;
  const step = framesPerBeat / division;
  const nearestIndex = Math.round(frame / step);
  return Math.round(nearestIndex * step);
}

export function generateBeatGrid(bpm = 120, fps = 60, totalFrames = 600) {
  const framesPerBeat = (60 / bpm) * fps;
  const totalBeats = Math.floor(totalFrames / framesPerBeat);

  const downbeats = [];
  const beats = [];
  const halfBeats = [];

  for (let b = 0; b <= totalBeats; b++) {
    const f = Math.round(b * framesPerBeat);
    if (f > totalFrames) break;

    if (b % 4 === 0) {
      downbeats.push(f);
    } else {
      beats.push(f);
    }

    const halfF = Math.round((b + 0.5) * framesPerBeat);
    if (halfF <= totalFrames) {
      halfBeats.push(halfF);
    }
  }

  return {
    bpm,
    fps,
    totalFrames,
    framesPerBeat: parseFloat(framesPerBeat.toFixed(3)),
    totalBeats,
    downbeats,
    beats,
    halfBeats,
  };
}

function parseArgs(argv) {
  const options = {
    bpm: 120,
    fps: 60,
    duration: 10, // seconds
    totalFrames: null,
    json: false,
    help: false,
  };

  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') options.help = true;
    else if (arg === '--json') options.json = true;
    else if (arg.startsWith('--bpm=')) options.bpm = parseFloat(arg.slice(6));
    else if (arg.startsWith('--fps=')) options.fps = parseFloat(arg.slice(6));
    else if (arg.startsWith('--duration=')) options.duration = parseFloat(arg.slice(11));
    else if (arg.startsWith('--totalFrames=')) options.totalFrames = parseInt(arg.slice(14), 10);
  }

  if (options.totalFrames === null) {
    options.totalFrames = Math.round(options.duration * options.fps);
  }

  return options;
}

function printHelp() {
  console.log(`
Beat Quantizer - Audio Tempo & Frame Grid Quantizer
Usage:
  node beat_quantizer.mjs [options]

Options:
  --bpm=<number>         Musical tempo in BPM (default: 120)
  --fps=<number>         Video timeline framerate (default: 60)
  --duration=<seconds>   Duration in seconds (default: 10)
  --totalFrames=<number> Total frame count (overrides duration)
  --json                 Output machine-readable JSON format
  --help, -h             Show this help message
`);
}

function main() {
  const options = parseArgs(process.argv);

  if (options.help) {
    printHelp();
    process.exit(0);
  }

  const grid = generateBeatGrid(options.bpm, options.fps, options.totalFrames);

  // Self-test assertion for snap helper
  const testFrame = Math.round(grid.framesPerBeat * 2.1);
  const snapped = snapToNearestBeat(testFrame, options.bpm, options.fps);
  const expectedSnap = Math.round(grid.framesPerBeat * 2);
  const isSnapAccurate = Math.abs(snapped - expectedSnap) <= 1;

  if (options.json) {
    console.log(JSON.stringify({ ...grid, selfTestPassed: isSnapAccurate }, null, 2));
  } else {
    console.log('='.repeat(80));
    console.log('🎵 [BEAT QUANTIZER] — Precision Tempo Timeline Grid');
    console.log('='.repeat(80));
    console.log(`  BPM:                ${grid.bpm}`);
    console.log(`  Framerate:          ${grid.fps} fps`);
    console.log(`  Total Frames:       ${grid.totalFrames} frames (~${(grid.totalFrames / grid.fps).toFixed(1)}s)`);
    console.log(`  Frames Per Beat:    ${grid.framesPerBeat} frames`);
    console.log(`  Downbeats (Bar 1):  ${grid.downbeats.slice(0, 8).join(', ')}... (${grid.downbeats.length} total)`);
    console.log(`  Regular Beats:      ${grid.beats.slice(0, 12).join(', ')}... (${grid.beats.length} total)`);
    console.log(`  Snap Algorithm:     ${isSnapAccurate ? '✅ CALIBRATED (snapToNearestBeat precision ok)' : '❌ ERROR'}`);
    console.log('='.repeat(80) + '\n');
  }

  process.exit(isSnapAccurate ? 0 : 1);
}

if (process.argv[1] && process.argv[1].endsWith('beat_quantizer.mjs')) {
  main();
}
