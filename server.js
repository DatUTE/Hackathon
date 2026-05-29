require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { getPlanetsForPerson } = require('./services/astrologyApiIo');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const PORT = process.env.PORT || 3000;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const ASTROLOGY_API_KEY = (process.env.ASTROLOGY_API_KEY || process.env.ASTROLOGY_API_IO_KEY || '').trim();

// Western sun sign by date (day/month)
const SUN_SIGN_RANGES = [
  { sign: 'Ma Kết', start: [22, 12], end: [19, 1] },
  { sign: 'Bảo Bình', start: [20, 1], end: [18, 2] },
  { sign: 'Song Ngư', start: [19, 2], end: [20, 3] },
  { sign: 'Bạch Dương', start: [21, 3], end: [19, 4] },
  { sign: 'Kim Ngưu', start: [20, 4], end: [20, 5] },
  { sign: 'Song Tử', start: [21, 5], end: [20, 6] },
  { sign: 'Cự Giải', start: [21, 6], end: [22, 7] },
  { sign: 'Sư Tử', start: [23, 7], end: [22, 8] },
  { sign: 'Xử Nữ', start: [23, 8], end: [22, 9] },
  { sign: 'Thiên Bình', start: [23, 9], end: [22, 10] },
  { sign: 'Bọ Cạp', start: [23, 10], end: [21, 11] },
  { sign: 'Nhân Mã', start: [22, 11], end: [21, 12] },
];

function getSunSignFromDate(birthDate) {
  if (!birthDate || typeof birthDate !== 'string') return null;
  const s = birthDate.trim().replace(/-/g, '/');
  const parts = s.split('/').map((p) => parseInt(p, 10)).filter((n) => !Number.isNaN(n));
  if (parts.length !== 3) return null;
  let day, month;
  if (parts[0] >= 1000) {
    month = parts[1];
    day = parts[2];
  } else {
    day = parts[0];
    month = parts[1];
  }
  for (const r of SUN_SIGN_RANGES) {
    const [startDay, startMonth] = r.start;
    const [endDay, endMonth] = r.end;
    if (startMonth === endMonth) {
      if (month === startMonth && day >= startDay && day <= endDay) return r.sign;
    } else {
      if (month === startMonth && day >= startDay) return r.sign;
      if (month === endMonth && day <= endDay) return r.sign;
    }
  }
  return null;
}

