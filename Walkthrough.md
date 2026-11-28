# BÁO CÁO TOÀN DIỆN QUÁ TRÌNH THIẾT LẬP KHO SSOT (CAPITAL-RESOURCES)

> **Repository:** `@capital/resources`  
> **Remote:** `https://github.com/mizublue2711/CAPITAL-RESOURCES.git`  
> **Mục tiêu:** Thiết lập Kho Trung Tâm SSOT cho các linh kiện 3D, Motion, Topology, và UI Sub-assemblies tuân thủ 5 Nguyên tắc Hiến pháp (Zero Brand IP, Zero GSAP, Zero Symlink, Prototype Lockdown, Branch & Verification).

---

## 1. TỔNG QUAN HỆ THỐNG KHO SSOT

Kho trung tâm `CAPITAL-RESOURCES` được xây dựng để trở thành "nguồn chân lý duy nhất" (Single Source of Truth - SSOT) cho toàn bộ hệ sinh thái dự án (gồm 9 repositories trong `/Users/macbookpro/PROJECTS`), giải quyết triệt để các vấn đề:
1. **Phân mảnh mã nguồn:** Nhiều phiên bản linh kiện trôi nổi giữa các dự án (Remotion, Vite Web, Auto Banner...).
2. **Nhiễm bẩn Brand IP:** Dính dữ liệu thương hiệu khách hàng (Puffy, Cosrx, GS Shop, Meritz, Crabit...).
3. **Phụ thuộc độc hại:** Sử dụng thư viện bị cấm (GSAP) hoặc import nội bộ sâu (`../../`, `data/`, `scenes/`, `context/`).

### Cấu trúc thư mục kho chuẩn:
```
CAPITAL-RESOURCES/
├── AGENT.md                        # Hiến pháp ranh giới cho AI Worker & Cline
├── master-registry.json            # Sổ cái trung tâm SSOT (Taxonomy -> SHA-256 + Locked)
├── harvest-report.json             # Báo cáo quét tự động các repo con
├── config/schemas/
│   └── master-registry.schema.json # JSON Schema kiểm định Draft-7
├── registry/                       # Kho linh kiện sạch vật lý
│   ├── 3d/                         # 36 linh kiện Three.js, Shaders & Canvas Textures
│   ├── motion/                     # 82 linh kiện Framer Motion & Remotion Video Rigs
│   ├── topologies/                 # 3 đồ thị bao bì FEFCO & Schema
│   ├── banner-ui/                  # (Sẵn sàng mở rộng)
│   └── themes/                     # (Sẵn sàng mở rộng)
├── staging_inbox/                  # Vùng đệm xử lý xung đột
│   ├── conflicts/                  # Phân loại file trùng tên khác SHA-256
│   └── conflict-plan.json          # Báo cáo phân tích xung đột tự động
├── scripts/                        # Bộ 4 công cụ tự động hóa Node.js ESM thuần
│   ├── sync_capital.mjs            # Quét Taxonomy -> SHA-256 -> Ghi master-registry.json
│   ├── harvest_projects.mjs        # Quét gom linh kiện từ 9 repo dự án
│   ├── pull_capital.mjs            # Phân phối linh kiện xuống 8 kiểu dự án (Zero-Symlink)
│   └── resolve_conflicts.mjs       # Phân tích xung đột (Auto Superset vs Variant Merge)
└── package.json
```

---

## 2. BỘ CÔNG CỤ TỰ ĐỘNG HÓA THUẦN NODE.JS ESM (`scripts/`)

