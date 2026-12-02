#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

// 1. Cấu hình đường dẫn và hằng số
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const REGISTRY_DIR = path.join(ROOT_DIR, 'registry');
const MASTER_REGISTRY_PATH = path.join(ROOT_DIR, 'master-registry.json');

const DOMAINS = ['3d', 'motion', 'banner-ui', 'topologies', 'themes'];
const VALID_EXTENSIONS = new Set(['.tsx', '.ts', '.json']);
const UNLOCK_FLAG = '--unlock-token=HUMAN_APPROVED';

const GSAP_USAGE_PATTERN = /(from\s+['"]gsap(?:\/[^'"]*)?['"]|require\(['"]gsap(?:\/[^'"]*)?['"]\)|\bgsap\.)/;
const GSAP_CLEANUP_PATTERN = /(ctx\.revert|\.revert\(|killTweensOf|\.kill\(\))/;
const GLOBAL_DOM_POLLUTION_PATTERN = /trigger:\s*['"](body|html|window)['"]|document\.body/;
const PROGRESS_PROP_PATTERN = /progress\s*[?:]/;

function normalizePath(p) {
  return p.split(path.sep).join('/');
}

function enforceDualTierGsapGuardrail(id, code, meta, entry) {
  const hasGsapUsage = GSAP_USAGE_PATTERN.test(code);

  if (hasGsapUsage) {
    const isTier2 = Boolean(meta && (meta.tier === 'tier-2-kinetic' || meta.motionEngine === 'gsap'));

    if (!isTier2) {
      console.error(`\n🚨 [FORBIDDEN_GSAP_DETECTED]: Linh kiện '${id}' sử dụng GSAP nhưng không khai báo "tier": "tier-2-kinetic" trong .meta.json.`);
      console.error(`👉 Khắc phục: Nếu đây là component timeline/morphing cao cấp, hãy thêm '"tier": "tier-2-kinetic"' vào companion .meta.json và tuân thủ Sandbox Contract.`);
      process.exit(1);
    }

    // KIỂM TRA HỢP ĐỒNG CÁCH LY (THE SANDBOX CONTRACT):
    // 1. Phải có cơ chế giải phóng bộ nhớ (Lifecycle Cleanup)
    const hasCleanup = GSAP_CLEANUP_PATTERN.test(code);
    if (!hasCleanup) {
      console.error(`\n🚨 [UNSANDBOXED_GSAP_DETECTED]: Linh kiện Tier-2 '${id}' thiếu cơ chế dọn dẹp bộ nhớ (Lifecycle Cleanup).`);
      console.error(`👉 Yêu cầu: Bắt buộc sử dụng gsap.context() kèm ctx.revert() hoặc hàm destroy() để chống rò rỉ bộ nhớ.`);
      process.exit(1);
    }

    // 2. Cấm can thiệp DOM toàn cục ngoài phạm vi component
    const touchesGlobalDom = GLOBAL_DOM_POLLUTION_PATTERN.test(code);
    if (touchesGlobalDom) {
      console.error(`\n🚨 [GLOBAL_POLLUTION_DETECTED]: Linh kiện Tier-2 '${id}' can thiệp trực tiếp vào DOM toàn cục (window/body).`);
      console.error(`👉 Yêu cầu: Toàn bộ animation GSAP phải được khoanh vùng bên trong containerSelector của chính component.`);
      process.exit(1);
    }

    // Hợp lệ: Ghi nhận trạng thái vào registry entry
    entry.tier = 'tier-2-kinetic';
    entry.motionEngine = 'gsap';
    entry.sandboxCompliant = true;
  } else {
    // Mặc định cho các component không dùng runtime ngoài
    entry.tier = meta?.tier || 'tier-1-universal';
  }
}

// 2. Đọc master-registry.json hiện tại (nếu có) vào Map để bảo toàn locked và status
const existingMap = new Map();
if (fs.existsSync(MASTER_REGISTRY_PATH)) {
  try {
    const rawContent = fs.readFileSync(MASTER_REGISTRY_PATH, 'utf-8');
    const parsed = JSON.parse(rawContent);
    const existingList = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.items) ? parsed.items : []);
    for (const item of existingList) {
      if (item && item.id) {
        existingMap.set(item.id, item);
      }
    }
  } catch (err) {
    console.warn(`[WARN] Không thể đọc hoặc parse ${MASTER_REGISTRY_PATH}: ${err.message}`);
  }
}

