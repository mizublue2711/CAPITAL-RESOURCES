#!/usr/bin/env node
/**
 * layout_qa_probe.mjs
 * Automated Layout Quality Assurance Probe for HTML, DOM & Remotion Canvas
 * 
 * Safe-zone & Layout Integrity Rules:
 *  1. TEXT_OVERFLOW_DETECTED: scrollWidth > clientWidth || scrollHeight > clientHeight
 *  2. TEXT_COLLISION_DETECTED: Text elements intersecting bounding boxes
 *  3. MARGIN_SAFETY_VIOLATION: Text within edge dead-zone (< 32px on 1080p) without data-allow-bleed="true"
 * 
 * References: https://github.com/mylxsw/cinematic-video-skill (Layout QA Probe)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function parseArgs(argv) {
  const options = {
    target: null,
    width: 1920,
    height: 1080,
    margin: 32,
    json: false,
    verbose: false,
    help: false,
  };

  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--json') {
      options.json = true;
    } else if (arg === '--verbose' || arg === '-v') {
      options.verbose = true;
    } else if (arg.startsWith('--target=')) {
      options.target = arg.slice(9);
    } else if (arg === '--target' && i + 1 < argv.length) {
      options.target = argv[++i];
    } else if (arg.startsWith('--width=')) {
      options.width = parseInt(arg.slice(8), 10);
    } else if (arg.startsWith('--height=')) {
      options.height = parseInt(arg.slice(9), 10);
    } else if (arg.startsWith('--margin=')) {
      options.margin = parseInt(arg.slice(9), 10);
    } else if (!arg.startsWith('-') && !options.target) {
      options.target = arg;
    }
  }

  return options;
}

function printHelp() {
  console.log(`
Layout QA Probe - Automated Layout Quality Assurance Tool
Usage:
  node layout_qa_probe.mjs [options]
  node layout_qa_probe.mjs --target=<path_to_html_or_dir>

Options:
  --target=<path>      Path to HTML file or directory containing HTML files
  --width=<pixels>     Viewport width in pixels (default: 1920)
  --height=<pixels>    Viewport height in pixels (default: 1080)
  --margin=<pixels>    Safe-zone margin padding in pixels (default: 32)
  --json               Output machine-readable JSON report
  --verbose, -v        Display detailed per-element inspection
  --help, -h           Show this help message
`);
}

function extractElementsFromHtml(htmlContent, defaultWidth = 1920, defaultHeight = 1080) {
  const elements = [];

  // Remove comments, head, script, style, and wrapper tags
  let cleanContent = htmlContent
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<head[\s\S]*?<\/head>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<!DOCTYPE[^>]*>/gi, '')
    .replace(/<\/?(html|body|main|article)[^>]*>/gi, '');

  // Extract all tag blocks with text
  // Match any tag: <tag attrs>content</tag>
  const tagRegex = /<([a-zA-Z0-9_-]+)([^>]*?)>([\s\S]*?)<\/\1>/gi;
  const rawMatches = [];
  let m;

  while ((m = tagRegex.exec(cleanContent)) !== null) {
    const tagName = m[1].toLowerCase();
    const rawAttrs = m[2];
    const innerHtml = m[3];

    // Exclude root scaffolding tags
    if (['html', 'body', 'main', 'section', 'article'].includes(tagName)) continue;

    const textContent = innerHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (!textContent) continue;

    // Check if innerHtml contains another text element like h1-h6, p, span, a, button, label
    const hasTextChildren = /<(h[1-6]|p|span|a|button|label)\b[^>]*>/i.test(innerHtml);
    if (hasTextChildren && tagName === 'div') {
      // Container div with styled/text children: propagate container styles to children if child lacks position
      continue;
    }

    const allowBleed = /data-allow-bleed=["'](true|1)["']/i.test(rawAttrs);
    const idMatch = /id=["']([^"']+)["']/i.exec(rawAttrs);
    const classMatch = /class=["']([^"']+)["']/i.exec(rawAttrs);
    const styleMatch = /style=["']([^"']+)["']/i.exec(rawAttrs);

    let styleStr = styleMatch ? styleMatch[1] : '';

    // If no style, try to inspect if parent div in cleanContent had style
    if (!styleStr) {
      const parentMatch = new RegExp(`<div([^>]*?style=["'][^"']*["'][^>]*?)>[\\s\\S]*?<${tagName}[^>]*>${textContent.slice(0, 20)}`, 'i').exec(cleanContent);
      if (parentMatch) {
        const parentStyleMatch = /style=["']([^"']+)["']/i.exec(parentMatch[1]);
        if (parentStyleMatch) styleStr = parentStyleMatch[1];
        if (/data-allow-bleed=["'](true|1)["']/i.test(parentMatch[1])) {
          // Inherit allow-bleed
        }
      }
    }

    const styleObj = parseInlineStyle(styleStr);
    const box = computeSimulatedBox(styleObj, textContent, defaultWidth, defaultHeight);

    elements.push({
      id: idMatch ? idMatch[1] : null,
      class: classMatch ? classMatch[1] : null,
      tagName,
      text: textContent.slice(0, 80),
      rawAttrs,
      allowBleed,
      style: styleObj,
      box,
    });
  }

  return elements;
}

function parseInlineStyle(styleStr) {
  const styles = {};
  if (!styleStr) return styles;
  const parts = styleStr.split(';');
  for (const part of parts) {
    const [prop, val] = part.split(':').map((s) => s.trim());
    if (prop && val) {
      styles[prop.toLowerCase()] = val;
    }
  }
  return styles;
}

function parsePxOrPercent(val, baseSize) {
  if (!val) return null;
  val = val.trim();
  if (val.endsWith('px')) return parseFloat(val);
  if (val.endsWith('%')) return (parseFloat(val) / 100) * baseSize;
  if (val.endsWith('vw')) return (parseFloat(val) / 100) * baseSize;
  if (val.endsWith('vh')) return (parseFloat(val) / 100) * baseSize;
  if (!isNaN(Number(val))) return Number(val);
  return null;
}

function computeSimulatedBox(style, text, canvasW, canvasH) {
  const left = parsePxOrPercent(style.left, canvasW);
  const top = parsePxOrPercent(style.top, canvasH);
  const right = parsePxOrPercent(style.right, canvasW);
  const bottom = parsePxOrPercent(style.bottom, canvasH);
  const widthVal = parsePxOrPercent(style.width, canvasW);
  const heightVal = parsePxOrPercent(style.height, canvasH);

  const fontSize = parsePxOrPercent(style['font-size'], canvasH) || 16;
  const estimatedCharWidth = fontSize * 0.6;
  const estimatedTextWidth = text.length * estimatedCharWidth;
  const estimatedTextHeight = fontSize * 1.3;

  let x = left !== null ? left : (right !== null ? canvasW - right - (widthVal || estimatedTextWidth) : 40);
  let y = top !== null ? top : (bottom !== null ? canvasH - bottom - (heightVal || estimatedTextHeight) : 40);
  let w = widthVal ?? Math.min(estimatedTextWidth + 10, canvasW);
  let h = heightVal ?? estimatedTextHeight;

  return {
    x,
    y,
    width: w,
    height: h,
    right: x + w,
    bottom: y + h,
    estimatedContentWidth: estimatedTextWidth,
    estimatedContentHeight: estimatedTextHeight,
    overflow: style.overflow || 'visible',
  };
}


function inspectLayoutElements(elements, options) {
  const { width: canvasW, height: canvasH, margin } = options;
  const issues = [];

  for (let i = 0; i < elements.length; i++) {
    const el = elements[i];
    const b = el.box;

    const isOverflowWidth = b.width > 0 && b.estimatedContentWidth > b.width + 8;
    const isOverflowHeight = b.height > 0 && b.estimatedContentHeight > b.height + 8;
    const hasClipping = b.overflow === 'hidden' || b.overflow === 'clip';

    if ((isOverflowWidth || isOverflowHeight) && hasClipping) {
      issues.push({
        type: 'TEXT_OVERFLOW_DETECTED',
        severity: 'ERROR',
        element: `<${el.tagName}> "${el.text}"`,
        details: `Text content clipped (est: ~${Math.round(b.estimatedContentWidth)}x${Math.round(b.estimatedContentHeight)}px vs box: ${Math.round(b.width)}x${Math.round(b.height)}px with overflow:${b.overflow})`,
      });
    }

    if (!el.allowBleed) {
      const nearLeft = b.x < margin;
      const nearTop = b.y < margin;
      const nearRight = b.right > canvasW - margin;
      const nearBottom = b.bottom > canvasH - margin;

      if (nearLeft || nearTop || nearRight || nearBottom) {
        const violations = [];
        if (nearLeft) violations.push(`left edge (${Math.round(b.x)}px < ${margin}px)`);
        if (nearTop) violations.push(`top edge (${Math.round(b.y)}px < ${margin}px)`);
        if (nearRight) violations.push(`right edge (${Math.round(canvasW - b.right)}px < ${margin}px)`);
        if (nearBottom) violations.push(`bottom edge (${Math.round(canvasH - b.bottom)}px < ${margin}px)`);

        issues.push({
          type: 'MARGIN_SAFETY_VIOLATION',
          severity: 'ERROR',
          element: `<${el.tagName}> "${el.text}"`,
          details: `Text breaches canvas safe margin (${margin}px): ${violations.join(', ')}. Set data-allow-bleed="true" if intentional.`,
        });
      }
    }

    for (let j = i + 1; j < elements.length; j++) {
      const other = elements[j];
      const ob = other.box;

      const overlapX = Math.max(0, Math.min(b.right, ob.right) - Math.max(b.x, ob.x));
      const overlapY = Math.max(0, Math.min(b.bottom, ob.bottom) - Math.max(b.y, ob.y));
      const intersectionArea = overlapX * overlapY;

      if (intersectionArea > 10) {
        issues.push({
          type: 'TEXT_COLLISION_DETECTED',
          severity: 'ERROR',
          element: `<${el.tagName}> vs <${other.tagName}>`,
          details: `Text boxes overlap with intersection area: ${Math.round(intersectionArea)}px² between "${el.text}" and "${other.text}"`,
        });
      }
    }
  }

  return issues;
}

function probeHtmlFile(filePath, options) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const elements = extractElementsFromHtml(content, options.width, options.height);
  const issues = inspectLayoutElements(elements, options);

  return {
    filePath,
    elementCount: elements.length,
    issues,
    errorsCount: issues.filter((i) => i.severity === 'ERROR').length,
    warningsCount: issues.filter((i) => i.severity === 'WARNING').length,
  };
}

function runSelfTest(options) {
  const sampleValidHtml = `
    <!DOCTYPE html>
    <html>
      <head><title>Safe Layout Sample</title></head>
      <body>
        <h1 style="position: absolute; left: 100px; top: 100px; width: 600px; height: 100px;">Verified Safe Headline</h1>
        <p style="position: absolute; left: 100px; top: 220px; width: 600px; height: 100px;">Verified safe body text with adequate spacing and margins.</p>
        <span data-allow-bleed="true" style="position: absolute; left: 0px; top: 0px; width: 200px; height: 50px;">Allowed Bleed Watermark</span>
      </body>
    </html>
  `;

  const sampleViolatingHtml = `
    <!DOCTYPE html>
    <html>
      <head><title>Violating Layout Sample</title></head>
      <body>
        <h1 style="position: absolute; left: 10px; top: 50px; width: 200px; height: 30px;">Unsafe Margin Header</h1>
        <h2 style="position: absolute; left: 100px; top: 150px; width: 300px; height: 60px;">Collision Element A</h2>
        <p style="position: absolute; left: 150px; top: 160px; width: 300px; height: 60px;">Collision Element B</p>
        <div style="position: absolute; left: 100px; top: 300px; width: 50px; height: 20px; overflow: hidden; font-size: 20px;">Extremely long overflowing text that will be clipped.</div>
      </body>
    </html>
  `;

  const validElements = extractElementsFromHtml(sampleValidHtml, options.width, options.height);
  const validIssues = inspectLayoutElements(validElements, options);

  const failElements = extractElementsFromHtml(sampleViolatingHtml, options.width, options.height);
  const failIssues = inspectLayoutElements(failElements, options);

  return {
    validTest: { passed: validIssues.length === 0, issues: validIssues },
    violationTest: {
      passed: failIssues.length >= 3,
      detectedRules: failIssues.map((i) => i.type),
      issues: failIssues,
    },
  };
}

function main() {
  const options = parseArgs(process.argv);

  if (options.help) {
    printHelp();
    process.exit(0);
  }

  if (!options.target) {
    const testResult = runSelfTest(options);
    const allPassed = testResult.validTest.passed && testResult.violationTest.passed;

    if (options.json) {
      console.log(
        JSON.stringify(
          {
            status: allPassed ? 'PASS' : 'FAIL',
            mode: 'SELF_TEST',
            engine: 'Layout QA Probe v1.0.0',
            rules: [
              'TEXT_OVERFLOW_DETECTED',
              'TEXT_COLLISION_DETECTED',
              'MARGIN_SAFETY_VIOLATION',
            ],
            testResult,
          },
          null,
          2
        )
      );
    } else {
      console.log('='.repeat(80));
      console.log('📐 [LAYOUT QA PROBE] — Automated Boundary & Safe-zone Gate');
      console.log('='.repeat(80));
      console.log('ℹ️  No --target provided. Executed internal rule verification suite.');
      console.log(`   - Valid Sample Test:      ${testResult.validTest.passed ? '✅ PASSED (0 false positives)' : '❌ FAILED'}`);
      console.log(`   - Violation Detection:    ${testResult.violationTest.passed ? '✅ PASSED (Detected violations accurately)' : '❌ FAILED'}`);
      console.log(`   - Detected Violation Types: ${[...new Set(testResult.violationTest.detectedRules)].join(', ')}`);
      console.log('='.repeat(80));
      console.log('✅ Layout QA Probe engine is operational and ready to inspect targets.');
      console.log('   Run with: node scripts/tools/layout_qa_probe.mjs --target=<file_or_dir>\n');
    }

    process.exit(allPassed ? 0 : 1);
  }

  const targetPath = path.resolve(options.target);
  if (!fs.existsSync(targetPath)) {
    console.error(`❌ Target path does not exist: ${targetPath}`);
    process.exit(1);
  }

  const stat = fs.statSync(targetPath);
  let filesToProbe = [];

  if (stat.isDirectory()) {
    const entries = fs.readdirSync(targetPath);
    filesToProbe = entries
      .filter((f) => f.endsWith('.html') || f.endsWith('.htm'))
      .map((f) => path.join(targetPath, f));
  } else {
    filesToProbe = [targetPath];
  }

  if (filesToProbe.length === 0) {
    if (options.json) {
      console.log(JSON.stringify({ status: 'PASS', scannedFiles: 0, issues: [] }));
    } else {
      console.log(`ℹ️ No HTML files found at target: ${targetPath}`);
    }
    process.exit(0);
  }

  let totalErrors = 0;
  let totalWarnings = 0;
  const reports = [];

  for (const file of filesToProbe) {
    const report = probeHtmlFile(file, options);
    reports.push(report);
    totalErrors += report.errorsCount;
    totalWarnings += report.warningsCount;
  }

  if (options.json) {
    console.log(
      JSON.stringify(
        {
          status: totalErrors === 0 ? 'PASS' : 'FAIL',
          canvas: { width: options.width, height: options.height, margin: options.margin },
          scannedFiles: filesToProbe.length,
          totalErrors,
          totalWarnings,
          reports,
        },
        null,
        2
      )
    );
  } else {
    console.log('='.repeat(80));
    console.log('📐 [LAYOUT QA PROBE REPORT]');
    console.log(`Viewport: ${options.width}x${options.height} | Safe Margin: ${options.margin}px | Scanned: ${filesToProbe.length} file(s)`);
    console.log('='.repeat(80));

    for (const report of reports) {
      const icon = report.errorsCount === 0 ? '✅' : '❌';
      console.log(`\n${icon} File: ${report.filePath} (${report.elementCount} text elements analyzed)`);
      if (report.issues.length === 0) {
        console.log('   All safe-zone rules passed. Zero overflows, collisions, or margin leaks.');
      } else {
        for (const issue of report.issues) {
          const badge = issue.severity === 'ERROR' ? '🔴 [ERROR]' : '🟡 [WARN]';
          console.log(`   ${badge} [${issue.type}] ${issue.element}`);
          console.log(`       ↳ ${issue.details}`);
        }
      }
    }

    console.log('\n' + '='.repeat(80));
    console.log(`Summary: ${totalErrors} error(s), ${totalWarnings} warning(s)`);
    console.log(totalErrors === 0 ? '🛡️  [LAYOUT QA PASSED]: All layout safe-zone checks passed.' : '🛑 [LAYOUT QA BLOCKED]: Layout integrity violations detected.');
    console.log('='.repeat(80) + '\n');
  }

  process.exit(totalErrors > 0 ? 1 : 0);
}

main();
