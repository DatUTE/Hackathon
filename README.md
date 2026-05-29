# Astrology App – Backend + Web UI

Backend thu thập thông tin từ web UI (form tử vi), gửi prompt lên **ChatGPT** (OpenAI), parse kết quả và trả về hiển thị trên web UI.

## Cấu trúc

- **`server.js`** – Backend Express:
  - `POST /api/analyze`: nhận `{ person1, person2 }`, build prompt mẫu, gọi OpenAI, parse JSON, trả về `{ success, results }`.
  - Phục vụ file tĩnh trong `public/`.
- **`public/astrology-app-v4.html`** – Web UI (mockup): form nhập thông tin 2 người, gửi lên backend, hiển thị kết quả (điểm, hành tinh, hòa hợp, lời khuyên).

## Chạy thử

1. **Cấu hình API key**
   - Copy `.env.example` thành `.env`.
   - Trong `.env` điền `OPENAI_API_KEY=sk-...` (lấy tại [OpenAI API Keys](https://platform.openai.com/api-keys)).

2. **Cài dependency và chạy backend**
   ```bash
   npm install
   npm start
   ```

3. **Mở Web UI**
   - Mở trình duyệt: **http://localhost:3000/astrology-app-v4.html**
   - Điền đầy đủ thông tin 2 người → bấm **Phân tích ngay** → kết quả hiển thị sau khi ChatGPT trả về.

**Lưu ý:** Cần mở qua `http://localhost:3000/...` (backend đang chạy). Mở trực tiếp file HTML (`file:///...`) sẽ không gọi được API.
