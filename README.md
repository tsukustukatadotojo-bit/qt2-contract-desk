# QT2 Contract Desk (bản GitHub Pages)

Công cụ theo dõi hợp đồng EPC Quảng Trạch II cho phòng Kế hoạch – Hợp đồng.

- Toàn bộ dữ liệu hợp đồng trong `data/*.bin` được **mã hóa AES-256-GCM** (khóa sinh từ mật khẩu của phòng bằng PBKDF2, 250.000 vòng). Không có mật khẩu thì không đọc được.
- Dữ liệu phòng nhập (HSNL, hợp đồng, bảo lãnh, việc đã xong…) lưu trên Google Sheet qua Apps Script – cấu hình đường link trong `config.js`.
- Không có tính năng AI (hỏi đáp AI, tóm tắt, AI đọc tài liệu) ở bản này; tra cứu từ khóa vẫn đầy đủ.
