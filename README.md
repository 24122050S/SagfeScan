# 🗺️ Lộ Trình Phát Triển: Ứng Dụng Quét Xung Đột Thành Phần (SafeScan AI)

> **Mục tiêu:** Xây dựng ứng dụng Web dạng PWA (Progressive Web App) chạy trực tiếp trên trình duyệt điện thoại. Người dùng cài hồ sơ cá nhân 1 lần, giơ camera chụp vỏ hộp/nhãn bao bì, AI trả kết quả cảnh báo **Đỏ / Vàng / Xanh** trong 3 giây.

---

## 🏗️ Tổng Quan Tech Stack

* **Mobile App (Android & iOS):** React Native + Expo SDK (`mobile/`), hỗ trợ quét Camera/Mã vạch trực tiếp, Từ điển >220 chất Offline, Đặt lên bàn cân, Smart Swap Affiliate, Thực đơn du lịch 5 thứ tiếng, Tủ đồ & Truy tìm kích ứng 48h, Hộ chiếu dị ứng QR và Ghép nhãn cong thân chai.
* **Web PWA & Backend Proxy:** Next.js 16 (App Router + TypeScript + Tailwind CSS v4) cung cấp bản Web PWA, API Proxy có giới hạn tần suất (`/api/analyze`), Kho Mã Vạch Cộng Đồng (`/api/barcode-cache`) và trang xem Hộ chiếu dị ứng song ngữ (`/passport`).
* **AI Processing:** Gemini Flash Vision (`gemini-flash-latest` kèm chuỗi model dự phòng tự động).
* **Lưu trữ riêng tư:** `AsyncStorage` (trên Mobile) & `localStorage` (trên Web) — chi phí lưu trữ hồ sơ cá nhân `$0`.

---

## 📍 Giai Đoạn 1: Chuẩn Bị & Khởi Tạo Dự Án (Thời gian: 1 - 2 giờ)

### Step 1.1: Tạo cấu trúc thư mục & File quy tắc cho AI
- [x] Khởi tạo dự án Next.js/React đơn giản.
- [x] Tạo file `PRD.md` chứa mô tả sản phẩm để AI IDE (Cursor/Antigravity) luôn đọc hiểu ngữ cảnh.
- [ ] Xin API Key miễn phí từ **Google AI Studio** (cho mô hình Gemini Flash — có thể nhập trực tiếp trên giao diện app hoặc trong `.env.local`).

### Step 1.2: Thiết kế Cấu trúc Dữ liệu (User Profile Schema)
Định nghĩa sẵn dạng dữ liệu hồ sơ cá nhân để AI dễ truy xuất:
```json
{
  "profiles": [
    {
      "id": "p1",
      "name": "Bản thân (Skincare & Thai kỳ)",
      "conditions": ["Đang mang thai tuần 12", "Da nhạy cảm, dễ lên mụn"],
      "active_ingredients": ["Tretinoin 0.05% (buổi tối)", "BHA 2% (2 lần/tuần)"],
      "allergies": ["Cồn khô (Alcohol Denat)", "Hương liệu nhân tạo"]
    },
    {
      "id": "p2",
      "name": "Bé Bi (Ăn uống)",
      "conditions": ["Dị ứng đạm sữa bò", "Bất dung nạp Lactose"],
      "active_ingredients": [],
      "allergies": ["Whey Protein", "Milk Powder", "Casein"]
    }
  ]
}
```

---

## 📍 Giai Đoạn 2: Xây Dựng Bản MVP Core (Thời gian: 1 ngày)

### Step 2.1: Màn hình Quản lý Hồ sơ Sức khỏe (Profile Setup UI)
- [x] Giao diện dạng thẻ đơn giản: Cho phép thêm/sửa/xóa hồ sơ cá nhân hoặc người thân.
- [x] Các ô nhập liệu nhanh dạng thẻ chọn (Chips): *Đang bầu, Đang cho con bú, Dị ứng hạt, Dị ứng hải sản, Đang dùng Retinol/AHA/BHA...*
- [x] Lưu ngay vào `localStorage` khi nhấn "Lưu hồ sơ".

