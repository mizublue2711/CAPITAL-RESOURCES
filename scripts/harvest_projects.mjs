#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

// 1. Cấu hình đường dẫn và hằng số
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PROJECTS_ROOT = path.resolve(ROOT_DIR, '..');
const REPORT_PATH = path.join(ROOT_DIR, 'harvest-report.json');

const IS_COMMIT = process.argv.includes('--commit');
const MODE = IS_COMMIT ? 'COMMIT' : 'DRY_RUN';

const IGNORED_DIR_NAMES = new Set([
  'CAPITAL-RESOURCES',
  'node_modules',
  '.git',
  'dist',
  'build',
  '.next',
  '_capital',
  'output',
  'cutouts'
]);

// 2. Bộ lọc bảo vệ Brand IP (Zero Brand IP)
const BRAND_IP_PATTERN = /(puffy|cosrx|gsshop|meritz|crabit|cloud_mattress|lux_mattress|royal_mattress)/i;
const FORBIDDEN_FILENAMES = new Set([
  'model_task_contract.json',
  'data-contracts.json',
  'showcase_manifest.json'
]);

function normalizePath(p) {
  return p.split(path.sep).join('/');
}

function isForbiddenBrandIP(fullPath, fileName) {
  if (FORBIDDEN_FILENAMES.has(fileName)) return true;
  const normalized = normalizePath(fullPath);
  if (normalized.includes('src/data/projects/')) return true;
  if (BRAND_IP_PATTERN.test(normalized)) return true;
  return false;
}

// 3. Tiêu chí phân loại file và phát hiện coupling
const TOPOLOGY_FILENAME_REGEX = /^FEFCO_.*\.json$/i;
const MOTION_KEYWORDS = ['framer-motion', 'motion/react', 'useTransform', 'MotionValue', 'useCurrentFrame'];
const THREE_D_KEYWORDS = ['@react-three/fiber', 'three', 'shaderMaterial', '<mesh', '<group', 'DynamicBoxEngine'];

