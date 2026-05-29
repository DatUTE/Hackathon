# Tài liệu dự án – Astrology App (Backend + Web UI)

## 1. Tổng quan

Ứng dụng **Phân tích Tử Vi Công Việc** gồm:

- **Backend (Node.js/Express)**: Thu thập thông tin từ form Web UI, ghép vào prompt mẫu, gửi request lên **ChatGPT (OpenAI)**, parse kết quả JSON và trả về cho Web UI.
- **Web UI (HTML/React)**: Form nhập thông tin hai người (tên, giờ/ngày/nơi sinh), gửi lên backend, hiển thị điểm hòa hợp, bản đồ sao, phân tích và lời khuyên.
- **Trang chính (Web UI + NFT)**: Hiện tại dùng **`astrology-nft-completed_last.html`** — form phân tích, gửi backend, hiển thị kết quả, **Connect Wallet** (MetaMask) và **Mint NFT Certificate** lên Base Sepolia.

**Luồng tổng quát:**  
Web UI (form) → POST `/api/analyze` → Backend → OpenAI → Parse JSON → Hiển thị kết quả. Sau đó (tùy chọn): Connect Wallet → Mint NFT Certificate trên Base Sepolia.

---

## 2. Kiến trúc hệ thống

Trang chính: **astrology-nft-completed_last.html** (Web UI + Connect Wallet + Mint NFT Certificate).

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│  Web UI (astrology-nft-completed_last.html)                                            │
│  ┌─────────────────┐  ┌──────────────────┐  ┌────────────────────┐                     │
│  │ Form + Phân tích│  │ Connect Wallet   │  │ Mint NFT           │                     │
│  └────────┬────────┘  └────────┬─────────┘  └──────────┬─────────┘                     │
└───────────┼────────────────────┼───────────────────────┼───────────────────────────────┘
            │                    │                         │
            │ send               │ send                    │ send
            │ POST { person1,    │ eth_requestAccounts     │ mintCompatibilityCertificate
            │       person2 }    │ wallet_switchChain      │ (tx)
            ▼                    ▼                         ▼
     ┌──────────────┐    ┌──────────────┐         ┌──────────────────┐
     │   Backend    │    │   MetaMask   │         │  Base Sepolia   │
     │  (Express)   │    │  (Extension) │         │ Smart Contract  │
     └──────┬───────┘    └──────┬───────┘         └────────┬─────────┘
            │ receive           │ receive                 │ receive
            │ { success,        │ accounts,               │ receipt,
            │   results }       │ chainId                 │ txHash
            ▲                   ▲                         ▲
            │ send              │                         │
            │ prompt (API)      │                         │
            ▼                   │                         │
     ┌──────────────┐           │                         │
     │   ChatGPT    │           │                         │
     │ (gpt-4o-mini)│           │                         │
     └──────┬───────┘           │                         │
            │ receive           │                         │
            │ JSON response     │                         │
            ▲                   │                         │
     (Web UI nhận results) (Web UI nhận (Web UI nhận
      và hiển thị kết quả)   địa chỉ ví)  link explorer)
