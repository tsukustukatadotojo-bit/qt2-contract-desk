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

## Đọc thẳng các file theo dõi của phòng (12/2026)

Đưa file lên bằng nút ⬆ – web tự nhận ra loại sổ, hiện danh sách phần sẽ cập nhật (và các số khác với số đang có trên web) để chọn trước khi ghi. Chỉ thêm / sửa, không xóa dữ liệu cũ.

| File đưa lên | Web cập nhật |
|---|---|
| Theo dõi HĐ NTP / theo dõi HSTT NTP (trang Danh sách NTP, LLM-NTP VND/USD, BLTHHĐ-BLTU-BLBH, Hạn hiệu lực BL, Kiểm tra HSTT, Thầu phụ / HĐ BDA) | Sổ hợp đồng NTP, các đợt thanh toán, bảo lãnh NTP, nhật ký kiểm tra hồ sơ thanh toán |
| Theo dõi thanh toán HĐ EPC (TH Payment, TH DT theo HĐ, Bảo lãnh HĐ EPC) | Bảng thanh toán EPC, doanh thu theo hạng mục, bảo lãnh LILAMA nộp CĐT |
| Bảng đánh giá nhiều nhà thầu (tiêu chí × nhà thầu) | Bảng đánh giá hồ sơ năng lực của gói |
| Sổ HSNL NTP thiết bị (phiếu từng nhà thầu, Register 5B, vòng trình CĐT) | Bảng đánh giá theo gói, nhà thầu trong danh sách 5B, hồ sơ năng lực trình CĐT |
| Bìa trình hồ sơ NTP (LILAMA → PC → EVNPMB2) | Hồ sơ năng lực trình CĐT (số bìa, ngày, phản hồi RFC/AWC/APP) |
| Sổ thư mời chào giá & thư đến – đi | Sổ thư mời chào giá, sổ thư đến – đi |
| Báo cáo nhân lực / thiết bị theo ngày (Manpower, Equipment) | Nhân lực & thiết bị trong Tiến độ thi công |
| File P6 .xer | Tiến độ tổng thể (đã thử với file thật 4.666 công việc) |
| .zip bộ hồ sơ năng lực (mỗi nhà thầu một thư mục, sắp theo mục 3.1 … 10) | Bảng đánh giá: mục có / thiếu hồ sơ, hạn ISO, số năm BCTC |
| .zip bộ hồ sơ chọn thầu (thư mời, báo giá, biên bản thương thảo, hợp đồng) | Bộ soạn thảo & đàm phán |

Tiêu chí đánh giá hồ sơ năng lực theo mẫu CĐT (Attachment III.10 – Checklist 01): 1, 2, 3.1–3.5, 4–10; nhóm bổ sung cho NTP thi công. Mã nguồn: `assets/hub-real.js`.

## Dữ liệu phòng gửi được web tự nạp (12/2026)

- `data/autoload.bin` (mã hóa như các file dữ liệu khác) chứa các file theo dõi phòng gửi; `data/autoload-meta.bin` chỉ chứa mã lần nạp.
- Người đầu tiên mở web sau khi cập nhật: web tự đọc các file theo đúng cách như khi tải bằng nút ⬆, ghép vào số liệu đang có (không xóa), lưu file gốc vào Thư viện và ghi nhật ký tải lên. Mỗi mã lần nạp chỉ chạy một lần.
- Gói thầu đối chiếu theo **Phụ lục 5** của hợp đồng: tên file / thư mục (VD “Crane - hoist”), hạng mục ghi trong phiếu và tên nhà sản xuất → mục PL5B (VD mục XVIII Cranes and Hoists). Nhà thầu không có tên trong mục PL5 được đánh dấu – phải trình CĐT chấp thuận (PCC 4.4).
- Trang mới theo bố cục file của phòng: NTP › Theo dõi thanh toán › **Sổ thanh toán theo hợp đồng** (như trang LLM-NTP, có giới hạn giao thầu phụ 60%); EVN › Theo dõi thanh toán › **Bảng kiểm hồ sơ thanh toán**; bảng bảo lãnh NTP thêm cột đối chiếu với HĐ và việc cần làm.

## Thêm mới bằng file (12/2026)

