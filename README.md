# QT2 Contract Desk (bản GitHub Pages)

Công cụ theo dõi hợp đồng EPC Quảng Trạch II cho phòng Kế hoạch – Hợp đồng.

- Toàn bộ dữ liệu hợp đồng trong `data/*.bin` được **mã hóa AES-256-GCM** (khóa sinh từ mật khẩu của phòng bằng PBKDF2, 250.000 vòng). Không có mật khẩu thì không đọc được.
- Dữ liệu phòng nhập (HSNL, hợp đồng, bảo lãnh, việc đã xong…) lưu trên Google Sheet qua Apps Script – cấu hình đường link trong `config.js`.
- Không có tính năng AI (hỏi đáp AI, tóm tắt, AI đọc tài liệu) ở bản này; tra cứu từ khóa vẫn đầy đủ.
- Thư viện hồ sơ (trang “Thư viện HĐ”): tệp gốc lưu trên Google Drive của phòng qua Apps Script, tải lên theo từng phần 8 MB nên không giới hạn dung lượng mỗi tệp. Cần Code.gs phiên bản 2.
- Mật khẩu mở trang và mã khóa Google Sheet là hai thứ tách rời: đổi mật khẩu không phải triển khai lại Apps Script.

## Cấu trúc trang (từ 12/2026)

- **Tổng quan** – tóm tắt 3 bên cho lãnh đạo + bảng điều khiển hợp đồng.
- **EVN** – Thông báo & báo cáo · Hợp đồng EPC (việc & mốc, tiến độ tổng thể, Phụ lục, Ma trận, Thương thảo) · Mua sắm & nhà thầu phụ (quy trình theo gói, HSNL, yêu cầu CĐT, PL5) · Kiểm soát kế hoạch · Bảo lãnh & bảo hiểm · Phát sinh, khiếu nại, EOT · Họp & thư CĐT · Kế hoạch dòng tiền · Thanh toán EPC · Hàng nhập khẩu.
- **PC** – Thông báo & báo cáo · Liên danh & phân chia (ủy quyền, PL14) · Việc đã thương thảo với PC · Giao nhận PC ↔ LILAMA · Bảo lãnh & bảo hiểm · Hàng nhập khẩu của PC · Họp tuần & thư.
- **NTP** – Thông báo & báo cáo · Sổ hợp đồng · Thanh toán NTP (các bước + công nợ) · Bảo lãnh · Phát sinh, khiếu nại, bảo hiểm · Bộ soạn thảo & đàm phán · Nghiệm thu, quyết toán, thanh lý.
- **Tra cứu**, **Kho tài liệu**, **Thư viện HĐ** dùng chung.

Các trang cũ vẫn giữ nguyên và được đặt vào từng mục; đường dẫn cũ (#hsnl, #ke-hoach, #hop-dong…) tự chuyển sang vị trí mới.
Mã nguồn: `assets/hub.js` (khung trang, bảng theo dõi dùng chung, thông báo, báo cáo) và `assets/hub-sections.js` (nội dung từng mục).
Dữ liệu các bảng mới lưu trong cùng Google Sheet (mỗi bảng một nhóm đường dẫn: ntpflow, imports, epcpay, meetings…), không cần sửa Apps Script.