```

**Luồng có cặp send/receive:**

| Khối A | Khối B | Send (A → B) | Receive (B → A) |
|--------|--------|----------------|------------------|
| Web UI (Form) | Backend | POST `/api/analyze` với `{ person1, person2 }` | `{ success, results }` (score, person1, person2, compatibility, advice) |
| Backend | ChatGPT (OpenAI) | Gửi prompt (API request) | Nhận nội dung JSON (API response) |
| Backend | Web UI | Gửi HTTP response `res.json({ success, results })` sau khi receive từ ChatGPT và parse xong | Web UI nhận `data.results`, **cập nhật (update)** giao diện và hiển thị kết quả |
| Web UI (Connect Wallet) | MetaMask | `eth_requestAccounts`, `wallet_switchEthereumChain` | `accounts`, `chainId` |
| Web UI (Mint NFT) | MetaMask → Base Sepolia | Giao dịch ký (ethers.js gọi contract) | MetaMask trả tx; sau khi confirm: receipt, txHash (Web UI hiển thị link explorer) |

- **Backend receive từ ChatGPT → có update lại cho Web UI:** Có. Backend nhận JSON từ ChatGPT, parse (loại bỏ markdown nếu có), rồi trả về cho Web UI qua response HTTP: `{ success: true, results }`. Web UI nhận `data.results` và cập nhật giao diện (điểm, bản đồ sao, compatibility, advice).
- **Web UI**: Trang duy nhất dùng chính: `astrology-nft-completed_last.html`. Gọi API qua `window.location.origin`; Connect Wallet và Mint NFT chạy hoàn toàn trên browser (không qua backend).
- **Form + Phân tích**: Gửi POST `/api/analyze` với `person1`, `person2` → Backend build prompt → **Backend send** tới ChatGPT → **Backend receive** response từ ChatGPT → Backend parse → **Backend gửi lại (update)** Web UI bằng `res.json({ success, results })` → Web UI hiển thị điểm, bản đồ sao, compatibility, advice.
- **Connect Wallet**: Web UI gọi `window.ethereum` (MetaMask) — `eth_requestAccounts`, `eth_chainId`, `wallet_switchEthereumChain` / `wallet_addEthereumChain` để chuyển sang Base Sepolia. Trạng thái: địa chỉ ví, đúng mạng.
- **Mint NFT Certificate**: Sau khi có kết quả và đã connect ví đúng mạng, Web UI dùng ethers.js gọi smart contract trên Base Sepolia (`mintCompatibilityCertificate`). MetaMask ký và gửi giao dịch; contract mint NFT chứng chỉ tương thích cho ví người dùng.
- **Backend**: Chỉ phục vụ `/api/analyze` và file tĩnh; không tham gia Connect Wallet hay Mint NFT.
- **OpenAI**: Nhận prompt, trả nội dung JSON (có thể bọc trong markdown code block).

---

## 3. Cấu trúc thư mục & file

| Đường dẫn | Mô tả |
|-----------|--------|
| `server.js` | Entry backend: Express, CORS, route `/api/analyze`, build prompt, gọi OpenAI, parse JSON, serve static `public/`. |
| `package.json` | Dependencies: `express`, `cors`, `dotenv`, `openai`. Scripts: `start`, `dev`. |
| `.env` | Biến môi trường (không commit): `OPENAI_API_KEY`, `PORT`. Tạo từ `.env.example`. |
| `.env.example` | Mẫu cấu hình: `OPENAI_API_KEY`, `PORT`. |
| `public/` | Thư mục file tĩnh do Express serve. |
| `public/astrology-nft-completed_last.html` | **Trang chính (đang dùng)**: form 2 người, gửi `/api/analyze`, hiển thị kết quả, **Connect Wallet** (MetaMask), **Mint NFT Certificate** (Base Sepolia, contract `mintCompatibilityCertificate`). |
| `public/astrology-app-v4.html` | Trang Web UI thuần: form, `/api/analyze`, hiển thị kết quả (không có NFT). |
| `public/astrology-app-v4-with-detailed-scores.html` | Trang Web UI với điểm chi tiết 10 tiêu chí; gửi `/api/analyze` (không có NFT). |
| `public/astrology-nft-complete__1_.html` | Trang Web UI + NFT (bản cũ, tham khảo). |
| `README.md` | Hướng dẫn nhanh: cấu hình, chạy, URL. |
| `DOCUMENTATION.md` | Tài liệu chi tiết (file này). |

---

## 4. API Backend

### 4.1. POST `/api/analyze`

**Mục đích:** Nhận thông tin hai người, gửi prompt lên ChatGPT, parse kết quả và trả về JSON cho Web UI.

**Request**

- **Method:** `POST`
- **Headers:** `Content-Type: application/json`
- **Body (JSON):**

```json
{
  "person1": {
    "name": "string",
    "birthTime": "string",
    "birthDate": "string",
    "birthPlace": "string"
  },
  "person2": {
    "name": "string",
    "birthTime": "string",
    "birthDate": "string",
    "birthPlace": "string"
  }
}
```

- **Validation:** Backend kiểm tra có đủ `person1`, `person2` và đủ 4 trường trên mỗi object. Thiếu thì trả `400` và message lỗi tương ứng.

**Response thành công (200)**

```json
{
  "success": true,
  "results": {
    "score": 75,
    "person1": {
      "sun": "Song Tử",
      "moon": "Song Tử",
      "rising": "Xử Nữ",
      "mercury": "Song Tử",
      "venus": "Song Tử",
      "mars": "Kim Ngưu",
      "jupiter": "Ma Kết",
      "saturn": "Bạch Dương"
    },
    "person2": { ... },
    "compatibility": {
      "vision": "string",
      "workStyle": "string",
      "communication": "string",
      "conflicts": "string"
    },
    "advice": [
      { "title": "string", "content": "string" },
      ...
    ]
  }
}
```

**Response lỗi (4xx/5xx)**

```json
{
  "success": false,
  "error": "Mô tả lỗi"
}
```

- **400:** Thiếu `person1`/`person2` hoặc thiếu trường bắt buộc.
- **500:** Chưa cấu hình `OPENAI_API_KEY`, OpenAI lỗi, hoặc không parse được JSON từ ChatGPT.

### 4.2. GET `/api/health`

- **Mục đích:** Kiểm tra backend đang chạy.
- **Response:** `{ "ok": true, "message": "Backend astrology đang chạy" }`.

---

## 5. Luồng xử lý trong Backend

1. Nhận `POST /api/analyze`, đọc `req.body` → validate `person1`, `person2`.
2. Kiểm tra `process.env.OPENAI_API_KEY`; không có thì trả 500.
3. **Build prompt:** Hàm `buildPrompt(person1, person2)` tạo nội dung gồm:
   - Thông tin hai người (tên, giờ/ngày/nơi sinh).
   - Yêu cầu trả về đúng format JSON (score, person1/person2 với 8 hành tinh, compatibility, advice).
   - Thang điểm 0–100 và quy tắc phân tích (8 hành tinh, tối đa 3 lời khuyên, v.v.).
4. Gọi **OpenAI Chat Completions** (model `gpt-4o-mini`, `max_tokens: 4000`, `temperature: 0.3`).
5. **Parse response:** Hàm `parseChatGPTResponse(text)`:
   - Lấy nội dung text từ `choices[0].message.content`.
   - Nếu có block ` ```json ... ``` ` thì lấy phần bên trong; không thì dùng toàn bộ text.
   - `JSON.parse()` → object kết quả.
6. Trả về `{ success: true, results: parsedObject }`. Nếu bất kỳ bước nào lỗi thì trả `{ success: false, error: message }` và status code phù hợp.

---

## 6. Cấu hình & biến môi trường

| Biến | Bắt buộc | Mô tả |
|------|-----------|--------|
| `OPENAI_API_KEY` | Có | API key OpenAI (ChatGPT). Lấy tại [OpenAI API Keys](https://platform.openai.com/api-keys). |
| `PORT` | Không | Port chạy server. Mặc định: `3000`. |

- Tạo file `.env` từ `.env.example`, điền `OPENAI_API_KEY`.
- Backend đọc qua `require('dotenv').config()` trong `server.js`.

---

## 7. Hướng dẫn cài đặt & chạy

1. **Clone/copy project**, mở terminal tại thư mục gốc.
2. **Cấu hình:**  
   `cp .env.example .env` (hoặc tạo `.env` thủ công), mở `.env` và gán `OPENAI_API_KEY=sk-...`.
3. **Cài dependency:**  
   `npm install`
4. **Chạy backend:**  
   `npm start`  
   Server chạy tại `http://localhost:3000` (hoặc port trong `PORT`).
