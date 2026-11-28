# HIẾN PHÁP KHO SSOT (CAPITAL-RESOURCES)

## Năm nguyên tắc bất khả xâm phạm
1. **Zero Brand IP:** Cấm lưu dữ liệu khách hàng Puffy, COSRX, GS Shop, Meritz, Crabit, GPS VibePath hoặc dữ liệu EAN-13.
2. **Zero GSAP:** Cấm sử dụng GSAP. Mọi chuyển động phải được điều khiển qua biến `progress` trong khoảng `0` đến `1` hoặc Framer Motion `MotionValue` để dùng chung cho Vite Web và Remotion.
3. **Zero Symlink:** Chỉ phân phối bằng cách sao chép thành file vật lý độc lập; cấm tạo symlink.
4. **Prototype Lockdown:** Cấm sửa hoặc ghi đè mục có `"locked": true`, trừ khi có cờ `--unlock-token=HUMAN_APPROVED`.
5. **Branch và kiểm định:** Luôn tạo branch riêng và chạy `npx tsc --noEmit`, bảo đảm không có lỗi trước khi hoàn tất.

## 2. LỆNH DÀNH CHO AI WORKER TẠI DỰ ÁN CON
- Tra cứu kho: `node /Users/macbookpro/PROJECTS/CAPITAL-RESOURCES/scripts/pull_capital.mjs list`
- Kéo linh kiện theo đúng hệ kiến trúc của dự án:
  `node /Users/macbookpro/PROJECTS/CAPITAL-RESOURCES/scripts/pull_capital.mjs add <id> --adapter=<ssot|remotion-5tier|banner|showcase|puffy-lego|cavp|atomic-agent|raw>`
