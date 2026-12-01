#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// 1. Định vị kho trung tâm SSOT và thư mục làm việc của dự án con
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CAPITAL_ROOT = path.resolve(__dirname, '..');
const MASTER_REGISTRY_PATH = path.join(CAPITAL_ROOT, 'master-registry.json');
const TARGET_CWD = process.cwd();
const LOCK_FILE_PATH = path.join(TARGET_CWD, '.capital-lock.json');

function computeSha256(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function normalizePath(p) {
  return p.split(path.sep).join('/');
}

// 2. Định nghĩa cấu hình 8 Adapter
const ADAPTER_CONFIGS = {
  'ssot': {
    resolveDir: (domain) => (domain === 'motion' ? 'src/components/motion/capital' : 'src/components/3d/capital'),
    instruction: 'Bọc React.lazy vào src/core/registry.ts và thêm key vào Zod Enum.'
  },
  'remotion-5tier': {
    resolveDir: (domain) => (domain === 'motion' ? 'src/components/motion' : 'src/components/props-3d'),
    instruction: 'Import tĩnh (cấm React.lazy) vào Barrel index.ts và thêm vào universalMotionSchema.'
  },
  'banner': {
    resolveDir: (domain) => `src/sub_assemblies/${domain}`,
    instruction: 'Trích xuất getBoundingClientRect() và đồng bộ SHA-256 vào manifest.'
  },
  'showcase': {
    resolveDir: (domain) => `src/components/lego/${domain}`,
    instruction: 'Gắn capitalId vào mảng Lego trong src/data/projects/[slug].ts.'
  },
  'puffy-lego': {
    resolveDir: (domain) => `src/components/lego_engines/${domain}`,
    instruction: 'Nối PBR Slot nội bộ và cấm chạm vào 3 mẫu nệm Frozen.'
  },
  'cavp': {
    resolveDir: (domain) => (domain === 'topologies' ? 'src/config/topologies' : 'webapp/src/components/3d/capital'),
    instruction: 'Dùng Plug-and-Play Slot trỏ tới webapp/public/textures/.'
  },
  'atomic-agent': {
    resolveDir: (domain) => `src/components/capital/${domain}`,
    instruction: 'Cập nhật AGENTS.md, dùng CSS Variables Token và commit nguyên tử cùng Context/App.'
  },
  'raw': {
    resolveDir: (domain) => `src/components/capital/${domain}`,
    instruction: 'Sử dụng trực tiếp linh kiện độc lập đã chép.'
  }
};

// 3. Đọc master-registry.json
function loadMasterRegistry() {
  if (!fs.existsSync(MASTER_REGISTRY_PATH)) {
    console.error(JSON.stringify({
      ok: false,
      error: 'MASTER_REGISTRY_NOT_FOUND',
      path: MASTER_REGISTRY_PATH,
      hint: 'Hãy chạy `npm run sync` tại CAPITAL-RESOURCES trước.'
    }, null, 2));
    process.exit(1);
  }

  try {
    const raw = fs.readFileSync(MASTER_REGISTRY_PATH, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : (Array.isArray(parsed.items) ? parsed.items : []);
  } catch (err) {
    console.error(JSON.stringify({
      ok: false,
      error: 'INVALID_MASTER_REGISTRY',
      message: err.message
    }, null, 2));
    process.exit(1);
  }
}

// 4. Xử lý lệnh `list`
function handleList(registry) {
  const items = registry.map(item => ({
    id: item.id,
    domain: item.domain,
    hasProgressProp: Boolean(item.hasProgressProp),
    hasMeta: Boolean(item.metaFile),
    locked: Boolean(item.locked)
  }));

  console.log(JSON.stringify({
    ok: true,
    total: items.length,
    items
  }, null, 2));
}

// 5. Đọc và ghi .capital-lock.json tại dự án con
function loadLockFile() {
  if (!fs.existsSync(LOCK_FILE_PATH)) {
    return { version: '1.0.0', items: {} };
  }
  try {
    const raw = fs.readFileSync(LOCK_FILE_PATH, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return { version: '1.0.0', items: {} };
  }
}

function saveLockFile(lockData) {
  fs.writeFileSync(LOCK_FILE_PATH, JSON.stringify(lockData, null, 2) + '\n', 'utf-8');
}

// 6. Xử lý lệnh `add`
function handleAdd(registry, targetQuery, options) {
  if (!targetQuery) {
    console.error(JSON.stringify({
      ok: false,
      error: 'MISSING_TARGET_ARGUMENT',
      usage: 'node pull_capital.mjs add <id-hoac-slug> [--adapter=<name>] [--force] [--verify-tsc]'
    }, null, 2));
    process.exit(1);
  }

  // Tìm theo id hoặc slug
  let targetItem = registry.find(i => i.id === targetQuery);
  if (!targetItem) {
    const slugMatches = registry.filter(i => i.slug === targetQuery);
    if (slugMatches.length === 1) {
      targetItem = slugMatches[0];
    } else if (slugMatches.length > 1) {
      console.error(JSON.stringify({
        ok: false,
        error: 'AMBIGUOUS_SLUG',
        slug: targetQuery,
        candidates: slugMatches.map(m => m.id),
        hint: 'Trùng slug ở nhiều domain, vui lòng chỉ định rõ id (ví dụ: 3d.' + targetQuery + ')'
      }, null, 2));
      process.exit(1);
    }
  }

  if (!targetItem) {
    console.error(JSON.stringify({
      ok: false,
      error: 'COMPONENT_NOT_FOUND',
      query: targetQuery
    }, null, 2));
    process.exit(1);
  }

  const adapterKey = options.adapter || 'raw';
  const adapterConfig = ADAPTER_CONFIGS[adapterKey];
  if (!adapterConfig) {
    console.error(JSON.stringify({
      ok: false,
      error: 'UNSUPPORTED_ADAPTER',
      adapter: adapterKey,
      supportedAdapters: Object.keys(ADAPTER_CONFIGS)
    }, null, 2));
    process.exit(1);
  }

  const relTargetDir = adapterConfig.resolveDir(targetItem.domain);
  const targetDir = path.resolve(TARGET_CWD, relTargetDir);
  const srcFilePath = path.resolve(CAPITAL_ROOT, targetItem.file);
  const fileName = path.basename(srcFilePath);
  const destFilePath = path.join(targetDir, fileName);

  if (!fs.existsSync(srcFilePath)) {
    console.error(JSON.stringify({
      ok: false,
      error: 'SOURCE_FILE_MISSING_ON_CAPITAL',
      path: srcFilePath
    }, null, 2));
    process.exit(1);
  }

  const lockData = loadLockFile();
  if (!lockData.items) lockData.items = {};



  // Kiểm tra xem linh kiện có phải là thư mục UAB module không
  const isUabModule = targetItem.metaFile && targetItem.file.includes(`/${targetItem.slug}/`);
  const effectiveTargetDir = isUabModule ? path.join(targetDir, targetItem.slug) : targetDir;
  const effectiveDestFilePath = isUabModule ? path.join(effectiveTargetDir, fileName) : destFilePath;

  // Checksum Parity: Kiểm tra xem file đã tồn tại và bị sửa riêng chưa
  if (fs.existsSync(effectiveDestFilePath) && !options.force) {
    const currentSha256 = computeSha256(effectiveDestFilePath);
    const lockEntry = lockData.items[targetItem.id];

    if (!lockEntry || currentSha256 !== lockEntry.sha256) {
      console.error(JSON.stringify({
        ok: false,
        status: 'blocked',
        reason: 'LOCAL_MODIFICATION_DETECTED',
        id: targetItem.id,
        destFile: normalizePath(path.relative(TARGET_CWD, effectiveDestFilePath)),
        expectedSha256: lockEntry ? lockEntry.sha256 : null,
        actualSha256: currentSha256,
        hint: 'Linh kiện tại dự án con đã bị sửa đổi cục bộ. Dùng cờ --force nếu muốn ghi đè.'
      }, null, 2));
      process.exit(1);
    }
  }

  // Zero-Symlink: Sao chép vật lý thực thể
  fs.mkdirSync(effectiveTargetDir, { recursive: true });

  if (isUabModule) {
    // Sao chép toàn bộ các tệp trong thư mục UAB module
    const srcDir = path.dirname(srcFilePath);
    const uabFiles = fs.readdirSync(srcDir);
    for (const uFile of uabFiles) {
      const sF = path.join(srcDir, uFile);
      const dF = path.join(effectiveTargetDir, uFile);
      if (fs.statSync(sF).isFile()) {
        fs.copyFileSync(sF, dF);
      }
    }
  } else {
    fs.copyFileSync(srcFilePath, effectiveDestFilePath);
    if (targetItem.metaFile) {
      const srcMetaPath = path.resolve(CAPITAL_ROOT, targetItem.metaFile);
      if (fs.existsSync(srcMetaPath)) {
        const metaFileName = path.basename(srcMetaPath);
        const destMetaPath = path.join(effectiveTargetDir, metaFileName);
        fs.copyFileSync(srcMetaPath, destMetaPath);
      }
    }
  }

  const copiedMetaPath = targetItem.metaFile
    ? normalizePath(path.relative(TARGET_CWD, path.join(effectiveTargetDir, path.basename(targetItem.metaFile))))
    : null;

  // Cập nhật .capital-lock.json
  const finalSha256 = computeSha256(effectiveDestFilePath);
  lockData.items[targetItem.id] = {
    id: targetItem.id,
    domain: targetItem.domain,
    slug: targetItem.slug,
    adapter: adapterKey,
    file: normalizePath(path.relative(TARGET_CWD, effectiveDestFilePath)),
    installedPath: normalizePath(path.relative(TARGET_CWD, isUabModule ? effectiveTargetDir : effectiveDestFilePath)),
    metaFile: copiedMetaPath,
    sha256: finalSha256,
    updatedAt: new Date().toISOString()
  };
  saveLockFile(lockData);

  // Kiểm tra --verify-tsc nếu có yêu cầu
  let tscVerify = null;
  if (options.verifyTsc) {
    const tscResult = spawnSync('npx', ['tsc', '--noEmit'], {
      cwd: TARGET_CWD,
      shell: true,
      encoding: 'utf-8'
    });
    tscVerify = {
      status: tscResult.status === 0 ? 'pass' : 'fail',
      exitCode: tscResult.status,
      output: (tscResult.stdout || tscResult.stderr || '').trim().slice(0, 500)
    };
  }

  const result = {
    ok: true,
    status: 'synced',
    id: targetItem.id,
    domain: targetItem.domain,
    adapter: adapterKey,
    file: normalizePath(path.relative(TARGET_CWD, effectiveDestFilePath)),
    installedPath: normalizePath(path.relative(TARGET_CWD, isUabModule ? effectiveTargetDir : effectiveDestFilePath)),
    metaFile: copiedMetaPath,
    sha256: finalSha256,
    agentInstruction: adapterConfig.instruction,
    lockFile: normalizePath(path.relative(TARGET_CWD, LOCK_FILE_PATH))
  };

  if (tscVerify) {
    result.tscVerify = tscVerify;
  }

  console.log(JSON.stringify(result, null, 2));
}

// 7. Phân tích tham số CLI qua process.argv.slice(2)
const rawArgs = process.argv.slice(2);
const command = rawArgs[0];
const targetQuery = rawArgs[1];

if (!command || !['list', 'add'].includes(command)) {
  console.error(JSON.stringify({
    ok: false,
    error: 'INVALID_COMMAND',
    usage: [
      'node scripts/pull_capital.mjs list',
      'node scripts/pull_capital.mjs add <id-hoac-slug> [--adapter=<name>] [--force] [--verify-tsc]'
    ]
  }, null, 2));
  process.exit(1);
}

const registry = loadMasterRegistry();

if (command === 'list') {
  handleList(registry);
} else if (command === 'add') {
  const options = {
    adapter: 'raw',
    force: false,
    verifyTsc: false
  };

  for (const arg of rawArgs.slice(2)) {
    if (arg.startsWith('--adapter=')) {
      options.adapter = arg.split('=')[1];
    } else if (arg === '--force') {
      options.force = true;
    } else if (arg === '--verify-tsc') {
      options.verifyTsc = true;
    }
  }

  handleAdd(registry, targetQuery, options);
}