5. **Mở Web UI:**  
   Trình duyệt truy cập: **http://localhost:3000/astrology-app-v4.html**.

**Lưu ý:** Web UI phải mở qua URL backend (ví dụ `http://localhost:3000/...`). Mở file HTML trực tiếp (`file:///...`) sẽ không gọi được `/api/analyze` do same-origin.

---

## 8. Web UI – Form & Kết quả

### 8.1. Form nhập liệu

- **Người thứ nhất / Người thứ hai**, mỗi người có:
  - Danh xưng / Tên
  - Giờ sinh (ví dụ HH:MM)
  - Ngày sinh (ví dụ DD/MM/YYYY)
  - Nơi sinh
- Nút **「Phân tích ngay」** gửi `POST /api/analyze` với `{ person1, person2 }` (state React tương ứng). Frontend validate đủ trường trước khi gửi.

### 8.2. Hiển thị kết quả

- **Điểm (score):** 0–100 và nhãn (Rất hợp / Hợp / Vừa vừa / Cần nỗ lực / Không hợp) + mô tả ngắn.
- **Bản đồ sao từng người:** 8 hành tinh (sun, moon, rising, mercury, venus, mars, jupiter, saturn) với tên cung hoàng đạo.
- **Compatibility:** 4 mục (vision, workStyle, communication, conflicts).
- **Advice:** Tối đa 3 card (title + content).
- **Xuất Excel:** Dùng thư viện XLSX trên frontend để export dữ liệu đã hiển thị.
- **Database (localStorage):** Mỗi lần phân tích thành công, Web UI lưu bản ghi (person1, person2, results) vào localStorage và có tab/màn hình xem danh sách, xuất database, xóa database.