### Step 2.2: Trình Quét Ảnh & Camera (Image Capture UI)
- [x] Nút chụp ảnh trực tiếp qua Camera điện thoại hoặc chọn ảnh từ thư viện.
- [x] Bộ lọc xem trước ảnh (Preview) kèm nút "Gửi AI Phân Tích".
- [x] Nút chọn nhanh: "Quét cho ai?" (Bản thân / Bé Bi / Cả nhà).

### Step 2.3: Tích hợp Gemini Vision API & Viết System Prompt
- [x] Nối API Gemini Flash với cấu trúc Prompt chuẩn hóa (trả về kết quả JSON cứng để dựng giao diện):

> **Prompt mẫu cho AI:**
> *"Phân tích ảnh bao bì sản phẩm này với hồ sơ người dùng: [User Profile JSON]. Tìm các chất gây dị ứng, chất cấm cho thai kỳ, hoặc chất gây xung đột với hoạt chất skincare đang dùng. Trả về JSON gồm: status (RED/YELLOW/GREEN), main_reason, matched_substances (danh sách chất vi phạm & lý do ngắn gọn)."*

---

## 📍 Giai Đoạn 3: Thiết Kế Giao Diện Kết Quả & Trải Nghiệm Người Dùng (Thời gian: 1 ngày)

### Step 3.1: Màn hình Kết quả 3 Giây (Result Dashboard)
- [x] **Khối trạng thái lớn (Hero Status):**
  * 🔴 **ĐỎ (Nguy hiểm / Bất lợi):** Phát hiện xung đột trực tiếp hoặc chất cấm tuyệt đối.
  * 🟡 **VÀNG (Thận trọng):** Có chất dễ gây kích ứng nhẹ hoặc cần dùng cách quãng.
  * 🟢 **XANH (An toàn):** Không phát hiện xung đột với hồ sơ.
- [x] **Khối chi tiết bóc tách (Ingredient Breakdown):**
  * Liệt kê rõ chất nào vi phạm (ví dụ: *Salicylic Acid > 2%* $\rightarrow$ *Không khuyến nghị cho mẹ bầu*).
  * Giải thích ngắn gọn bằng tiếng Việt đời thường, không dùng thuật ngữ y khoa quá phức tạp.

### Step 3.2: Chế độ Quét Multi-Profile ("Mua hộ cả nhà")
- [x] Màn hình chia tab hoặc 3 dòng kết quả cho 3 người cùng lúc nếu người dùng bật chế độ gia đình.

---

## 📍 Giai Đoạn 4: Tối Ưu UX & Tính Năng Phụ Trợ (Thời gian: 2 - 3 ngày)

### Step 4.1: Xử lý ngoại lệ & Tăng tốc độ
- [x] Xử lý trường hợp ảnh mờ/nghiêng: Cảnh báo người dùng chụp lại nếu AI không đọc được chữ.
- [x] Thêm hiệu ứng Scanner (quét tia sáng) trong lúc chờ AI phản hồi để tạo cảm giác mượt mà.
- [x] Lưu lịch sử 20 lần quét gần nhất để xem lại khi không có mạng.

### Step 4.2: Đóng gói PWA (Progressive Web App)
- [x] Tạo file `manifest.json` chứa Biểu tượng App (Icon), Màu nền (Theme Color).
- [x] Thêm Service Worker đơn giản để app mở nhanh và có thể dùng offline xem lịch sử.
- [x] Hướng dẫn cài đặt nhanh cho iOS (Safari $\rightarrow$ Thêm vào MH chính) và Android (Chrome $\rightarrow$ Cài đặt ứng dụng).

---

## 📍 Giai Đoạn 5: Đưa Lên Mạng & Kiểm Thử Rủi Ro (Thời gian: 1 ngày)

- [ ] Deploy ứng dụng lên **Vercel** hoặc **Netlify** (Miễn phí, chỉ mất 1 click).
- [x] Thêm **Dòng miễn trừ trách nhiệm y tế (Medical Disclaimer):** *“Kết quả do AI phân tích nhãn mang tính tham khảo nhanh, không thay thế chẩn đoán từ bác sĩ.”*
- [ ] Thử nghiệm thực tế tại siêu thị/cửa hàng mỹ phẩm với 10 sản phẩm mẫu (thực phẩm đóng hộp, sữa chua, mỹ phẩm chứa BHA/Retinol).