- Mọi nút “+ Thêm” mở hộp **thêm từ file**: kéo thả hợp đồng, thư, bảo lãnh, biên bản, đơn bảo hiểm… (PDF, Word, Excel, ảnh). Web tự đọc, điền sẵn (ô tô xanh), lưu file gốc vào Thư viện; trong bảng có nút 📄 để mở xem bản gốc.
- Hợp đồng: số HĐ, tên công việc, đối tác + MST, loại, bên ký, giá trị chưa/gồm VAT, ngày ký, hạn thanh toán và loại ngày, tạm ứng, thu hồi, giữ lại, thời gian thực hiện, phạt, bảo hành, bảo lãnh (kèm hạn nộp), tờ trình. Có cùng số HĐ thì cập nhật, liệt kê chỗ khác với web.
- Bản scan / ảnh: web nhận dạng chữ tiếng Việt ngay trong trình duyệt (Tesseract, `assets/vendor/tess/`), không gửi file ra ngoài.
- NTP › Sổ hợp đồng › **Danh sách hợp đồng NTP**: bảng như trang “Danh sách NTP”, mỗi dòng có file hợp đồng; bấm dòng để xem chi tiết. Mã nguồn: `assets/hub-files.js`.

## Tải lên không giới hạn, lọc trùng theo nội dung, báo file lỗi (12/2026)

- Không giới hạn dung lượng: file lớn được gửi lên Drive từng phần 8 MB (đã bỏ các giới hạn 20 MB / 25 MB cũ).
- Lọc trùng theo **nội dung** (mã băm SHA-256 của file; file > 256 MB băm theo dung lượng + đầu/giữa/cuối), không theo tên: file đã có thì dùng lại bản đã lưu, không tải lại; trong file nén lọc theo CRC32 + dung lượng. Danh sách mã băm lưu ở bảng `filehash`.
- Dòng dữ liệu trùng nội dung (cùng file gốc, cùng số hiệu, hoặc các cột chính giống hệt) được gộp vào dòng đã có thay vì thêm mới.
- File không tải lên được hiện ở khung đỏ góc dưới (tên, dung lượng, lý do) với nút **Thử lại**, và ghi vào nhật ký tải lên.

## Bảng theo dõi HSTT nhà thầu phụ (17/12/2026)
- NTP → Theo dõi thanh toán → **Bảng theo dõi HSTT (như Excel)**: bố cục y hệt file `theo_doi_HSTT_NTP.xlsx` (11 sheet), sửa trực tiếp trong ô, công thức tự tính như Excel (VAT, đề nghị TT, hạn TT theo ngày lịch / ngày làm việc / lùi ngày nghỉ, tình trạng), lịch sử chỉnh sửa từng ô, hoàn tác, xuất Excel.
- **Nạp HSTT (bản scan)**: đọc PDF/ảnh ngay trong trình duyệt (OCR Tesseract tại máy), lấy số liệu, đối chiếu tỷ lệ HĐ, bằng chữ, tài khoản, MST, lũy kế; bản scan không được tải lên hay lưu ở đâu.

## Bảng theo dõi HSTT nhà thầu phụ (17/12/2026)
- NTP → Theo dõi thanh toán → **Bảng theo dõi HSTT**: bố cục như file `theo_doi_HSTT_NTP.xlsx` (Thông tin chung, Danh sách NTP, Điều kiện TT từng NTP, LLM-NTP (VND)), sửa trực tiếp trong ô, công thức tự tính như Excel, lịch sử chỉnh sửa từng ô, hoàn tác, xuất Excel. Đã bỏ sheet LLM-NTP (USD), BLTHHĐ, BLTU, Hạn hiệu lực BL; dòng thấp, màu theo nhóm cột.
- **Nạp HSTT (bản scan)**: đọc PDF/ảnh ngay trong trình duyệt (OCR tại máy), lấy số liệu, đối chiếu; bản scan không được tải lên hay lưu ở đâu.
- Một nguồn dữ liệu: thanh toán từng HĐ thầu phụ lấy từ bảng HSTT; thanh toán HĐ EPC lấy từ Bảng theo dõi thanh toán EPC; bảo lãnh HĐ EPC lấy từ “Bảo lãnh LILAMA nộp CĐT”. Mua sắm & lựa chọn NTP chuyển sang trang NTP. Cột trống ở mọi dòng tự ẩn.
- **Duyệt trước khi tính (17/12/2026):** số liệu nạp từ bản scan HSTT chỉ được ghi ở trạng thái **Chờ duyệt** – không tính vào tổng, hạn thanh toán, cảnh báo, công nợ hay các trang khác. Người duyệt mở “Duyệt…”, đối chiếu với bộ HSTT gốc; web không cho duyệt khi còn thiếu số hóa đơn (đủ ký hiệu + số), ngày hóa đơn, ngày nhận HSTT, nội dung, thuế suất, hoặc khi hóa đơn trùng. Nạp lại scan cho đợt đã duyệt chỉ tạo “đề xuất sửa”. Bản scan được đọc hai lần độc lập (bản web trên Claude: AI đọc 2–3 lần và đối chiếu chéo). Dữ liệu tự đọc từ mọi file khác chỉ lưu được sau khi đánh dấu đã đối chiếu với file gốc.