### 8.3. Gọi API từ Web UI

- URL: `${window.location.origin}/api/analyze` (cùng origin với trang).
- Method: `POST`, header `Content-Type: application/json`, body: `JSON.stringify({ person1, person2 })`.
- Thành công: `data.success === true` → dùng `data.results` để set state và hiển thị; đồng thời gọi `saveToDatabase(...)`.
- Lỗi: `!response.ok || !data.success` → `setError(data.error || 'API call failed')`.

---

## 9. Format dữ liệu chi tiết

### 9.1. Prompt gửi lên ChatGPT

- Nội dung do `buildPrompt(person1, person2)` tạo: mô tả hai người + yêu cầu trả về đúng một JSON với cấu trúc cố định (score, person1, person2, compatibility, advice).
- Các trường `compatibility` và `advice` có thể chứa tên người (person1.name, person2.name) trong ví dụ prompt.

### 9.2. Kỳ vọng response từ ChatGPT

- Một JSON object có:
  - `score`: number (0–100).
  - `person1`, `person2`: object với các key `sun`, `moon`, `rising`, `mercury`, `venus`, `mars`, `jupiter`, `saturn` (giá trị là tên cung tiếng Việt).
  - `compatibility`: object với `vision`, `workStyle`, `communication`, `conflicts` (string).
  - `advice`: array tối đa 3 phần tử, mỗi phần tử `{ title, content }`.

### 9.3. Parse response

- Backend chấp nhận response là raw JSON hoặc JSON nằm trong markdown code block (ví dụ ` ```json ... ``` `).
- Sau khi parse, toàn bộ object được trả về trong `results`; Web UI dùng trực tiếp để render (score, person1, person2, compatibility, advice).

---

## 10. Xử lý lỗi

- **Backend:**  
  - Thiếu body/trường → 400 + `success: false`, `error` mô tả.  
  - Thiếu `OPENAI_API_KEY` → 500 + message cấu hình.  
  - OpenAI lỗi hoặc parse JSON lỗi → 500 + message lỗi (hoặc message từ OpenAI).  
  - Mọi exception trong route được catch, log và trả JSON lỗi.
- **Web UI:**  
  - Khi `!response.ok || !data.success`, dùng `data.error` (hoặc message mặc định) để `setError(...)` và hiển thị trong vùng error.

---

## 11. Connect Wallet & Mint NFT Certificate

Trang chính **`public/astrology-nft-completed_last.html`** có tính năng **kết nối ví** (MetaMask) và **mint NFT chứng chỉ tương thích** lên Base Sepolia. Backend không tham gia; toàn bộ xử lý Connect Wallet và Mint NFT ở phía trình duyệt (MetaMask + ethers.js).

### 11.1. Connect Wallet (MetaMask)

- **Mục đích:** Cho phép người dùng kết nối ví MetaMask để sau đó có thể mint NFT.
- **Luồng:**
  1. Kiểm tra `window.ethereum` (MetaMask). Nếu không có → thông báo cài MetaMask, mở link https://metamask.io/download/.
  2. Gọi `eth_requestAccounts` để lấy danh sách tài khoản (trình duyệt hiện popup xác nhận).
  3. Lấy `eth_chainId` để kiểm tra mạng hiện tại.
  4. Nếu chưa đúng **Base Sepolia** (chainId `0x14a34` / 84532): gọi `wallet_switchEthereumChain`; nếu mạng chưa có trong MetaMask thì `wallet_addEthereumChain` với RPC `https://sepolia.base.org` và thông tin Base Sepolia.
  5. Lưu địa chỉ ví (`walletAddress`), set `walletConnected = true`, `networkCorrect = true` nếu chainId đúng.
- **Auto-connect:** Trên load trang, có thể gọi `eth_accounts` (không popup) để tự kết nối lại nếu user đã từng connect.
- **Listeners:** `accountsChanged` và `chainChanged` (khi đổi chain thì reload trang theo khuyến nghị MetaMask).

### 11.2. Mint NFT Certificate