---

## 💡 Hướng Dẫn Vibe Code Theo Lộ Trình Này

Khi bắt đầu code cùng AI (Cursor / Google Antigravity / Claude), bạn chỉ cần làm theo quy tắc **1 Prompt = 1 Bước nhỏ trong Roadmap**:

* **Ví dụ ra lệnh cho Step 2.1:** *"Hãy tạo cho tôi 1 màn hình Form nhập hồ sơ sức khỏe cá nhân bằng React + Tailwind CSS. Lưu dữ liệu vào localStorage với cấu trúc JSON đã định nghĩa trong file roadmap.md."*
* **Ví dụ ra lệnh cho Step 2.3:** *"Viết hàm call API gửi ảnh chụp và User Profile lên Gemini 1.5 Flash, yêu cầu Gemini trả về JSON chứa kết quả phân tích Đỏ/Vàng/Xanh."*


---

## 🚀 Hướng Dẫn Khởi Chạy SafeScan AI

### 1. Chạy môi trường phát triển (Local)
```bash
npm install
npm run dev
```
Sau đó mở trình duyệt tại `http://localhost:3000`.

### 2. Cấu hình Gemini API Key (2 cách linh hoạt)
- **Cách 1 (Khuyên dùng cho cá nhân):** Mở ứng dụng, bấm nút **"Cài đặt API"** ở góc trên bên phải và dán khóa miễn phí lấy từ [Google AI Studio](https://aistudio.google.com/apikey). Khóa được lưu riêng tư trong `localStorage` của máy bạn.
- **Cách 2 (Dùng biến môi trường khi deploy Vercel):** Sao chép `.env.example` thành `.env.local` và điền `GEMINI_API_KEY=...`.
- **Trải nghiệm ngay không cần API Key:** Chọn 1 trong **3 Nhãn Bao Bì Mẫu** ngay trên màn hình chính để kiểm thử luồng cảnh báo **Đỏ / Vàng / Xanh** và chế độ **Cả nhà (Multi-Profile)**.


---

## 📱 Hướng Dẫn Chạy Bản App Điện Thoại (React Native + Expo: Android & iPhone)

Mã nguồn ứng dụng di động gốc (Native Mobile App) nằm trong thư mục `mobile/`.

### Cách 1: Chạy thử trực tiếp trên điện thoại thật trong 1 phút (Không cần cáp)
1. Tải ứng dụng **Expo Go** miễn phí trên điện thoại của bạn:
   - **iPhone (iOS):** Tải **Expo Go** từ App Store.
   - **Android:** Tải **Expo Go** từ CH Play (Google Play).
2. Đảm bảo điện thoại và máy tính kết nối **cùng mạng Wi-Fi** (hoặc dùng chế độ `--tunnel` nếu khác mạng).
3. Chạy lệnh khởi động tại thư mục dự án:
   ```bash
   cd mobile
   npx expo start
   ```
   *(Hoặc nếu khác mạng Wi-Fi / mạng công ty chặn LAN: `npx expo start --tunnel`)*
4. Quét mã **QR Code** hiện trên màn hình Terminal:
   - **Trên iPhone:** Mở ứng dụng **Camera** mặc định, hướng vào mã QR $\rightarrow$ chạm vào thông báo mở trong **Expo Go**.
   - **Trên Android:** Mở ứng dụng **Expo Go** $\rightarrow$ chọn **Scan QR code** và quét mã.

### Cách 2: Xuất file cài đặt `.apk` (Android) hoặc bản cài iOS độc lập (EAS Build)
Dự án đã cấu hình sẵn `mobile/eas.json`, `mobile/app.json` (`com.safescan.ai`) và `mobile/.env.example`:
```bash
cd mobile
# Chạy bộ 39 bài kiểm thử tự động trước khi đóng gói:
npm run test:stability

npm install -g eas-cli
eas login
# Xuất file cài đặt .apk trực tiếp cho máy Android:
eas build -p android --profile preview
# Xuất bản cài cho iOS:
eas build -p ios --profile preview
```
