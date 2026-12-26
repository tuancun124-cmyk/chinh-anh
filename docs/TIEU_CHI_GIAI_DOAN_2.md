# Tiêu chí đạt: làm đẹp mặt (giai đoạn 2) và Làm đẹp 1 chạm (giai đoạn 4, phần không cần AI mới)

Viết trước khi viết mã, 2026-12-25. "d" là khoảng cách hai mắt, tính bằng pixel.

## Tìm mặt
- T1. Trên cùng một ảnh, tọa độ 5 mốc lệch so với OpenCV chạy cùng model tối đa 3% d.
- T2. Ảnh không có mặt người: 0 mặt, ảnh ra giống hệt ảnh vào, app báo rõ.
- T3. Ảnh chụp dọc có cờ xoay EXIF vẫn tìm ra đúng mặt.

## Từng thanh chỉnh (ảnh mặt tự tạo, biết trước vị trí từng thứ)
- T4. Mọi thanh bằng 0: không có mảng nào được dán, từng byte giữ nguyên.
- T5. Mịn da 100: độ loang lổ của má giảm ít nhất 50%; hạt mịn (lỗ chân lông) còn ít nhất 50%.
- T6. Mắt, lông mày, tóc, nền: mịn da 100 đổi trung bình không quá 2/255.
- T7. Mụn 100: chênh lệch giữa nốt mụn và da xung quanh giảm ít nhất 60%.
- T8. Quầng thâm 100: chênh sáng giữa dưới mắt và má giảm từ 40% đến 90%, không sáng hơn má.
- T9. Trắng răng 100: răng bớt vàng ít nhất 40%, môi đổi không quá 3/255; miệng ngậm thì môi không đổi quá 3/255.
- T10. Thon mặt 100: bề ngang hàm giảm 5–12%, vị trí mắt dời không quá 1% d, mép mảng liền với ảnh.
- T11. Kéo thanh tăng dần thì tác dụng tăng dần, không nhảy cóc.
- T12. Da tối và da sáng đều đạt T5 và T6.

## Dùng trong app
- T13. Ảnh xuất ra khớp ảnh đang xem; làm nét, cắt, hoàn tác, đóng mở lại đều giữ làm đẹp.
- T14. Có nút giữ để xem ảnh khi chưa làm đẹp.
- T15. Kéo thanh trên ảnh 12 MP: kết quả hiện trong dưới 1 giây trên máy này (lần đầu cộng thêm thời gian tìm mặt).
- T16. Chỉ chạy một lượt một lúc, kéo nhanh không dồn đống.
- T17. Toàn bộ kiểm tra cũ vẫn đạt; không tràn ngang ở 390 px; chữ tiếng Việt.

## Làm đẹp 1 chạm
- T18. Một lần bấm, một lần hoàn tác. Ảnh không có mặt vẫn được cân màu.
- T19. Không đổi phần cắt, vùng chọn, vết xóa của người dùng.

## Kết quả đo 2026-12-25 (mặt tổng hợp, Chrome trên PC)

- T1: lệch mốc lớn nhất 0,57% khoảng cách hai mắt so với OpenCV.
- T2, T3: ảnh không có mặt thì khóa thanh và báo rõ; ảnh có cờ xoay 6 xuất đúng chiều, lệch màn hình dưới 1/255.
- T4–T12: `src/beauty/core.test.ts` đạt.
- T13: cắt 1:1 lệch 0,29/255 so với cắt từ ảnh đầy đủ; làm nét ×2 xuất đủ cỡ; tải lại trang lệch 0.
- T14: giữ nút trùng ảnh gốc, thả ra trùng ảnh đã chỉnh (lệch 0).
- T15: ảnh 12 MP, lần đầu 1,3 s, các lần kéo sau khoảng 0,55 s.
- T16: kéo 40 nấc liên tục cho kết quả trùng với đặt một lần.
- T17: toàn bộ bài thử đạt; bề ngang 390 px không tràn.
- T18, T19: `src/beauty/one-tap.test.ts` đạt; hoàn tác một lần về đúng ảnh gốc.

Chưa đo: iPhone thật, mặt người thật.
