# Tính năng kiểu Wink / EPIK, không cần AI

Phạm vi: những gì Wink và EPIK làm được mà không cần model AI mới. Bộ tìm mặt sẵn có được dùng lại.
Ngoài phạm vi: phục hồi mặt mờ, làm nét video bằng AI, xóa người, phụ đề tự động, avatar, đổi tóc.

## Nhóm A: người
- A1 Nắn dáng bằng cọ (đẩy, thu nhỏ, phóng to, trả lại): chỗ ngoài cọ không đổi; "trả lại" đưa về gốc.
- A2 Kéo chân: phần dưới dài ra đúng tỉ lệ, bàn chân đứng yên, mức 0 không đổi ảnh.
- A3 Che mờ ô vuông: trong cọ mỗi ô một màu, ngoài cọ không đổi, dính theo nội dung khi cắt ảnh.
- A4 Mắt to, mũi thon, cằm, miệng: đúng chiều, mép mảng ảnh không đổi, mức 0 giữ nguyên từng byte.
- A5 Son, má hồng, tạo khối, sáng da, sáng mắt: đúng vùng, không lem ra tóc và nền, đổi được màu son và má.

## Nhóm B: trang trí
- B1 Chữ tiếng Việt có dấu: thêm, sửa, kéo, xoay, phóng, đổi phông, màu, kiểu; hoàn tác được.
- B2 Nhãn dán và vẽ tay: như B1; vẽ tay có cỡ, màu, kiểu nét.
- B3 Hiệu ứng ánh sáng: đổi loại, độ mạnh, xoay; cùng một ảnh luôn ra cùng một hình.
- B4 Nền mờ và bo góc khi có viền.
- B5 Ảnh xuất ra khớp màn hình (lệch trung bình dưới 2/255), kể cả khi thu nhỏ và khi làm nét.
- B6 Tải lại trang vẫn còn; tắt/bật được; chép sang ảnh khác được.

## Nhóm C: ghép ảnh
- C1 2–9 ảnh, có nhiều khung cho từng số lượng; các ô không chồng nhau và phủ kín.
- C2 Đổi tỉ lệ, khoảng cách, bo góc, màu nền; kéo để chọn phần ảnh trong ô; đổi chỗ hai ô.
- C3 Kết quả mở vào app để chỉnh tiếp.

## Nhóm D: video
- D1 Mở một hoặc nhiều đoạn, cắt đầu đuôi, xếp thứ tự, xóa đoạn.
- D2 Tốc độ, tỉ lệ khung, chuyển cảnh, xoay.
- D3 Màu: bộ màu và thanh sáng, tương phản, ấm lạnh, độ tươi.
- D4 Chữ và nhãn dán, chọn thời gian hiện. Nhạc nền, âm lượng gốc và nhạc.
- D5 File xuất ra mở được, đúng thời lượng (lệch dưới 0,3 giây), đúng cỡ, có tiếng.

## Chung
- E1 Bài thử cũ đạt hết. E2 Bề ngang 390 px không tràn. E3 Giao diện tiếng Việt. E4 Không gửi dữ liệu ra ngoài.

## Kết quả đo (2026-12-26, Chrome trên máy tính, giả lập màn hình 390 × 844 và 1440 × 900)

| Mục | Kết quả |
|---|---|
| A, B: màn hình so với file xuất | Lệch 1,68/255 khi có nắn dáng và chữ; 1,16/255 sau khi cắt vuông (đã căn khớp vị trí) |
| A, B: mở lại app | File xuất giống hệt trước khi đóng (lệch 0,0) |
| A, B: phóng ×2 | Ra 3000 × 3000, chữ và phần nắn không xê dịch |
| C1 | 2 tới 9 ảnh, mỗi số ảnh có ít nhất 5 khung, phủ kín và không chồng |
| C2, C3 | Kéo, phóng, đổi chỗ, khoảng cách, bo góc chạy; ảnh ghép mở ra chỉnh tiếp được; lấy được ảnh đang mở kèm chỉnh sửa |
| D1, D2 | Cắt, tách, nối, đổi thứ tự, xóa, hoàn tác chạy; xoay và lật đúng từng điểm ảnh |
| D3 | Màu trên video so với bộ vẽ ảnh: lệch trung bình không quá 0,56/255 |
| D5 | Video 3,5 giây ra 3,52 giây; 5,0 giây ra 4,99 giây; mp4 H.264 + AAC, đúng cỡ, có cả tiếng gốc và nhạc |
| E | Toàn bộ bài thử đạt; không tràn ngang; không lỗi trong nhật ký trình duyệt |

Chưa kiểm được: iPhone thật, Safari, mặt người thật, cử chỉ hai ngón. Bộ màu dùng cho video không gồm hạt phim và tối góc.
