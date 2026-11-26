# 📄 Product Requirements Document (PRD): SafeScan AI

## 1. Tổng Quan Sản Phẩm
- **Tên ứng dụng:** SafeScan AI — Ứng Dụng Quét Xung Đột Thành Phần
- **Định dạng:** Progressive Web App (PWA) tối ưu giao diện Mobile-First, chạy mượt trên trình duyệt iOS Safari, Android Chrome và Desktop.
- **Mục tiêu cốt lõi:** Người dùng thiết lập hồ sơ sức khỏe / dị ứng / hoạt chất skincare **1 lần duy nhất**, giơ camera chụp nhãn thành phần sản phẩm (mỹ phẩm, thực phẩm, sữa, dược mỹ phẩm) và nhận cảnh báo trực quan **ĐỎ / VÀNG / XANH** trong ~3 giây.
- **Nguyên tắc quyền riêng tư & chi phí:** 100% dữ liệu hồ sơ cá nhân và lịch sử quét được lưu cục bộ trong `localStorage` của thiết bị người dùng (chi phí lưu trữ $0, không thu thập dữ liệu nhạy cảm lên máy chủ).

---

## 2. Đối Tượng Người Dùng Mục Tiêu
1. **Mẹ bầu & Mẹ đang cho con bú:** Cần tránh các thành phần chống chỉ định trong thai kỳ (Retinoids/Tretinoin, Hydroquinone, Salicylic Acid nồng độ cao, Paraben, cồn/caffeine ẩn...).
2. **Người chăm sóc da (Skincare Enthusiasts):** Đang dùng treatment mạnh (Tretinoin, Retinol, AHA, BHA, Vitamin C, Benzoyl Peroxide) và muốn kiểm tra xung đột kích ứng khi mua sản phẩm mới.
3. **Phụ huynh mua sắm cho trẻ nhỏ / cả gia đình:** Kiểm tra nhanh chất gây dị ứng (đạm sữa bò Casein/Whey, Lactose, đậu phộng, hạt cây, hải sản, gluten, phẩm màu/hương liệu nhân tạo) cho nhiều thành viên cùng lúc ("Mua hộ cả nhà").

---

## 3. Cấu Trúc Dữ Liệu Chuẩn (Schemas)

### 3.1. Hồ sơ người dùng (`UserProfile`)
```json
{
  "profiles": [
    {
      "id": "p1",
      "name": "Bản thân (Skincare & Thai kỳ)",
      "avatar": "🤰",
      "conditions": ["Đang mang thai tuần 12", "Da nhạy cảm, dễ lên mụn"],
      "active_ingredients": ["Tretinoin 0.05% (buổi tối)", "BHA 2% (2 lần/tuần)"],
      "allergies": ["Cồn khô (Alcohol Denat)", "Hương liệu nhân tạo"]
    },
    {
      "id": "p2",
      "name": "Bé Bi (Ăn uống)",
      "avatar": "👶",
      "conditions": ["Dị ứng đạm sữa bò", "Bất dung nạp Lactose"],
      "active_ingredients": [],
      "allergies": ["Whey Protein", "Milk Powder", "Casein"]
    }
  ]
}
```

### 3.2. Kết quả phân tích AI (`ScanAnalysisResponse`)
AI trả về JSON chuẩn hóa từ Gemini Vision (`gemini-flash-latest`):
```json
{
  "is_readable": true,
  "unreadable_reason": "",
  "product_name": "Tên sản phẩm nhận diện được trên bao bì",
  "category": "cosmetics | food | supplement | other",
  "detected_ingredients": ["Water", "Salicylic Acid 2%", "Alcohol Denat", "Fragrance"],
  "results": [
    {
      "profile_id": "p1",
      "profile_name": "Bản thân (Skincare & Thai kỳ)",
      "status": "RED",
      "main_reason": "Chứa Salicylic Acid nồng độ cao và Cồn khô không phù hợp cho mẹ bầu da nhạy cảm.",
      "advice": "Không nên sử dụng sản phẩm này trong thai kỳ; ưu tiên Azelaic Acid hoặc dưỡng ẩm phục hồi.",
      "matched_substances": [
        {
          "substance": "Salicylic Acid (BHA 2%)",
          "severity": "RED",
          "reason": "Không khuyến nghị dùng BHA nồng độ cao cho mẹ bầu và dễ gây quá tải tẩy tế bào chết."
        },
        {
          "substance": "Alcohol Denat (Cồn khô)",
          "severity": "RED",
          "reason": "Trùng khớp danh sách dị ứng cá nhân, gây khô rát hàng rào bảo vệ da nhạy cảm."
        }
      ]
    }
  ]
}
```