### 2.1. `scripts/sync_capital.mjs` (Đồng bộ Taxonomy & Kiểm định Guardrails)
- **Cơ chế:**
  1. Đọc `master-registry.json` cũ vào `Map` theo `id` để bảo toàn trạng thái `locked` và `status`.
  2. Quét đệ quy 5 domain: `3d`, `motion`, `banner-ui`, `topologies`, `themes`. Bỏ qua các file phụ trợ (`.meta.json`, `.schema.ts`).
  3. Bóc tách Taxonomy chuẩn xác: `domain = parts[1]`, `category = parts.length > 3 ? parts[2] : 'general'`, `slug`, và `id = "${domain}.${slug}"`.
  4. Tính mã băm `sha256` trên buffer file.
  5. **Rào chắn 1 (Zero GSAP):** Quét regex cấm GSAP. Nếu phát hiện -> đẩy lỗi `FORBIDDEN_GSAP_DETECTED` và `process.exit(1)`.
  6. **Rào chắn 2 (Prototype Lockdown):** Nếu item có `locked === true` mà mã SHA-256 bị thay đổi và không có cờ `--unlock-token=HUMAN_APPROVED` -> đẩy lỗi `LOCKED_PROTOTYPE_MODIFIED` và `process.exit(1)`.
  7. Tự động liên kết companion metadata `<slug>.meta.json` nếu có và kiểm tra cờ `hasProgressProp = /progress\s*[?:]/.test(code)`.
  8. Sắp xếp danh mục theo `id` alphabet và xuất tóm tắt JSON gọn ra console.

### 2.2. `scripts/harvest_projects.mjs` (Thu hoạch & Gom kho từ các dự án con)
- **Cơ chế an toàn:** Mặc định chạy `DRY_RUN` (chỉ xuất báo cáo, `copiedFiles: 0`), chỉ copy file vật lý khi có cờ `--commit`.
- **Bộ lọc Brand IP:** Loại bỏ hoàn toàn đường dẫn khớp `src/data/projects/`, các hợp đồng nhãn hàng (`model_task_contract.json`, `data-contracts.json`, `showcase_manifest.json`), và regex `/(puffy|cosrx|gsshop|meritz|crabit|cloud_mattress|lux_mattress|royal_mattress)/i`.
- **Phân loại 3 Rổ:**
  - **Rổ Xanh (`greenReady`):** Linh kiện có duy nhất 1 mã hash trên toàn bộ các repo và `coupled === false` -> Chép thẳng vào `registry/<domain>/<category>/`.
  - **Rổ Vàng (`yellowConflicts`):** Trùng tên nhưng có từ 2 mã hash khác nhau trở lên -> Chép các phiên bản vào `staging_inbox/conflicts/<slug>/<repo>_<shortHash>_<file>` để chờ gộp.
  - **Rổ Đỏ (`redCoupled`):** Dính coupling sâu (`../../`, `data/`, `scenes/`, `context/`) hoặc dính GSAP -> Ghi nhận vào báo cáo để xử lý thủ công.


### 2.3. `scripts/pull_capital.mjs` (Phân phối linh kiện xuống các dự án con)
- **Định vị SSOT tuyệt đối:** Dùng `import.meta.url` để luôn trỏ về `CAPITAL-RESOURCES`, dù AI Worker đang đứng ở bất kỳ thư mục con nào (`process.cwd()`).
- **Hỗ trợ 2 lệnh CLI:**
  - `node pull_capital.mjs list`: Trả về danh sách tóm tắt (`id`, `domain`, `hasProgressProp`, `hasMeta`, `locked`).
  - `node pull_capital.mjs add <id-hoac-slug> [--adapter=<name>] [--force] [--verify-tsc]`
- **8 Adapter kiến trúc:**
  - `ssot` -> `src/components/3d/capital` (hoặc `motion/capital`). Nhắc: Bọc `React.lazy` vào `src/core/registry.ts`.
  - `remotion-5tier` -> `src/components/props-3d` (hoặc `motion`). Nhắc: Import tĩnh vào Barrel `index.ts`.
  - `banner` -> `src/sub_assemblies/<domain>`. Nhắc: Trích xuất `getBoundingClientRect()`.
  - `showcase` -> `src/components/lego/<domain>`. Nhắc: Gắn `capitalId` vào mảng Lego trong `[slug].ts`.
  - `puffy-lego` -> `src/components/lego_engines/<domain>`. Nhắc: Nối PBR Slot nội bộ.
  - `cavp` -> `topologies` vào `src/config/topologies`, còn lại vào `webapp/src/components/3d/capital`.
  - `atomic-agent` -> `src/components/capital/<domain>`. Nhắc: Cập nhật `AGENTS.md` và commit nguyên tử.
  - `raw` (mặc định) -> `src/components/capital/<domain>`.
