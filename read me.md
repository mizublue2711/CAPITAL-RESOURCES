/Users/macbookpro/PROJECTS/CAPITAL-RESOURCES/
├── AGENT.md                        ← Hiến pháp khóa chặt ranh giới cho bé An / Cline
├── master-registry.json            ← Sổ cái trung tâm SSOT (SHA-256 + Locked + Meta)
├── config/schemas/                 ← Khuôn kiểm định JSON Schema Draft-7
│   └── master-registry.schema.json
├── registry/                       ← Kho Linh Kiện Sạch (Zero Brand IP, Zero GSAP)
│   ├── 3d/                         ← Khối Three.js/Shader .tsx + .meta.json (6-File Slot)
│   ├── motion/                     ← Khối Framer Motion (MotionValue) + SVG Rig .tsx
│   ├── banner-ui/                  ← Sub-assembly UI (Badges, Ribbons, Headlines)
│   ├── topologies/                 ← Đồ thị gập hộp chuẩn quốc tế (FEFCO_*.json)
│   └── themes/                     ← Design Tokens & Icon Rules (Brutalism, Luxury...)
├── staging_inbox/                  ← Vùng đệm hứng file trùng tên khác mã Hash (Rổ Vàng)
└── scripts/                        ← Bộ 3 công cụ tự động hóa thuần Node.js (.mjs)
    ├── sync_capital.mjs            ← Quét Taxonomy -> Băm SHA-256 -> Xuất master-registry.json
    ├── harvest_projects.mjs        ← Quét sạch /Users/macbookpro/PROJECTS gom đồ về kho
    └── pull_capital.mjs            ← Phân phối linh kiện xuống 8 kiểu dự án (Zero-Symlink)
