# QT2 Contract Desk (bản GitHub Pages)

Công cụ theo dõi hợp đồng EPC Quảng Trạch II cho phòng Kế hoạch – Hợp đồng.

- Toàn bộ dữ liệu hợp đồng trong `data/*.bin` được **mã hóa AES-256-GCM** (khóa sinh từ mật khẩu của phòng bằng PBKDF2, 250.000 vòng). Không có mật khẩu thì không đọc được.
- Dữ liệu phòng nhập (HSNL, hợp đồng, bảo lãnh, việc đã xong…) lưu trên Google Sheet qua Apps Script – cấu hình đường link trong `config.js`.
- Không có tính năng AI (hỏi đáp AI, tóm tắt, AI đọc tài liệu) ở bản này; tra cứu từ khóa vẫn đầy đủ.
- Thư viện hồ sơ (trang “Thư viện HĐ”): tệp gốc lưu trên Google Drive của phòng qua Apps Script, tải lên theo từng phần 8 MB nên không giới hạn dung lượng mỗi tệp. Cần Code.gs phiên bản 2.
- Mật khẩu mở trang và mã khóa Google Sheet là hai thứ tách rời: đổi mật khẩu không phải triển khai lại Apps Script.

## Cấu trúc trang (từ 12/2026)

- Góc trên bên trái là **nút chọn trang**: EVN (mặc định) · PC · NTP, kèm Tổng quan 3 bên, Tra cứu, Tài liệu. Thanh xanh bên dưới hiện các mục của trang đang chọn.
- **EVN** – Thông báo & báo cáo · Hợp đồng EPC · Mua sắm & nhà thầu phụ · Kiểm soát kế hoạch · Bảo lãnh & bảo hiểm · Phát sinh, khiếu nại, EOT · Họp & thư với CĐT · Kế hoạch dòng tiền · Thanh toán EPC · Hàng nhập khẩu.
- **PC** – Thông báo & báo cáo · Liên danh & phân chia · Việc đã thương thảo với PC · Giao nhận PC ↔ LILAMA · Bảo lãnh & bảo hiểm · Hàng nhập khẩu của PC · Họp tuần & thư với PC.
- **NTP** – Thông báo & báo cáo · Sổ hợp đồng · Thanh toán NTP · Bảo lãnh · Phát sinh, khiếu nại, bảo hiểm · Bộ soạn thảo & đàm phán · Nghiệm thu, quyết toán, thanh lý.
- **Tài liệu** gộp Thư viện hồ sơ gốc và Nhập dữ liệu từ tài liệu.

Các trang cũ vẫn giữ nguyên và được đặt vào từng mục; đường dẫn cũ (#hsnl, #ke-hoach, #hop-dong, #thu-vien…) tự chuyển sang vị trí mới.
Mã nguồn: `assets/hub.js` (thanh chọn trang, bảng theo dõi dùng chung, thông báo, báo cáo) và `assets/hub-sections.js` (nội dung từng mục).
Dữ liệu các bảng mới lưu trong cùng Google Sheet (mỗi bảng một nhóm đường dẫn: ntpflow, imports, epcpay, meetings…), không cần sửa Apps Script.

## Bảng chính và tự cập nhật từ file (12/2026)

- **EVN · Tiến độ**: tải file P6 (.xer) hoặc Excel xuất từ P6 → bảng tiến độ theo hạng mục (WBS), kế hoạch gốc so với hiện tại, % hoàn thành, việc trễ, đường găng, đường cong chữ S; Kế hoạch 3 tuần tự lập từ tiến độ.
- **EVN · Tiến độ thi công**: tải báo cáo ngày (Excel) của các nhà thầu → báo cáo ngày, lũy kế khối lượng, nhân lực & thiết bị.
- **EVN · Theo dõi thanh toán**: bảng các đợt thanh toán EPC (đề nghị, duyệt, thu hồi tạm ứng, giữ lại, phần LILAMA, hạn 42 ngày).
- **NTP · Theo dõi thanh toán**: các đợt của mọi hợp đồng nhà thầu phụ theo 5 bước + công nợ; nhận file Excel theo dõi thanh toán.
- **EVN · Mua sắm · Bảng đánh giá hồ sơ năng lực**: tải hồ sơ của từng nhà thầu (PDF, Word, Excel) → web tự rà soát theo tiêu chí, tô xanh / vàng / đỏ.
- Nút ⬆ trên thanh trên cùng: đưa file bất kỳ lên, web tự nhận ra loại file và đưa vào đúng bảng; file gốc lưu vào Thư viện (Trang web/Tải lên).
- Mã nguồn: `assets/hub-import.js` (đọc file, nhận dạng cột, nhập dữ liệu) và `assets/hub-tables.js` (các bảng chính).