- **Checksum Parity & Zero-Symlink:**
  - Kiểm tra `.capital-lock.json` tại dự án con. Nếu file đã bị sửa đổi cục bộ mà không có cờ `--force`, lập tức chặn (`status: 'blocked'`, `process.exit(1)`).
  - Sao chép file vật lý độc lập (`fs.copyFileSync`, cấm symlink), chép kèm `.meta.json` nếu có.
  - Tự động chạy `npx tsc --noEmit` nếu có cờ `--verify-tsc`.

### 2.4. `scripts/resolve_conflicts.mjs` (Phân tích xung đột & Tự động gộp)
- Phân tích mã nguồn các phiên bản trong `staging_inbox/conflicts/`:
  - **Mức 1 (`RESOLVED_AUTO`):** Tự động chọn bản ưu việt nhất (superset props/exports + không coupling + không GSAP) chép vào `registry/`.
  - **Mức 2 (`NEEDS_VARIANT_MERGE`):** Trích xuất diff summary (dòng code, props, coupling reasons) vào `staging_inbox/conflict-plan.json`.

---

## 3. QUÁ TRÌNH THỰC THI 2 PHA (HARVEST & CONFLICT RESOLUTION)

### Pha 1: Thu hoạch 102 linh kiện sạch & Phân loại xung đột
1. Tạo branch mới `feat/initial-harvest`.
2. Chạy `node scripts/harvest_projects.mjs --commit`:
   - Quét 9 repo dự án, bỏ qua 79 thư mục/tập tin nhiễm Brand IP.
   - Nhập kho trước **102 linh kiện `greenReady`**.
   - Chuyển **19 nhóm xung đột** vào `staging_inbox/conflicts/`.
3. Chạy `node scripts/resolve_conflicts.mjs`:
   - Đã tự động giải quyết **4 nhóm `RESOLVED_AUTO`**:
     - `3d.DataVectorArcsModule`
     - `3d.InvertedSubStructureModule`
     - `motion.MarqueeTicker`
     - `motion.StudyGearConvergenceScene`
   - Đưa **15 nhóm** còn lại vào diện `NEEDS_VARIANT_MERGE`.

### Pha 2: Hợp nhất thông minh 15 nhóm theo từng lô (Max 3 nhóm/lần)
- **Lô 1 (`constants`, `proceduralTextures`, `PropPhoneScreenUI`):**
  - `constants.ts`: Gộp hằng số Presentation Engine và Monolith 3D thành bản thống nhất tại `registry/3d/general/constants.ts`.
  - `proceduralTextures.ts`: Hợp nhất `ProceduralTextureManager` và 13 hàm canvas texture generator tại `registry/3d/general/proceduralTextures.ts`.
  - `PropPhoneScreenUI.tsx`: Hợp nhất khung viền 3D (`variant: 'chassis'`) và màn hình feed (`variant: 'feed'`) có hỗ trợ `progress` và `scrollOffset`.
- **Lô 2, 3 & 4 (9 component HUD / Motion Backgrounds):**
  - Gồm: `AnomalousNoiseField`, `CyberpunkMatrixBg`, `HolographicBlueprintBg`, `HyperdriveGridBg`, `IsometricGridBg`, `ParticleTunnelBg`, `QuantumWaveformBg`, `SwissGridHUD`, `VolumetricFogHUD`.
  - Gỡ bỏ import tương đối `../../types/presets`, tích hợp interface `BasePresetProps` nội tại độc lập, hỗ trợ prop chuẩn `progress?: number` (0..1) và fallback mượt mà giữa môi trường Remotion và Web thông thường.