---

## 4. Yêu Cầu Tính Năng Theo Lộ Trình

### Giai đoạn 1 & 2: MVP Core
- **Quản lý Hồ sơ Sức khỏe (`ProfileManager`):**
  - Thêm / Sửa / Xóa hồ sơ cá nhân và người thân.
  - Chips chọn nhanh cho Tình trạng sức khỏe (*Đang bầu, Đang cho con bú, Da nhạy cảm, Dị ứng đạm sữa bò, Bất dung nạp Lactose...*), Hoạt chất đang dùng (*Retinol, Tretinoin, AHA, BHA, Vitamin C, Benzoyl Peroxide, Niacinamide...*), và Dị ứng (*Hạt, Hải sản, Đậu phộng, Whey/Casein, Cồn khô, Hương liệu, Paraben, Gluten...*).
  - Tự động lưu vào `localStorage` với dữ liệu mẫu khởi tạo sẵn nếu mở lần đầu.
- **Trình Quét Ảnh & Camera (`ScannerView`):**
  - Mở trực tiếp Camera sau (`capture="environment"` hoặc luồng WebRTC trực tiếp) và tải ảnh từ thư viện.
  - Nén ảnh thông minh phía client (`<= 1280px` JPEG) để gửi AI phân tích dưới 3 giây kể cả mạng di động.
  - Chọn nhanh chế độ **"Quét cho ai?"**: Từng thành viên hoặc **"Cả nhà (Multi-Profile)"**.
  - Hỗ trợ cả API Key cấu hình qua biến môi trường server (`GEMINI_API_KEY`) lẫn nhập trực tiếp trên giao diện Cài đặt (`localStorage`), kèm **Bộ nhãn mẫu Demo** để trải nghiệm tức thì.

### Giai đoạn 3: Kết Quả 3 Giây & Multi-Profile
- **Hero Status trực quan:**
  - 🔴 **ĐỎ (Nguy hiểm / Xung đột):** Có chất cấm thai kỳ, dị ứng trực tiếp hoặc xung đột hoạt chất mạnh.
  - 🟡 **VÀNG (Thận trọng):** Có chất dễ gây kích ứng nhẹ hoặc cần dùng cách quãng/giảm tần suất.
  - 🟢 **XANH (An toàn):** Không phát hiện xung đột với hồ sơ đã chọn.
- **Ingredient Breakdown:** Giải thích bằng tiếng Việt đời thường, dễ hiểu cho từng chất vi phạm kèm lời khuyên hành động.
- **Multi-Profile ("Mua hộ cả nhà"):** Tổng hợp trạng thái cho toàn bộ thành viên trong 1 lần quét duy nhất, cho phép xem tóm tắt cạnh nhau và chuyển tab xem chi tiết từng người.

### Giai đoạn 4 & 5: UX, Offline PWA & Pháp Lý
- **Xử lý ngoại lệ ảnh mờ/nghiêng:** Kiểm tra độ nét ảnh và phản hồi `is_readable: false` từ AI để nhắc chụp lại rõ nét vùng "Thành phần / Ingredients".
- **Hiệu ứng quét tia laser (Scanner Beam):** Chuyển động mượt mà trong lúc chờ AI phân tích.
- **Lịch sử 20 lần quét gần nhất:** Lưu kèm ảnh thu nhỏ vào `localStorage`, xem lại đầy đủ kết quả ngay cả khi **Offline không có mạng**.
- **Đóng gói PWA:** `manifest.json`, bộ biểu tượng SVG/PNG chuẩn, `sw.js` (Service Worker cache shell ứng dụng), và hộp thoại hướng dẫn cài đặt nhanh cho **iOS Safari** & **Android Chrome**.
- **Miễn trừ trách nhiệm y tế (Medical Disclaimer):** Hiển thị rõ ràng dưới chân trang và màn hình kết quả: *"Kết quả do AI phân tích nhãn mang tính tham khảo nhanh, không thay thế chẩn đoán từ bác sĩ."*