function buildPrompt(person1, person2, realPlanets = null) {
  const p1 = realPlanets?.person1;
  const p2 = realPlanets?.person2;
  if (p1 && p2) {
    return `Bạn là chuyên gia phân tích tử vi công việc (Western astrology). Đã có sẵn vị trí hành tinh chính xác của hai người (từ API sao số). Bạn CHỈ cần đưa ra điểm số và phân tích tương thích công việc, KHÔNG cần đưa lại person1/person2.

Người 1 - ${person1.name}: sinh ${person1.birthTime} ngày ${person1.birthDate} tại ${person1.birthPlace}.
Vị trí hành tinh: Mặt trời ${p1.sun}, Mặt trăng ${p1.moon}, Cung mọc ${p1.rising}, Sao Thủy ${p1.mercury}, Sao Kim ${p1.venus}, Sao Hỏa ${p1.mars}, Sao Mộc ${p1.jupiter}, Sao Thổ ${p1.saturn}.

Người 2 - ${person2.name}: sinh ${person2.birthTime} ngày ${person2.birthDate} tại ${person2.birthPlace}.
Vị trí hành tinh: Mặt trời ${p2.sun}, Mặt trăng ${p2.moon}, Cung mọc ${p2.rising}, Sao Thủy ${p2.mercury}, Sao Kim ${p2.venus}, Sao Hỏa ${p2.mars}, Sao Mộc ${p2.jupiter}, Sao Thổ ${p2.saturn}.

Hãy trả về ĐÚNG MỘT JSON (không markdown, không giải thích ngoài JSON) với cấu trúc:
{
  "score": <số từ 0 đến 100, phải khác nhau tùy cặp>,
  "detailedScores": {
    "communication": <0-100>,
    "trust": <0-100>,
    "collaboration": <0-100>,
    "vision": <0-100>,
    "conflictResolution": <0-100>,
    "workStyle": <0-100>
  },
  "compatibility": {
    "vision": "string mô tả tầm nhìn",
    "workStyle": "string mô tả phong cách làm việc",
    "communication": "string mô tả giao tiếp",
    "conflicts": "string mô tả khuyết điểm/xung đột"
  },
  "advice": [ { "title": "string", "content": "string" }, tối đa 3 phần tử ]
}
Không có trường person1, person2 trong JSON.`;
  }

  return `Bạn là chuyên gia phân tích tử vi công việc (Western astrology). Phân tích chi tiết tương thích công việc của hai người dựa trên thông tin sau. 

Người 1: ${person1.name}, sinh lúc ${person1.birthTime} ngày ${person1.birthDate} tại ${person1.birthPlace}.
Người 2: ${person2.name}, sinh lúc ${person2.birthTime} ngày ${person2.birthDate} tại ${person2.birthPlace}.

Hãy trả về ĐÚNG MỘT JSON (không markdown, không giải thích ngoài JSON) với cấu trúc:
{
  "score": <số từ 0 đến 100, phải khác nhau tùy cặp, không cố định 62>,
  "person1": { "sun": "tên cung tiếng Việt", "moon": "...", "rising": "...", "mercury": "...", "venus": "...", "mars": "...", "jupiter": "...", "saturn": "..." },
  "person2": { "sun": "...", "moon": "...", "rising": "...", "mercury": "...", "venus": "...", "mars": "...", "jupiter": "...", "saturn": "..." },
  "compatibility": { "vision": "string", "workStyle": "string", "communication": "string", "conflicts": "string" },
  "advice": [ { "title": "string", "content": "string" }, tối đa 3 phần tử ]
}
Tên cung dùng tiếng Việt: Bạch Dương, Kim Ngưu, Song Tử, Cự Giải, Sư Tử, Xử Nữ, Thiên Bình, Bọ Cạp, Nhân Mã, Ma Kết, Bảo Bình, Song Ngư. Cung mọc (rising) phải tính từ giờ và nơi sinh; nếu không chắc có thể dùng cung Mặt trời hoặc "—".`;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseChatGPTResponse(text) {
  if (!text || typeof text !== 'string') return null;
  let raw = text.trim();
  const jsonBlock = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (jsonBlock) raw = jsonBlock[1].trim();
  return JSON.parse(raw);
}

function ensureRising(planetObj, sunSign) {
  const rising = planetObj?.rising;
  if (rising === 'N/A' || rising === '' || rising == null) {
    return { ...planetObj, rising: sunSign || '—' };
  }
  return planetObj;
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true, message: 'Backend astrology đang chạy' });
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'astrology-nft-completed_last.html'));
});