// Hàm quét thư mục đệ quy
function collectFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(fullPath));
    } else if (entry.isFile()) {
      results.push(fullPath);
    }
  }
  return results;
}

const violations = [];
const items = [];
const hasUnlockToken = process.argv.includes(UNLOCK_FLAG);

// 3 & 4. Quét 5 domain trong registry/ và xử lý taxonomy, sha256, guardrails
for (const domain of DOMAINS) {
  const domainDir = path.join(REGISTRY_DIR, domain);
  if (!fs.existsSync(domainDir)) {
    continue;
  }

  // Kiểm tra các thư mục module UAB có companion <folder>.meta.json
  const uabModuleDirs = new Set();
  const domainEntries = fs.readdirSync(domainDir, { withFileTypes: true });
  for (const entry of domainEntries) {
    if (entry.isDirectory()) {
      const subDir = path.join(domainDir, entry.name);
      const metaName = `${entry.name}.meta.json`;
      const metaPath = path.join(subDir, metaName);
      if (fs.existsSync(metaPath)) {
        try {
          const metaData = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
          if (metaData.entry && metaData.entry.script) {
            uabModuleDirs.add(subDir);
            const scriptFile = path.join(subDir, metaData.entry.script);
            const relPath = normalizePath(path.relative(ROOT_DIR, scriptFile));
            const metaRelPath = normalizePath(path.relative(ROOT_DIR, metaPath));
            const id = metaData.id || `${domain}.${entry.name}`;
            const category = metaData.category || 'general';
            const slug = metaData.slug || entry.name;

            const fileBuffer = fs.readFileSync(scriptFile);
            const fileText = fileBuffer.toString('utf-8');
            const sha256 = crypto.createHash('sha256').update(fileBuffer).digest('hex');

            const prevItem = existingMap.get(id);
            const isLocked = prevItem?.locked === true;
            if (isLocked && prevItem.sha256 && prevItem.sha256 !== sha256 && !hasUnlockToken) {
              violations.push({ id, file: relPath, reason: 'LOCKED_PROTOTYPE_MODIFIED', previousSha256: prevItem.sha256, currentSha256: sha256 });
            }

            const hasProgressProp = PROGRESS_PROP_PATTERN.test(fileText);
            const entryObj = {
              id,
              domain,
              category,
              slug,
              file: relPath,
              metaFile: metaRelPath,
              sha256,
              hasProgressProp,
              locked: isLocked,
              status: prevItem?.status ?? 'draft'
            };

            // Rào chắn 1: Dual-Tier GSAP Guardrail
            enforceDualTierGsapGuardrail(id, fileText, metaData, entryObj);

            items.push(entryObj);
          }
        } catch (err) {
          console.warn(`[WARN] Lỗi khi đọc meta ${metaPath}: ${err.message}`);
        }
        }
      }
  }

  const allFiles = collectFiles(domainDir);

  for (const fullPath of allFiles) {
    // Bỏ qua các file bên trong thư mục module UAB đã được xử lý
    let insideUab = false;
    for (const mDir of uabModuleDirs) {
      if (fullPath.startsWith(mDir + path.sep)) {
        insideUab = true;
        break;
      }
    }
    if (insideUab) continue;

    const fileName = path.basename(fullPath);
    const ext = path.extname(fullPath);

    // Bỏ qua các file phụ trợ
    if (fileName.endsWith('.meta.json') || fileName.endsWith('.schema.ts')) {
      continue;
    }

    // Chỉ nhận .tsx, .ts, .json
    if (!VALID_EXTENSIONS.has(ext)) {
      continue;
    }

    // Đường dẫn tương đối từ ROOT_DIR, chuẩn hóa '/'
    const relPath = normalizePath(path.relative(ROOT_DIR, fullPath));
    const parts = relPath.split('/');
    // Cấu trúc dự kiến: parts[0] === 'registry', parts[1] === domain
    // parts[2]: nếu còn phần tử tiếp theo (parts.length > 3) thì là category con, nếu là file thì category = 'general'
    let category = 'general';
    if (parts.length > 3) {
      category = parts[2];
    }

    const slug = path.basename(fullPath, ext);
    const id = `${domain}.${slug}`;

    // Đọc nội dung file
    const fileBuffer = fs.readFileSync(fullPath);
    const fileText = fileBuffer.toString('utf-8');

    // Tính mã băm SHA-256
    const sha256 = crypto.createHash('sha256').update(fileBuffer).digest('hex');

    // 5. Kiểm tra file <slug>.meta.json đi kèm trước khi quét rào chắn
    const companionMetaPath = path.join(path.dirname(fullPath), `${slug}.meta.json`);
    let metaFile = null;
    let companionMeta = null;
    if (fs.existsSync(companionMetaPath)) {
      metaFile = normalizePath(path.relative(ROOT_DIR, companionMetaPath));
      try {
        companionMeta = JSON.parse(fs.readFileSync(companionMetaPath, 'utf-8'));
      } catch (err) {
        console.warn(`[WARN] Lỗi khi đọc companion meta ${companionMetaPath}: ${err.message}`);
      }
    }

    // Rào chắn 2: Prototype Lockdown
    const prevItem = existingMap.get(id);
    const isLocked = prevItem?.locked === true;
    if (isLocked && prevItem.sha256 && prevItem.sha256 !== sha256 && !hasUnlockToken) {
      violations.push({
        id,
        file: relPath,
        reason: 'LOCKED_PROTOTYPE_MODIFIED',
        previousSha256: prevItem.sha256,
        currentSha256: sha256
      });
    }

    // Kiểm tra regex hasProgressProp
    const hasProgressProp = PROGRESS_PROP_PATTERN.test(fileText);

    // Bảo toàn locked và status từ item cũ nếu có
    const locked = isLocked;
    const status = prevItem?.status ?? 'draft';

    const entryObj = {
      id,
      domain,
      category,
      slug,
      file: relPath,
      metaFile,
      sha256,
      hasProgressProp,
      locked,
      status
    };

    // Rào chắn 1: Dual-Tier GSAP Guardrail
    enforceDualTierGsapGuardrail(id, fileText, companionMeta, entryObj);

    items.push(entryObj);
  }
}