- **Mục đích:** Sau khi có kết quả phân tích, user có thể mint một NFT “chứng chỉ tương thích” trên **Base Sepolia** (testnet).
- **Điều kiện:** Đã Connect Wallet; mạng đúng Base Sepolia; đã có kết quả phân tích (score, person1, person2, detailedScores).
- **Cấu hình trong code (NFT trang):**
  - **Contract address:** Ví dụ `NFT_CONTRACT_ADDRESS` (cần cập nhật sau khi deploy/verify contract trên Base Sepolia).
  - **ABI:** Gồm ít nhất `mintCompatibilityCertificate(...)` và `balanceOf(address)`. Phiên bản `astrology-nft-completed_last.html` dùng hàm:
    - `mintCompatibilityCertificate(overallScore, person1Name, person1Sign, person2Name, person2Sign, physicalScore, emotionalScore, intellectualScore, overallPercentage)` → returns `uint256` (tokenId).
  - **Library:** `ethers` (ethers v5, qua CDN) — `Web3Provider(window.ethereum)`, `Contract(address, ABI, signer)`.
- **Luồng mint:**
  1. Kiểm tra `walletConnected` và `networkCorrect`; nếu chưa đúng mạng có thể gọi `switchToBaseSepolia()`.
  2. Tạo `provider` (Web3Provider) và `signer` từ `window.ethereum`.
  3. Tạo instance contract với `NFT_CONTRACT_ADDRESS`, `NFT_ABI`, `signer`.
  4. Chuẩn bị tham số từ kết quả phân tích: `overallScore` (score), tên và cung (sun sign) hai người, map `detailedScores` sang physical/emotional/intellectual (ví dụ workStyle, trust, communication), `overallPercentage` = score.
  5. Gọi `nftContract.mintCompatibilityCertificate(...)` → nhận transaction `tx`.
  6. `await tx.wait()` chờ confirm; sau đó hiển thị modal thành công với link explorer (BaseScan) và link OpenSea testnet profile.
- **Lỗi thường gặp:** User từ chối tx (code 4001); insufficient funds (cần ETH test từ Base Sepolia faucet); execution reverted (contract từ chối); UNPREDICTABLE_GAS_LIMIT (contract/address sai). UI hiển thị thông báo lỗi tương ứng.

### 11.3. UI liên quan

- **Wallet section:** Nút “Kết nối MetaMask để Mint NFT” khi chưa connect; khi đã connect hiển thị badge địa chỉ ví (rút gọn) và cảnh báo “Chuyển sang mạng Base Sepolia” nếu sai mạng.
- **NFT button:** Nút “Mint NFT Certificate” chỉ hiện khi đã connect ví, đúng mạng và đã có kết quả phân tích.
- **NFT Modal:** Popup xác nhận mint, hiển thị metadata (score, các điểm chi tiết), nút “Mint ngay (FREE)” (vẫn cần trả gas). Sau khi mint thành công: thông báo + link tx trên explorer + link OpenSea.

### 11.4. Yêu cầu phía người dùng

- Cài extension **MetaMask** (hoặc ví tương thích EIP-1193).
- Chuyển sang mạng **Base Sepolia** (testnet).
- Có **ETH test** trên Base Sepolia (lấy từ faucet, ví dụ Base Sepolia faucet) để trả phí gas cho giao dịch mint.

---

## 12. Mở rộng & bảo trì

- **Đổi model OpenAI:** Trong `server.js`, sửa tham số `model` khi gọi `openai.chat.completions.create` (ví dụ `gpt-4o`, `gpt-4-turbo`).
- **Thêm trường form:** Cập nhật object person (frontend + backend validation) và nội dung `buildPrompt` để đưa trường mới vào prompt; nếu format JSON trả về thay đổi thì cập nhật parse và Web UI hiển thị.
- **Thêm endpoint:** Định nghĩa route mới trong `server.js` (ví dụ GET/POST khác cho báo cáo, export từ server, v.v.).
- **CORS:** Hiện tại `app.use(cors())` cho phép mọi origin; nếu cần giới hạn domain, cấu hình `cors({ origin: '...' })`.
- **NFT:** Đổi contract address/ABI trong file HTML NFT khi deploy contract mới; cập nhật `mintCompatibilityCertificate` params nếu contract thay đổi.

---

*Tài liệu cập nhật theo cấu trúc hiện tại của dự án Astrology App (Backend + Web UI + Connect Wallet & Mint NFT Certificate).*