app.post('/api/analyze', async (req, res) => {
  try {
    const { person1, person2 } = req.body || {};
    const required = ['name', 'birthTime', 'birthDate', 'birthPlace'];
    for (const key of ['person1', 'person2']) {
      const p = key === 'person1' ? person1 : person2;
      if (!p || typeof p !== 'object') {
        return res.status(400).json({ success: false, error: `Thiếu ${key}.` });
      }
      for (const field of required) {
        if (!(field in p) || (typeof p[field] === 'string' && !p[field].trim())) {
          return res.status(400).json({ success: false, error: `${key} thiếu trường: ${field}.` });
        }
      }
    }
    console.log('Request received:', { person1: person1.name, person2: person2.name });

    let apiPlanets1 = null;
    let apiPlanets2 = null;
    if (ASTROLOGY_API_KEY) {
      try {
        console.log('Calling Astrology API (api.astrology-api.io) for positions...');
        apiPlanets1 = await getPlanetsForPerson(ASTROLOGY_API_KEY, person1);
        await delay(800);
        apiPlanets2 = await getPlanetsForPerson(ASTROLOGY_API_KEY, person2);
        console.log('Astrology API positions received for both persons');
      } catch (err) {
        console.warn('Astrology API failed, falling back to ChatGPT only:', err.message);
        apiPlanets1 = null;
        apiPlanets2 = null;
      }
    }

    if (!OPENAI_API_KEY) {
      return res.status(500).json({ success: false, error: 'Chưa cấu hình OPENAI_API_KEY.' });
    }

    const OpenAI = require('openai');
    const openai = new OpenAI({ apiKey: OPENAI_API_KEY });

    const realPlanets = (apiPlanets1 && apiPlanets2)
      ? { person1: apiPlanets1, person2: apiPlanets2 }
      : null;
    const prompt = buildPrompt(person1, person2, realPlanets);
    console.log('Send API to ChatGPT');
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 4000,
      temperature: 0.3,
    });
    const content = completion?.choices?.[0]?.message?.content;
    console.log('ChatGPT response received');

    let parsed = parseChatGPTResponse(content);
    if (!parsed) {
      console.error('Full response:', content);
      return res.status(500).json({ success: false, error: 'Không parse được JSON từ ChatGPT.' });
    }

    if (realPlanets) {
      parsed.person1 = apiPlanets1;
      parsed.person2 = apiPlanets2;
    } else {
      const sun1 = getSunSignFromDate(person1.birthDate);
      const sun2 = getSunSignFromDate(person2.birthDate);
      if (parsed.person1) {
        if (sun1) parsed.person1.sun = sun1;
        parsed.person1 = ensureRising(parsed.person1, parsed.person1?.sun || sun1);
      }
      if (parsed.person2) {
        if (sun2) parsed.person2.sun = sun2;
        parsed.person2 = ensureRising(parsed.person2, parsed.person2?.sun || sun2);
      }
    }

    const score = parsed.score != null ? parsed.score : 0;
    if (!parsed.detailedScores && typeof score === 'number') {
      parsed.detailedScores = {
        communication: Math.max(0, Math.min(100, score + 5)),
        trust: Math.max(0, Math.min(100, score - 3)),
        collaboration: Math.max(0, Math.min(100, score + 2)),
        vision: Math.max(0, Math.min(100, score - 2)),
        conflictResolution: Math.max(0, Math.min(100, score + 4)),
        workStyle: Math.max(0, Math.min(100, score - 1)),
      };
    }

    return res.json({ success: true, results: parsed });
  } catch (err) {
    console.error('POST /api/analyze error:', err);
    res.status(500).json({ success: false, error: err.message || 'Lỗi server.' });
  }
});

app.listen(PORT, () => {
  const url = `http://localhost:${PORT}`;
  console.log('');
  console.log('========================================');
  console.log('  Server đang chạy:', url);
  console.log('========================================');
  console.log('');
  console.log('  Bước 1: Mở trình duyệt và truy cập:', url);
  console.log('  Bước 2: Nhập đầy đủ thông tin hai người (tên, ngày/giờ/nơi sinh)');
  console.log('  Bước 3: Bấm "Phân tích tương thích"');
  console.log('  → Chỉ khi bấm Phân tích, app mới gọi API (Astrology API positions → ChatGPT).');
  if (ASTROLOGY_API_KEY) console.log('  Astrology API (api.astrology-api.io): bật');
  else console.log('  Astrology API: tắt (không có ASTROLOGY_API_KEY)');
  console.log('========================================');
  console.log('');

  const { exec } = require('child_process');
  let cmd;
  if (process.platform === 'win32') {
    cmd = `start "" "${url}"`;
  } else if (process.platform === 'darwin') {
    cmd = `open "${url}"`;
  } else {
    cmd = `xdg-open "${url}"`;
  }
  exec(cmd, (err) => { if (err) console.log('  (Tự mở trình duyệt thất bại — hãy mở thủ công:', url, ')'); });
});