// Kiểm tra danh sách violations
if (violations.length > 0) {
  console.error(JSON.stringify({
    ok: false,
    violationsCount: violations.length,
    violations
  }, null, 2));
  process.exit(1);
}

// 6. Sắp xếp mảng items theo id
items.sort((a, b) => a.id.localeCompare(b.id));

// Ghi ra master-registry.json
fs.writeFileSync(MASTER_REGISTRY_PATH, JSON.stringify(items, null, 2) + '\n', 'utf-8');

// Thống kê theo domain và tier
const byDomain = {
  '3d': 0,
  'motion': 0,
  'banner-ui': 0,
  'topologies': 0,
  'themes': 0
};

const byTier = {
  'tier-1-universal': 0,
  'tier-2-kinetic': 0
};

let lockedCount = 0;
for (const it of items) {
  if (byDomain[it.domain] !== undefined) {
    byDomain[it.domain]++;
  }
  if (it.locked) {
    lockedCount++;
  }
  const tierKey = it.tier || 'tier-1-universal';
  if (byTier[tierKey] !== undefined) {
    byTier[tierKey]++;
  } else {
    byTier[tierKey] = 1;
  }
}

// In kết quả tóm tắt dạng JSON gọn ra console
const summary = {
  ok: true,
  total: items.length,
  byDomain,
  byTier,
  lockedCount,
  output: path.relative(ROOT_DIR, MASTER_REGISTRY_PATH)
};

console.log(JSON.stringify(summary, null, 2));