---

## 5. Chế Độ "Đặt Lên Bàn Cân" (Side-by-Side Battle)
- **Tình huống sử dụng:** Khi quét 1 sản phẩm bị cảnh báo ĐỎ hoặc VÀNG, hoặc đứng phân vân giữa 2 hộp sữa / 2 tuýp kem chống nắng cùng loại trên kệ siêu thị.
- **Luồng hoạt động:**
  1. **Lối tắt từ Kết quả đơn:** Nhấn *"Đặt lên bàn cân với món bên cạnh"* để ghim sản phẩm vừa quét vào **Ô Món A**, chỉ cần chụp thêm **Món B**.
  2. **Camera chụp đôi liên tiếp (`A → B`):** Mở kính ngắm 1 lần duy nhất, chụp nhãn Món A (Bước 1/2) rồi lia sang chụp nhãn Món B kế bên (Bước 2/2).
  3. **Đối chiếu Multimodal & Trọng tài An Toàn Y Tế (`0–100 điểm`):**
     - Gửi song song cả 2 ảnh lên Gemini Flash trong 1 lượt gọi (hoặc chạy Offline qua từ điển >220 chất).
     - Chấm thang điểm `0–100` và hiển thị ma trận 2 cột cạnh nhau.
     - Nếu **cả 2 sản phẩm cùng dính ĐỎ**, hệ thống trả về trạng thái `BOTH_UNSAFE` (*"Cả 2 đều ĐỎ — Không nên chọn món nào!"*) để bảo vệ an toàn tuyệt đối cho người dùng.


---

## 6. Gợi Ý Sản Phẩm Thay Thế Sẵn Có Tại Việt Nam (Smart Swap & Affiliate)
- **Cơ chế an toàn 2 lớp:** Ngay dưới cảnh báo Đèn Đỏ (hoặc khi cả 2 món trên Bàn Cân đều Đỏ), hệ thống tự động đối chiếu danh mục sản phẩm thay thế cùng phân khúc qua bộ kiểm tra thành phần để **chỉ hiển thị các sản phẩm đạt chuẩn 100% XANH** (loại trừ hoàn toàn dị ứng chéo của tất cả thành viên đang chọn).
- **Hệ thống phân phối nội địa:** Hiển thị rõ nơi bán sẵn tại *WinMart, Co.opmart, Guardian, Hasaki, Con Cưng, Bách Hóa Xanh* kèm giá tham khảo.
- **Mô hình doanh thu tự động (Affiliate Monetization):** Gắn trực tiếp đường dẫn gian hàng chính hãng **Shopee Mall (`mall=1`)** và **Lazada Mall (`service=lazmall`)** kèm mã định danh đối tác (`shopeeAffiliateId` / `lazadaAffiliateId`) và bộ đếm lượt bấm chuyển đổi ngay trên thiết bị.


---