- **Lô 5 (3 component Sequence Stage):**
  - Gồm: `Seq2_ClassroomHandover`, `Seq6_FintechCelebration`, `MasterCompositeScene`.

---

## 4. KÍCH HOẠT PROTOTYPE LOCKDOWN & CHỐT SỔ SSOT

### Khóa cứng 5 linh kiện nền tảng cốt lõi (`locked: true`, `status: "approved"`):
1. `3d.constants` (`registry/3d/general/constants.ts`)
2. `3d.proceduralTextures` (`registry/3d/general/proceduralTextures.ts`)
3. `topologies.box_topology.schema` (`registry/topologies/packaging/box_topology.schema.json`)
4. `topologies.FEFCO_0201_RSC` (`registry/topologies/packaging/FEFCO_0201_RSC.json`)
5. `topologies.FEFCO_0215_TUCK` (`registry/topologies/packaging/FEFCO_0215_TUCK.json`)

### Kết quả đồng bộ `npm run sync`:
```json
{
  "ok": true,
  "total": 121,
  "byDomain": {
    "3d": 36,
    "motion": 82,
    "banner-ui": 0,
    "topologies": 3,
    "themes": 0
  },
  "lockedCount": 5,
  "output": "master-registry.json"
}
```

---

## 5. ĐÓNG BĂNG GIT & ĐỒNG BỘ REMOTE GITHUB

1. **Commit trên nhánh `feat/initial-harvest`:**
   - Commit hash: `4854d9c`
   - Thông điệp: `feat(capital): initial SSOT vault with 121 standardized 3d, motion & topology blocks`
   - Chi tiết: 132 files changed, 47,298 insertions(+).
2. **Merge vào nhánh `main`:**
   - Đồng bộ trỏ `main` vào cùng commit `4854d9c`.
3. **Cấu hình Remote & Push lên GitHub:**
   - Remote origin: `https://github.com/mizublue2711/CAPITAL-RESOURCES.git`
   - Đã push thành công cả nhánh `main` và `feat/initial-harvest` lên GitHub remote.
   - Working tree local và remote hoàn toàn đồng bộ, sạch sẽ 100%.

---

## 6. HƯỚNG DẪN SỬ DỤNG DÀNH CHO AI WORKER TẠI DỰ ÁN CON

Đứng từ bất kỳ repo dự án nào trong `/Users/macbookpro/PROJECTS/<ten-du-an>`:

```bash
# 1. Tra cứu danh mục linh kiện trong kho SSOT
node /Users/macbookpro/PROJECTS/CAPITAL-RESOURCES/scripts/pull_capital.mjs list

# 2. Kéo linh kiện theo đúng chuẩn kiến trúc của dự án
node /Users/macbookpro/PROJECTS/CAPITAL-RESOURCES/scripts/pull_capital.mjs add <id-hoac-slug> --adapter=<ssot|remotion-5tier|banner|showcase|puffy-lego|cavp|atomic-agent|raw>

# 3. Kéo đè khi có sửa đổi cục bộ (bỏ qua Checksum Parity)
node /Users/macbookpro/PROJECTS/CAPITAL-RESOURCES/scripts/pull_capital.mjs add <id-hoac-slug> --adapter=ssot --force

# 4. Kéo và tự động kiểm định TypeScript tại dự án con
node /Users/macbookpro/PROJECTS/CAPITAL-RESOURCES/scripts/pull_capital.mjs add <id-hoac-slug> --adapter=ssot --verify-tsc
```

  - Khử toàn bộ Brand IP (đổi tên các thành phần `Crabit` thành linh kiện Fintech/Mascot generic), gỡ bỏ phụ thuộc nội bộ sâu, hỗ trợ `progress` driver và chuyển động Remotion Spring 3D độc lập.