function detectCoupling(content) {
  const reasons = [];
  if (/\.\.\/\.\.\//.test(content)) reasons.push('DEEP_RELATIVE_IMPORT_DETECTED');
  if (/['"]data\//.test(content)) reasons.push('DATA_DIR_IMPORT_DETECTED');
  if (/['"]scenes\//.test(content)) reasons.push('SCENES_DIR_IMPORT_DETECTED');
  if (/['"]context\//.test(content)) reasons.push('CONTEXT_DIR_IMPORT_DETECTED');
  if (/\bgsap\b/i.test(content)) reasons.push('GSAP_DETECTED');
  return { coupled: reasons.length > 0, reasons };
}

function classifyFile(fileName, content) {
  if (fileName.endsWith('.json')) {
    if (TOPOLOGY_FILENAME_REGEX.test(fileName) || content.includes('foldSequencePriority')) {
      return { domain: 'topologies', category: 'packaging' };
    }
    return null;
  }
  if (fileName.endsWith('.tsx') || fileName.endsWith('.ts')) {
    if (
      fileName.endsWith('.d.ts') ||
      fileName === 'index.ts' ||
      fileName === 'index.tsx' ||
      fileName === 'registry.ts' ||
      fileName === 'registry.tsx'
    ) {
      return null;
    }
    for (const kw of THREE_D_KEYWORDS) {
      if (content.includes(kw)) return { domain: '3d', category: 'general' };
    }
    for (const kw of MOTION_KEYWORDS) {
      if (content.includes(kw)) return { domain: 'motion', category: 'general' };
    }
  }
  return null;
}

// 4. Thu thập toàn bộ file từ các repo trong PROJECTS_ROOT
const fileMapByFileName = new Map();
let scannedReposCount = 0;
let skippedBrandIpCount = 0;

function walkDir(dir, repoName) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    if (entry.name.startsWith('.') && entry.name !== '.env') {
      if (entry.isDirectory()) continue;
    }

    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      if (IGNORED_DIR_NAMES.has(entry.name)) continue;
      if (isForbiddenBrandIP(fullPath, entry.name)) {
        skippedBrandIpCount++;
        continue;
      }
      walkDir(fullPath, repoName);
    } else if (entry.isFile()) {
      const fileName = entry.name;
      if (isForbiddenBrandIP(fullPath, fileName)) {
        skippedBrandIpCount++;
        continue;
      }

      const ext = path.extname(fileName);
      if (!['.tsx', '.ts', '.json'].includes(ext)) continue;

      let rawContent;
      try {
        rawContent = fs.readFileSync(fullPath, 'utf-8');
      } catch {
        continue;
      }

      const normalizedContent = rawContent.replace(/\r\n/g, '\n').trim();
      const classification = classifyFile(fileName, normalizedContent);
      if (!classification) continue;

      const { coupled, reasons: coupledReasons } = detectCoupling(normalizedContent);
      const sha256 = crypto.createHash('sha256').update(normalizedContent, 'utf-8').digest('hex');
      const shortHash = sha256.slice(0, 8);

      const companionMetaPath = path.join(dir, `${path.basename(fileName, ext)}.meta.json`);
      const hasCompanionMeta = fs.existsSync(companionMetaPath);

      if (!fileMapByFileName.has(fileName)) {
        fileMapByFileName.set(fileName, new Map());
      }
      const versionsMap = fileMapByFileName.get(fileName);

      if (!versionsMap.has(sha256)) {
        versionsMap.set(sha256, {
          sha256,
          shortHash,
          fileName,
          slug: path.basename(fileName, ext),
          domain: classification.domain,
          category: classification.category,
          coupled,
          coupledReasons,
          content: normalizedContent,
          instances: []
        });
      }

      const versionRecord = versionsMap.get(sha256);
      versionRecord.instances.push({
        repo: repoName,
        sourcePath: fullPath,
        relPathFromProjects: normalizePath(path.relative(PROJECTS_ROOT, fullPath)),
        hasCompanionMeta,
        companionMetaPath: hasCompanionMeta ? companionMetaPath : null
      });
    }
  }
}
// Bắt đầu duyệt danh sách thư mục con trong PROJECTS_ROOT
let topEntries = [];
try {
  topEntries = fs.readdirSync(PROJECTS_ROOT, { withFileTypes: true });
} catch (err) {
  console.error(`[ERROR] Không thể đọc thư mục PROJECTS_ROOT: ${err.message}`);
  process.exit(1);
}

for (const entry of topEntries) {
  if (!entry.isDirectory()) continue;
  if (IGNORED_DIR_NAMES.has(entry.name)) continue;
  if (entry.name.startsWith('.')) continue;

  const repoPath = path.join(PROJECTS_ROOT, entry.name);
  if (isForbiddenBrandIP(repoPath, entry.name)) {
    skippedBrandIpCount++;
    continue;
  }

  scannedReposCount++;
  walkDir(repoPath, entry.name);
}

// 5. Phân chia 3 rổ: Green Ready, Yellow Conflicts, Red Coupled
const greenReady = [];
const yellowConflicts = [];
const redCoupled = [];
let copiedFilesCount = 0;

for (const [fileName, versionsMap] of fileMapByFileName.entries()) {
  const versions = Array.from(versionsMap.values());

  if (versions.length > 1) {
    const conflictGroup = {
      fileName,
      slug: versions[0].slug,
      domain: versions[0].domain,
      versionCount: versions.length,
      versions: versions.map(v => ({
        sha256: v.sha256,
        shortHash: v.shortHash,
        coupled: v.coupled,
        coupledReasons: v.coupledReasons,
        repos: Array.from(new Set(v.instances.map(i => i.repo))),
        instances: v.instances.map(i => ({
          repo: i.repo,
          relPath: i.relPathFromProjects
        }))
      }))
    };
    yellowConflicts.push(conflictGroup);

    if (IS_COMMIT) {
      const slugDir = path.join(ROOT_DIR, 'staging_inbox', 'conflicts', conflictGroup.slug);
      fs.mkdirSync(slugDir, { recursive: true });

      for (const v of versions) {
        const firstInstance = v.instances[0];
        const destName = `${firstInstance.repo}_${v.shortHash}_${v.fileName}`;
        const destPath = path.join(slugDir, destName);
        fs.writeFileSync(destPath, v.content, 'utf-8');
        copiedFilesCount++;

        if (firstInstance.hasCompanionMeta && firstInstance.companionMetaPath) {
          const metaDestName = `${firstInstance.repo}_${v.shortHash}_${v.slug}.meta.json`;
          fs.copyFileSync(firstInstance.companionMetaPath, path.join(slugDir, metaDestName));
          copiedFilesCount++;
        }
      }
    }
  } else {
    const v = versions[0];
    const repos = Array.from(new Set(v.instances.map(i => i.repo)));
    const firstInstance = v.instances[0];

    if (v.coupled) {
      redCoupled.push({
        fileName: v.fileName,
        slug: v.slug,
        domain: v.domain,
        category: v.category,
        sha256: v.sha256,
        shortHash: v.shortHash,
        coupledReasons: v.coupledReasons,
        repos,
        instances: v.instances.map(i => ({
          repo: i.repo,
          relPath: i.relPathFromProjects
        }))
      });
    } else {
      const greenItem = {
        fileName: v.fileName,
        slug: v.slug,
        domain: v.domain,
        category: v.category,
        sha256: v.sha256,
        shortHash: v.shortHash,
        repos,
        hasCompanionMeta: firstInstance.hasCompanionMeta,
        instances: v.instances.map(i => ({
          repo: i.repo,
          relPath: i.relPathFromProjects
        }))
      };
      greenReady.push(greenItem);

      if (IS_COMMIT) {
        const targetDir = path.join(ROOT_DIR, 'registry', v.domain, v.category);
        fs.mkdirSync(targetDir, { recursive: true });

        const destPath = path.join(targetDir, v.fileName);
        fs.writeFileSync(destPath, v.content, 'utf-8');
        copiedFilesCount++;

        if (firstInstance.hasCompanionMeta && firstInstance.companionMetaPath) {
          const metaDestPath = path.join(targetDir, `${v.slug}.meta.json`);
          fs.copyFileSync(firstInstance.companionMetaPath, metaDestPath);
          copiedFilesCount++;
        }
      }
    }
  }
}

// Sắp xếp
greenReady.sort((a, b) => a.fileName.localeCompare(b.fileName));
yellowConflicts.sort((a, b) => a.fileName.localeCompare(b.fileName));
redCoupled.sort((a, b) => a.fileName.localeCompare(b.fileName));

// 6. Ghi toàn bộ dữ liệu ra harvest-report.json
const reportData = {
  mode: MODE,
  scannedAt: new Date().toISOString(),
  projectsRoot: PROJECTS_ROOT,
  counts: {
    scannedRepos: scannedReposCount,
    skippedBrandIp: skippedBrandIpCount,
    greenReady: greenReady.length,
    yellowConflicts: yellowConflicts.length,
    redCoupled: redCoupled.length,
    copiedFiles: copiedFilesCount
  },
  greenReady,
  yellowConflicts,
  redCoupled
};

fs.writeFileSync(REPORT_PATH, JSON.stringify(reportData, null, 2) + '\n', 'utf-8');

// Chỉ in ra console một khối JSON tóm tắt số lượng (counts)
const summary = {
  ok: true,
  mode: MODE,
  counts: reportData.counts,
  reportFile: path.relative(ROOT_DIR, REPORT_PATH)
};

console.log(JSON.stringify(summary, null, 2));