## 7. Chế Độ Quét Thực Đơn Nhà Hàng & Du Lịch (Menu & Travel Mode)
- **Dịch tên món & Suy luận công thức nấu ẩn:** Hỗ trợ chụp trang thực đơn bất kỳ hoặc tra cứu nhanh món ăn Thái Lan, Nhật Bản, Hàn Quốc, Trung Hoa, Indo & Âu để cảnh báo các gia vị ẩn không ghi trên menu (*xốt Gado-gado/Pad Thai có đậu phộng & mắm ruốc, xốt Nhật Teriyaki/Sukiyaki có rượu Mirin & nước tương lúa mì, Sashimi/trứng lòng đào cho mẹ bầu, Kim chi muối mắm tép biển, Há cảo xíu mại quết tôm ẩn, Đậu phụ Tứ Xuyên chứa đậu tằm kỵ G6PD, súp kem Âu nấu từ bột mì Gluten & kem sữa bò...*).
- **Thẻ Đưa Cho Phục Vụ / Đầu Bếp (5 ngôn ngữ):** Tự động biên dịch hồ sơ dị ứng & thai kỳ của bàn ăn sang **Tiếng Thái 🇹🇭, Tiếng Nhật 🇯🇵, Tiếng Hàn 🇰🇷, Tiếng Trung 🇨🇳 và Tiếng Anh 🇬🇧** chữ lớn tương phản cao để đưa trực tiếp cho nhân viên nhà hàng đọc.


---

## 8. Nhóm Giữ Chân Người Dùng Mỗi Ngày (Daily Retention Suite)
1. **Tủ Đồ Cá Nhân, Hạn Mở Nắp (PAO) & Nhắc Lịch Tự Động (`My Shelf, PAO & Smart Reminders`):**
   - **Skincare:** Tự động đẩy *Vitamin C* sang Buổi Sáng, giữ *Retinol/Tretinoin* ở Tối Ngày Chẵn (T2-4-6), tách *AHA/BHA/Benzoyl Peroxide* sang Tối Ngày Lẻ (T3-5-7) và dành Tối Chủ Nhật nghỉ phục hồi màng da.
   - **Thực phẩm bổ sung:** Tự động chia khung giờ uống trong ngày để tránh cản trở hấp thu chéo (*Sắt* uống sáng sớm lúc đói, *Canxi & D3/K2/Omega-3* uống sau ăn trưa cách xa Sắt >4h, *Kẽm* uống sau ăn sáng no, *Đồng & Magie* uống buổi tối cách xa Kẽm).
   - **Checklist Hôm Nay & Hạn Mở Nắp PAO (`1M–24M`):** Tự động tổng hợp các cữ cần uống/bôi đúng theo Thứ hôm nay để tích hoàn thành, đếm ngược hạn mở nắp (cảnh báo oxy hóa Vitamin C `3M`, Retinoid `6M`, sữa bột `1M`) và hẹn chuông thông báo cục bộ `expo-notifications` 100% Offline (`$0`).
2. **Nhật Ký Truy Tìm "Thủ Phạm Ẩn" (`Reaction Detective`):**
   - Đối chiếu giao điểm các thành phần xuất hiện lặp lại trong những món đã ăn/bôi 48 giờ qua (tự động loại trừ nước tinh khiết & chất nền trơ), chấm điểm % tình nghi và cho phép thêm vào Hồ sơ Dị ứng chỉ với 1 chạm.
3. **Thẻ "Hộ Chiếu Dị Ứng" Song Ngữ Việt – Anh & Mã QR (`Safety Passport`):**
   - Xuất hồ sơ của trẻ nhỏ/người lớn tuổi thành thẻ y tế song ngữ Việt – Anh kèm số điện thoại khẩn cấp, mã QR tạo Offline chuẩn ISO và đường dẫn xem trực tuyến `/passport` để gửi cho giáo viên, người giúp việc hoặc đầu bếp.


---

## 9. Tối Ưu Chi Phí Hệ Thống & Nhãn Cong Thân Chai
1. **Bộ Nhớ Đệm Mã Vạch Cộng Đồng (`Hybrid Barcode Cache`):**
   - Người đầu tiên chụp nhãn sản phẩm mới giúp lưu bảng thành phần chuẩn hóa gắn với mã vạch lên hệ thống 2 tầng (`AsyncStorage` L1 trên máy + `/api/barcode-cache` L2 trên máy chủ).
   - Từ người thứ 2 trở đi, quét mã vạch đối chiếu JSON trực tiếp trên máy trong **< 0.3 giây với chi phí AI = \$0**.
   - Trang bị nút **"Bao bì đổi mẫu mới — Chụp lại cập nhật"** trên màn hình kết quả để tăng phiên bản (`revision++`) và ghi đè khi hãng đổi công thức.
