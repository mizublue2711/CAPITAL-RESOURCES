#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const CONFLICTS_DIR = path.join(ROOT_DIR, 'staging_inbox', 'conflicts');
const HARVEST_REPORT_PATH = path.join(ROOT_DIR, 'harvest-report.json');
const PLAN_OUTPUT_PATH = path.join(ROOT_DIR, 'staging_inbox', 'conflict-plan.json');

const GSAP_PATTERN = /\bgsap\b/i;
const COUPLING_PATTERNS = [/\.\.\/\.\.\//, /['"`]data\//, /['"`]scenes\//, /['"`]context\//];
const PROGRESS_PROP_PATTERN = /progress\s*[?:]/;

function normalizeCode(raw) {
  return raw
    .replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '')
    .replace(/import\s+[\s\S]*?from\s+['"][^'"]+['"];?/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractProps(raw) {
  const props = new Set();
  const interfaceRegex = /interface\s+\w+Props\s*\{([\s\S]*?)\}/g;
  let match;
  while ((match = interfaceRegex.exec(raw)) !== null) {
    const lines = match[1].split('\n');
    for (const l of lines) {
      const propMatch = l.trim().match(/^([a-zA-Z0-9_$]+)\s*[?:]/);
      if (propMatch) props.add(propMatch[1]);
    }
  }
  return Array.from(props).sort();
}

function extractExports(raw) {
  const exports = new Set();
  const exportRegex = /export\s+(?:const|function|class|type|interface)\s+([a-zA-Z0-9_$]+)/g;
  let match;
  while ((match = exportRegex.exec(raw)) !== null) {
    exports.add(match[1]);
  }
  return Array.from(exports).sort();
}

function checkCoupled(code) {
  if (GSAP_PATTERN.test(code)) return true;
  for (const p of COUPLING_PATTERNS) {
    if (p.test(code)) return true;
  }
  return false;
}

// Đọc harvest-report để lấy domain, category
const harvestReport = JSON.parse(fs.readFileSync(HARVEST_REPORT_PATH, 'utf-8'));
const conflictMetaMap = new Map();
for (const c of harvestReport.yellowConflicts) {
  conflictMetaMap.set(c.slug, c);
}

const autoResolved = [];
const needsVariantMerge = [];

const slugDirs = fs.readdirSync(CONFLICTS_DIR).filter(d => {
  return fs.statSync(path.join(CONFLICTS_DIR, d)).isDirectory();
});

for (const slug of slugDirs) {
  const dirPath = path.join(CONFLICTS_DIR, slug);
  const files = fs.readdirSync(dirPath).filter(f => !f.endsWith('.meta.json'));
  if (files.length === 0) continue;

  const conflictMeta = conflictMetaMap.get(slug);
  const domain = conflictMeta?.domain || 'motion';
  const category = 'general';
  const realFileName = conflictMeta?.fileName || `${slug}.tsx`;

  const parsedVersions = files.map(file => {
    const fullPath = path.join(dirPath, file);
    const content = fs.readFileSync(fullPath, 'utf-8');
    const normalized = normalizeCode(content);
    const props = extractProps(content);
    const exports = extractExports(content);
    const isCoupled = checkCoupled(content);
    const hasProgress = PROGRESS_PROP_PATTERN.test(content);
    const lineCount = content.split('\n').length;
    const parts = file.split('_');
    const repo = parts[0];

    const metaFile = path.join(dirPath, `${path.basename(file, path.extname(file))}.meta.json`);
    const hasMeta = fs.existsSync(metaFile);

    return {
      file,
      fullPath,
      repo,
      content,
      normalized,
      props,
      exports,
      isCoupled,
      hasProgress,
      lineCount,
      hasMeta,
      metaFile: hasMeta ? metaFile : null
    };
  });

  const allIdenticalStructure = parsedVersions.every(
    v => v.normalized === parsedVersions[0].normalized
  );

  let bestSuperset = null;

  if (allIdenticalStructure) {
    const cleanList = parsedVersions.filter(v => !v.isCoupled);
    bestSuperset = cleanList.length > 0 ? cleanList[0] : parsedVersions[0];
  } else {
    for (const cand of parsedVersions) {
      if (cand.isCoupled) continue;
      const otherVersions = parsedVersions.filter(v => v !== cand);
      const isSuperset = otherVersions.every(other => {
        const propsSubset = other.props.every(p => cand.props.includes(p));
        const exportsSubset = other.exports.every(e => cand.exports.includes(e));
        return propsSubset && exportsSubset;
      });

      if (isSuperset) {
        bestSuperset = cand;
        break;
      }
    }
  }

  if (bestSuperset) {
    const targetDir = path.join(ROOT_DIR, 'registry', domain, category);
    fs.mkdirSync(targetDir, { recursive: true });
    fs.writeFileSync(path.join(targetDir, realFileName), bestSuperset.content, 'utf-8');

    if (bestSuperset.hasMeta) {
      fs.copyFileSync(bestSuperset.metaFile, path.join(targetDir, `${slug}.meta.json`));
    }

    autoResolved.push({
      slug,
      fileName: realFileName,
      domain,
      chosenFile: bestSuperset.file,
      chosenRepo: bestSuperset.repo,
      reason: allIdenticalStructure ? 'IDENTICAL_LOGIC_AFTER_NORMALIZATION' : 'SUPERSET_CLEAN_VERSION'
    });
  } else {
    needsVariantMerge.push({
      slug,
      fileName: realFileName,
      domain,
      versionCount: parsedVersions.length,
      diffSummary: parsedVersions.map(v => ({
        file: v.file,
        repo: v.repo,
        lines: v.lineCount,
        props: v.props,
        exports: v.exports,
        isCoupled: v.isCoupled,
        hasProgress: v.hasProgress
      }))
    });
  }
}

const planData = {
  totalConflicts: slugDirs.length,
  autoResolvedCount: autoResolved.length,
  needsVariantMergeCount: needsVariantMerge.length,
  autoResolved,
  needsVariantMerge
};

fs.writeFileSync(PLAN_OUTPUT_PATH, JSON.stringify(planData, null, 2) + '\n', 'utf-8');

console.log(JSON.stringify({
  ok: true,
  totalConflicts: slugDirs.length,
  autoResolvedCount: autoResolved.length,
  needsVariantMergeCount: needsVariantMerge.length,
  needsVariantSlugs: needsVariantMerge.map(n => n.slug)
}, null, 2));