2. **Chụp Ghép Nhãn Cong Trên Vỏ Chai Hình Trụ (`Multi-Shot Stitch`):**
   - Hỗ trợ chụp xoay nối tiếp 2–3 góc quanh thân lon nước, lọ thuốc, chai dầu gội tròn và gửi gộp trong **1 lượt gọi AI duy nhất** để tự động khâu nối & khử trùng lặp vùng giao nhau, đọc trọn 100% chữ ở hai rìa cong.

---

## 10. Trợ Năng Giọng Nói Tiếng Việt & Định Lượng Bảng Dinh Dưỡng (`Nutrition Facts`)
1. **Đọc Định Lượng Đường / Muối / Béo Bão Hòa (`Nutrition Facts` trên `100g / 100ml`):**
   - Tự động bóc tách bảng dinh dưỡng từ ảnh chụp Gemini Vision, kho mã vạch OpenFoodFacts / Kho SP Việt Nam và văn bản dán Shopee (tự quy đổi `1g Muối NaCl = 393mg Natri`).
   - Hiển thị thang Đèn Giao Thông Dinh Dưỡng quy đổi trực quan sang **số thìa cà phê đường** và **`%` giới hạn muối Natri cả ngày của WHO (`2000mg`)**.
   - Áp ngưỡng y khoa chuyên biệt cho **Tiểu đường & Tiểu đường thai kỳ** (cảnh báo cả nước ép không thêm đường nhưng đường tự nhiên $\ge 5\text{g}/100\text{ml}$), **Ông bà Cao huyết áp / Thận** ($\ge 400\text{mg}$ Natri báo Đỏ) và **Trẻ dưới 1 tuổi** ($\ge 120\text{mg}$ Natri báo Đỏ).
2. **Đọc Kết Quả Bằng Giọng Nói Tiếng Việt (`expo-speech`) & Chế Độ Chữ Lớn Cho Ông Bà:**
   - Tích hợp phát âm Tiếng Việt tự nhiên 100% Offline (`$0`), hỗ trợ nút **Đọc to / Dừng đọc**, chế độ **Tự động đọc khi quét xong** và nút phóng to cỡ chữ **Chữ Lớn (`Senior Mode`)** ngay trên màn hình Kết quả.

---

## 11. Cảnh Báo Trùng Hoạt Chất Thuốc & Tương Kỵ Thuốc – Thực Phẩm (`Pill & Food-Drug Guard`)
1. **Chống Quá Liều Do Trùng Hoạt Chất Gốc (`Duplicate Active Ingredient Guard`):**
   - Nhận diện và cảnh báo **ĐỎ** khi người dùng uống nhiều loại thuốc khác tên thương mại nhưng trùng hoạt chất gốc (như *Panadol Extra* + *Tiffy / Decolgen / Efferalgan* cùng chứa *Paracetamol* gây độc gan cấp; hoặc gộp 2 thuốc giảm đau kháng viêm nhóm *NSAIDs* gây xuất huyết dạ dày).
2. **Đối Chiếu Chéo Thuốc – Tủ Đồ Vitamin & Cảnh Báo Tự Động Khi Đi Siêu Thị:**
   - Tự động phát hiện xung đột giữa thuốc đang uống với sản phẩm trong **Tủ Đồ** (*Kháng sinh Tetracycline / Quinolone & Levothyroxine* kỵ *Sữa bò, Canxi, Sắt, Kẽm, Magie*; *Atorvastatin / Amlodipine* kỵ *Bưởi*; *Sintrom / Warfarin* kỵ *Vitamin K2*; *Paracetamol / Metronidazole* cấm tuyệt đối *Rượu bia*).
   - Khi người dùng đang lưu thuốc trong **Tủ Thuốc** mà ra siêu thị quét hộp sữa, nước ép bưởi, thực phẩm chức năng hay vỉ thuốc mới, màn hình Kết quả tự động bật cảnh báo tương tác thuốc trực tiếp!
