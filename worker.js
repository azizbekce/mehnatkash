/**
 * MEHNATKAŞ o‘quv markazi — Cloudflare Worker (24/7 Serverless Telegram Bot + Sayt API + KV xotira).
 *
 * Vazifalari:
 * 1. POST /register — Saytdan (https://azizbekce.github.io/mehnatkash/) kelgan arizalarni KV bazaga
 *    saqlaydi va barcha ulangan administratorlarga Telegram orqali yuboradi (admin hali ulanmagan bo'lsa,
 *    navbatda saqlab, admin ulangan zahoti yetkazadi).
 * 2. POST /telegram — 24/7 Telegram Webhook: barcha komandalar, kurslar, narxlar, kalkulyator,
 *    bosqichma-bosqich kursga yozilish, savol yuborish, manzil (GPS) va admin boshqaruvini bajaradi.
 * 3. POST /setup — Bot komandalari, tavsiflari, menyu tugmasi va Telegram webhook'ni sozlaydi.
 * 4. GET /health — Servis holatini tekshirish.
 */

const CENTER_NAME = "MEHNATKAŞ o‘quv markazi";
const PHONE_1 = "+998 90 145 22 55";
const PHONE_2 = "+998 90 525 96 99";
const ADDRESS = "Andijon shahri, Eski shahar, Devonaboy masjidi ro‘parasi";
const MAP_URL = "https://www.google.com/maps/search/?api=1&query=Mehnatkash+Group+Q8PR%2BP7+Andijan";
const LATITUDE = 40.786812;
const LONGITUDE = 72.340938;
const TG_CHANNEL = "https://t.me/mehnatkash_group";
const INSTAGRAM_URL = "https://www.instagram.com/mehnatkash_group";
const YOUTUBE_URL = "https://www.youtube.com/@mehnatkash_group";
const BOT_USERNAME = "mehnatkash_regist_bot";

const COURSES = [
  {
    name: "IT professional",
    emoji: "💻",
    price: 500000,
    desc: "Kompyuter savodxonligi, kompyuterni yig‘ish va ajratish, ichki qismlarini chuqur o‘rganish. Darslar maxsus «Mehnatkash» kitobi asosida o‘tiladi hamda Python dasturlash tili o‘rgatiladi.",
    bullets: [
      "Kompyuter arxitekturasi va barcha ichki qismlar",
      "Kompyuterni mustaqil yig‘ish, ajratish va sozlash",
      "«Mehnatkash» o‘quv qo‘llanmasi asosida tizimli ta’lim",
      "Python dasturlash tili asoslari va amaliy mashqlar"
    ]
  },
  {
    name: "IT havaskor",
    emoji: "🖥",
    price: 400000,
    desc: "Boshlang‘ich daraja: kompyuterning ichki qismlari bilan tanishasiz va ustoz yordamida uni yig‘ish hamda ajratishni amalda o‘rganasiz. Chuqurroq bilim IT professional kursida beriladi.",
    bullets: [
      "Noldan boshlovchilar uchun qulay dastur",
      "Kompyuter qismlari bilan yaqindan tanishuv",
      "Ustoz nazoratida yig‘ish va ajratish amaliyoti",
      "Keyingi bosqich (IT professional) uchun mustahkam poydevor"
    ]
  },
  {
    name: "Robototexnika",
    emoji: "🤖",
    price: 500000,
    desc: "Elektronika noldan o‘rgatiladi: sxema yig‘ish, datchik va motorlar bilan ishlash, mikrokontrollerni dasturlash va o‘z robotingizni yasash.",
    bullets: [
      "Elektronika va sxemotexnika asoslari noldan",
      "Sensorlar (datchiklar), motorlar va modullar bilan ishlash",
      "Mikrokontrollerni dasturlash",
      "Haqiqiy ishlaydigan shaxsiy robot loyihalarini yasash"
    ]
  },
  {
    name: "Ingliz tili",
    emoji: "🇬🇧",
    price: 400000,
    desc: "Boshlang‘ich darajadan: so‘z boyligi, grammatika, tinglab tushunish, o‘qish, yozish va erkin so‘zlashuv mashqlari.",
    bullets: [
      "Grammatika va faol so‘z boyligi (Vocabulary)",
      "Tinglab tushunish (Listening) va o‘qish (Reading)",
      "Yozish (Writing) va erkin muloqot (Speaking)",
      "IELTS / CEFR imtihonlariga mustahkam poydevor"
    ]
  },
  {
    name: "Matematika",
    emoji: "📐",
    price: 400000,
    desc: "Mavzularni asosidan tushunib o‘rganish, mantiqiy fikrlash, masala yechish va imtihonlarga puxta tayyorgarlik.",
    bullets: [
      "Mavzularni formulani yodlab emas, tub mohiyatidan tushunish",
      "Mantiqiy va tahliliy fikrlashni rivojlantirish",
      "Turli darajadagi test va masalalar yechish amaliyoti",
      "Maktab hamda OTM kirish imtihonlariga tayyorgarlik"
    ]
  }
];

const REG_TYPES = ["Sinov darsi", "Doimiy o‘qish"];

const BOT_COMMANDS = [
  { command: "start", description: "🏠 Asosiy menyu va botni boshlash" },
  { command: "kurslar", description: "📚 Kurslar va o‘quv dasturlari haqida" },
  { command: "narxlar", description: "💳 Kurslarning oylik narxlari" },
  { command: "kalkulyator", description: "🧮 O‘qish muddati bo‘yicha to‘lov hisoblash" },
  { command: "yozilish", description: "🚀 Sinov darsi yoki kursga yozilish" },
  { command: "savol", description: "✉️ Markazga savol yoki izoh qoldirish" },
  { command: "manzil", description: "📍 Markaz manzili va xarita" },
  { command: "aloqa", description: "📞 Telefon raqamlar va tarmoqlar" },
  { command: "haqida", description: "ℹ️ Mehnatkash o‘quv markazi haqida" },
  { command: "help", description: "❓ Barcha buyruqlar va yordam" }
];

const BOT_DESCRIPTION =
  "👋 Assalomu alaykum! MEHNATKAŞ o‘quv markazining rasmiy botiga xush kelibsiz!\n\n" +
  "🎯 Bot orqali siz:\n" +
  "• 📚 Kurslar va o‘quv dasturlari bilan tanishasiz\n" +
  "• 💳 Oylik to‘lovlarni kalkulyatorda hisoblaysiz\n" +
  "• 🚀 Sinov darsi yoki doimiy o‘qishga onlayn yozilasiz\n" +
  "• 📍 Manzil, xarita va aloqa raqamlarini olasiz\n" +
  "• ✉️ Ustoz va administratorlarga savol yo‘llaysiz\n\n" +
  "📍 Andijon, Eski shahar, Devonaboy masjidi ro‘parasi\n" +
  "👇 Boshlash uchun «Start / Boshlash» tugmasini bosing!";

const BOT_SHORT_DESCRIPTION =
  "🎓 MEHNATKAŞ o‘quv markazi: IT, Robototexnika, Ingliz tili, Matematika. Kursga yozilish va aloqa: +998 90 145 22 55";

const MAIN_KEYBOARD = {
  keyboard: [
    [{ text: "📚 Kurslar" }, { text: "🚀 Kursga yozilish" }],
    [{ text: "💳 Narxlar" }, { text: "🧮 Kalkulyator" }],
    [{ text: "📍 Manzil" }, { text: "📞 Aloqa" }],
    [{ text: "✉️ Savol yozish" }, { text: "ℹ️ Markaz haqida" }]
  ],
  resize_keyboard: true,
  is_persistent: true
};

const CANCEL_KEYBOARD = {
  keyboard: [[{ text: "❌ Bekor qilish" }]],
  resize_keyboard: true
};

// ─────────────────────── YORDAMCHI VA XAVFSIZLIK FUNKSIYALARI ───────────────────────

async function verifySecret(provided, expected) {
  if (!provided || !expected) return false;
  const enc = new TextEncoder();
  const [h1, h2] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(String(provided))),
    crypto.subtle.digest("SHA-256", enc.encode(String(expected)))
  ]);
  return crypto.subtle.timingSafeEqual(h1, h2);
}

function nowUzStr() {
  const uz = new Date(Date.now() + 5 * 3600 * 1000);
  const pad = n => String(n).padStart(2, "0");
  return `${pad(uz.getUTCDate())}.${pad(uz.getUTCMonth() + 1)}.${uz.getUTCFullYear()} ${pad(uz.getUTCHours())}:${pad(uz.getUTCMinutes())}`;
}

function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .trim();
}

function fmtSom(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " so‘m";
}

function cleanPhone(raw) {
  let d = String(raw ?? "").replace(/\D/g, "");
  if (d.length === 9 && d[0] !== "0") d = "998" + d;
  if (d.length === 12 && d.startsWith("998") && d[3] !== "0") {
    const r = d.slice(3);
    if (/^(\d)\1+$/.test(r)) return null;
    return `+998 ${r.slice(0, 2)} ${r.slice(2, 5)} ${r.slice(5, 7)} ${r.slice(7, 9)}`;
  }
  return null;
}

function decodeWebRegPayload(payload) {
  try {
    let b64 = payload.startsWith("r_") ? payload.slice(2) : payload;
    b64 = b64.replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    const bin = atob(b64);
    if (bin.length < 6) return null;
    const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
    const view = new DataView(bytes.buffer);
    const courseIdx = Math.min((bytes[0] >> 1) & 0x0f, COURSES.length - 1);
    const typeIdx = bytes[0] & 0x01;
    const phone9 = String(view.getUint32(1, false)).padStart(9, "0");
    const phone = cleanPhone(phone9) || `+998 ${phone9}`;
    const nameLen = bytes[5];
    const dec = new TextDecoder();
    const ism = dec.decode(bytes.slice(6, 6 + nameLen)).trim() || "Sayt foydalanuvchisi";
    const izoh = dec.decode(bytes.slice(6 + nameLen)).trim();
    return { ism, telefon: phone, kurs: COURSES[courseIdx].name, turi: REG_TYPES[typeIdx], izoh };
  } catch {
    return null;
  }
}

function corsOrigin(request, env) {
  const reqOrigin = request.headers.get("Origin") || "";
  const allowed = (env.SITE_ORIGIN || "").replace(/\/$/, "");
  if (!allowed || allowed === "*") return "*";
  if (reqOrigin === allowed || reqOrigin.startsWith("http://localhost:") || reqOrigin.startsWith("http://127.0.0.1:"))
    return reqOrigin;
  return allowed;
}

function json(data, status = 200, origin = "*") {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    }
  });
}

// ─────────────────────── KV XOTIRA YORDAMCHILARI ───────────────────────

async function kvGetJson(env, key, fallback) {
  if (!env.BOT_KV) return fallback;
  try {
    const val = await env.BOT_KV.get(key, "json");
    return val ?? fallback;
  } catch {
    return fallback;
  }
}

async function kvPutJson(env, key, value, ttlSeconds = undefined) {
  if (!env.BOT_KV) return;
  const opts = ttlSeconds ? { expirationTtl: ttlSeconds } : undefined;
  await env.BOT_KV.put(key, JSON.stringify(value), opts);
}

async function getSession(env, chatId) {
  return kvGetJson(env, `sess:${chatId}`, null);
}

async function setSession(env, chatId, data) {
  if (!data) {
    if (env.BOT_KV) await env.BOT_KV.delete(`sess:${chatId}`);
    return;
  }
  await kvPutJson(env, `sess:${chatId}`, data, 3600);
}

async function getAllAdminIds(env) {
  const envIds = String(env.ADMIN_CHAT_ID || "")
    .split(/[,;\s]+/)
    .map(s => s.trim())
    .filter(s => /^-?\d+$/.test(s) && s !== "0");
  const kvIds = await kvGetJson(env, "admins", []);
  return [...new Set([...envIds, ...kvIds.map(String)])];
}

// ─────────────────────── TELEGRAM API VA BILDIRISHNOMALAR ───────────────────────

async function telegram(env, method, body) {
  const response = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const result = await response.json();
  if (!response.ok || !result.ok) {
    throw new Error(`Telegram ${method} failed: ${result.description || response.status}`);
  }
  return result;
}

async function sendMsg(env, chatId, text, replyMarkup = undefined) {
  const body = { chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true };
  if (replyMarkup) body.reply_markup = replyMarkup;
  return telegram(env, "sendMessage", body);
}

async function notifyAdmins(env, htmlText) {
  const ids = await getAllAdminIds(env);
  let sent = 0;
  for (const id of ids) {
    try {
      await sendMsg(env, id, htmlText);
      sent++;
    } catch (e) {
      console.error(JSON.stringify({ message: "admin notify failed", adminId: id, error: String(e) }));
    }
  }
  if (sent === 0 && env.BOT_KV) {
    const pending = await kvGetJson(env, "pending_notifications", []);
    pending.push({ time: nowUzStr(), text: htmlText });
    await kvPutJson(env, "pending_notifications", pending.slice(-100));
  }
  return sent;
}

async function recordAndNotifyApplication(env, { ism, telefon, kurs, turi, izoh, source, tgUser }) {
  const vaqt = nowUzStr();
  const apps = await kvGetJson(env, "applications", []);
  const id = (apps.length ? (apps[apps.length - 1].id || apps.length) : 0) + 1;
  const uid = tgUser?.id || null;
  const uname = tgUser?.username || "";

  const entry = { id, vaqt, manba: source, ism, telefon, kurs, turi, izoh: izoh || "", tg_id: uid, tg_username: uname };
  apps.push(entry);
  await kvPutJson(env, "applications", apps.slice(-200));

  let userLine = "";
  let replyHint = "";
  if (uid) {
    const unameStr = uname ? ` (@${esc(uname)})` : "";
    userLine = `\n💬 <b>Telegram:</b> <a href="tg://user?id=${uid}">${esc(ism)}</a>${unameStr} [<code>#UID${uid}</code>]`;
    replyHint = "\n\n<i>↩️ Javob yozish uchun ushbu xabarga Reply qiling.</i>";
  }

  const adminHtml =
    `🔔 <b>YANGI ARIZA #${id}</b> (${esc(source)})\n` +
    `━━━━━━━━━━━━━━━━━━\n` +
    `👤 <b>Ism:</b> ${esc(ism)}\n` +
    `📞 <b>Telefon:</b> ${esc(telefon)}\n` +
    `📚 <b>Kurs:</b> ${esc(kurs)}\n` +
    `🎯 <b>Yozilish turi:</b> ${esc(turi)}\n` +
    `📝 <b>Izoh:</b> ${izoh ? esc(izoh) : "—"}` +
    `${userLine}\n` +
    `🕒 <b>Vaqt:</b> ${vaqt}` +
    `${replyHint}`;

  await notifyAdmins(env, adminHtml);
  return entry;
}

// ─────────────────────── MATN VA INTERAKTIV MENYU SHABLONLARI ───────────────────────

function coursesInlineKb() {
  return {
    inline_keyboard: [
      [
        { text: `${COURSES[0].emoji} ${COURSES[0].name}`, callback_data: "course:0" },
        { text: `${COURSES[1].emoji} ${COURSES[1].name}`, callback_data: "course:1" }
      ],
      [{ text: `${COURSES[2].emoji} ${COURSES[2].name}`, callback_data: "course:2" }],
      [
        { text: `${COURSES[3].emoji} ${COURSES[3].name}`, callback_data: "course:3" },
        { text: `${COURSES[4].emoji} ${COURSES[4].name}`, callback_data: "course:4" }
      ],
      [{ text: "🚀 Sinov darsiga yozilish", callback_data: "reg_start" }]
    ]
  };
}

function coursesOverviewText() {
  const list = COURSES.map(
    c => `${c.emoji} <b>${esc(c.name)}</b> — <code>${fmtSom(c.price)} / oy</code>\n   <i>${esc(c.desc)}</i>`
  ).join("\n\n");
  return (
    `📚 <b>${CENTER_NAME} — O‘quv kurslari</b>\n\n` +
    `Markazimizda har bir dars nazariya va amaliyot uyg‘unligida olib boriladi:\n\n${list}\n\n` +
    `👇 Batafsil ma’lumot olish yoki yozilish uchun kursni tanlang:`
  );
}

function courseDetailView(idx) {
  const c = COURSES[idx] || COURSES[0];
  const bullets = c.bullets.map(b => `  ✅ ${esc(b)}`).join("\n");
  const text =
    `${c.emoji} <b>${esc(c.name)} kursi</b>\n━━━━━━━━━━━━━━━━━━\n${esc(c.desc)}\n\n` +
    `📌 <b>Kursda nimalar o‘rgatiladi:</b>\n${bullets}\n\n` +
    `💳 <b>Oylik to‘lov:</b> <code>${fmtSom(c.price)}</code>\n` +
    `🎯 <b>Sinov darsi:</b> Mavjud (oldindan yozilish orqali)\n` +
    `📍 <b>Manzil:</b> ${esc(ADDRESS)}`;
  const kb = {
    inline_keyboard: [
      [{ text: `🚀 «${c.name}» kursiga yozilish`, callback_data: `reg_c:${idx}` }],
      [{ text: "🧮 Oylar bo‘yicha to‘lovni hisoblash", callback_data: `calc_c:${idx}:3` }],
      [{ text: "⬅️ Barcha kurslarga qaytish", callback_data: "courses_all" }]
    ]
  };
  return { text, kb };
}

function calculatorView(cIdx = 0, months = 3) {
  cIdx = Math.max(0, Math.min(cIdx, COURSES.length - 1));
  months = Math.max(1, Math.min(months, 12));
  const c = COURSES[cIdx];
  const text =
    `🧮 <b>To‘lov kalkulyatori</b>\n━━━━━━━━━━━━━━━━━━\n` +
    `📚 <b>Tanlangan kurs:</b> ${c.emoji} ${esc(c.name)}\n` +
    `🗓 <b>O‘qish muddati:</b> <b>${months} oy</b>\n` +
    `💵 <b>Oylik to‘lov:</b> <code>${fmtSom(c.price)}</code>\n━━━━━━━━━━━━━━━━━━\n` +
    `💰 <b>Taxminiy jami (${months} oy):</b> <code>${fmtSom(c.price * months)}</code>\n\n` +
    `<i>👇 Quyidan boshqa kurs yoki o‘qish muddatini tanlang:</i>`;
  const mChoices = [1, 2, 3, 6, 9, 12].map(m => ({
    text: m === months ? `✅ ${m} oy` : `${m} oy`,
    callback_data: `calc_c:${cIdx}:${m}`
  }));
  const kb = {
    inline_keyboard: [
      [0, 1].map(i => ({ text: (i === cIdx ? "✅ " : "") + COURSES[i].name, callback_data: `calc_c:${i}:${months}` })),
      [{ text: (2 === cIdx ? "✅ " : "") + COURSES[2].name, callback_data: `calc_c:2:${months}` }],
      [3, 4].map(i => ({ text: (i === cIdx ? "✅ " : "") + COURSES[i].name, callback_data: `calc_c:${i}:${months}` })),
      mChoices.slice(0, 3),
      mChoices.slice(3),
      [{ text: `🚀 «${c.name}» kursiga yozilish`, callback_data: `reg_c:${cIdx}` }]
    ]
  };
  return { text, kb };
}

function pricesView(siteUrl) {
  const rows = COURSES.map(c => `${c.emoji} <b>${esc(c.name)}:</b> <code>${fmtSom(c.price)} / oy</code>`).join("\n");
  return {
    text:
      `💳 <b>${CENTER_NAME} — Oylik kurs narxlari</b>\n━━━━━━━━━━━━━━━━━━\n${rows}\n\n` +
      `✨ Dars sifatini ko‘rish uchun <b>sinov darsiga</b> yozilishingiz mumkin!\n` +
      `🧮 Bir necha oylik jami to‘lovni hisoblash uchun kalkulyatordan foydalaning.`,
    kb: {
      inline_keyboard: [
        [{ text: "🧮 To‘lov kalkulyatori", callback_data: "calc_c:0:3" }],
        [{ text: "🚀 Kursga yozilish", callback_data: "reg_start" }],
        [{ text: "🌐 Saytda ko‘rish", url: siteUrl }]
      ]
    }
  };
}

function contactView(siteUrl) {
  return {
    text:
      `📞 <b>${CENTER_NAME} — Aloqa ma’lumotlari</b>\n━━━━━━━━━━━━━━━━━━\n` +
      `☎️ <b>Telefon 1:</b> ${PHONE_1}\n` +
      `☎️ <b>Telefon 2:</b> ${PHONE_2}\n` +
      `📍 <b>Manzil:</b> ${esc(ADDRESS)}\n` +
      `🌐 <b>Veb-sayt:</b> ${esc(siteUrl)}\n` +
      `📢 <b>Telegram kanal:</b> @mehnatkash_group\n\n` +
      `Savolingiz bo‘lsa, <b>«✉️ Savol yozish»</b> tugmasini bosib yozib qoldirishingiz mumkin!`,
    kb: {
      inline_keyboard: [
        [{ text: "🌐 Rasmiy saytni ochish", url: siteUrl }],
        [{ text: "📢 Telegram kanal", url: TG_CHANNEL }, { text: "🗺 Xaritada ochish", url: MAP_URL }],
        [{ text: "📸 Instagram", url: INSTAGRAM_URL }, { text: "▶️ YouTube", url: YOUTUBE_URL }],
        [{ text: "✉️ Bot orqali savol yozish", callback_data: "ask_question" }]
      ]
    }
  };
}

function aboutView(siteUrl) {
  return {
    text:
      `ℹ️ <b>${CENTER_NAME} haqida</b>\n━━━━━━━━━━━━━━━━━━\n` +
      `🔧 <b>MEHNATKAŞ | Smart Technologies</b> — 2020-yildan buyon yoshlar va o‘quvchilarga ` +
      `zamonaviy kasb hamda fanlarni amaliy usulda o‘rgatib kelayotgan o‘quv markazi.\n\n` +
      `🎯 <b>Shiorimiz:</b> <i>Bilim → Ko‘nikma → Natija</i>\n\n` +
      `🌟 <b>Nima uchun Mehnatkash?</b>\n` +
      `• Har bir darsda nazariya amaliyot bilan mustahkamlanadi\n` +
      `• Tajribali va talabchan ustozlar jamoasi\n` +
      `• Kompyuter va robototexnika xonalarida real qurilmalar bilan ishlash\n` +
      `• «Mehnatkash» mualliflik o‘quv qo‘llanmasi\n` +
      `• Boshlashdan oldin <b>sinov darsida</b> qatnashish imkoniyati\n\n` +
      `📍 <b>Manzil:</b> ${esc(ADDRESS)}\n📞 <b>Aloqa:</b> ${PHONE_1} | ${PHONE_2}`,
    kb: {
      inline_keyboard: [
        [{ text: "📚 Kurslarni ko‘rish", callback_data: "courses_all" }, { text: "🚀 Sinov darsiga yozilish", callback_data: "reg_start" }],
        [{ text: "🌐 Veb-saytimiz", url: siteUrl }]
      ]
    }
  };
}

function helpText(isAdmin) {
  let t =
    `❓ <b>Botdan foydalanish bo‘yicha yordam</b>\n━━━━━━━━━━━━━━━━━━\n` +
    `/start — Asosiy menyuni ochish\n` +
    `/kurslar — Barcha kurslar va batafsil tavsiflar\n` +
    `/narxlar — Oylik to‘lov narxlari\n` +
    `/kalkulyator — Oylar bo‘yicha to‘lov kalkulyatori\n` +
    `/yozilish — Kursga yoki sinov darsiga yozilish\n` +
    `/savol — Markaz ma’muriyatiga savol yo‘llash\n` +
    `/manzil — Markaz manzili va Google Xarita\n` +
    `/aloqa — Telefon raqamlar va ijtimoiy tarmoqlar\n` +
    `/haqida — O‘quv markazi haqida ma’lumot\n` +
    `/id — Telegram Chat ID raqamingizni ko‘rish\n` +
    `/bekor — Joriy amal yoki formani bekor qilish`;
  if (isAdmin) {
    t +=
      `\n\n👑 <b>Administrator buyruqlari:</b>\n` +
      `/stat — Arizalar va savollar statistikasi\n` +
      `/arizalar — Oxirgi 10 ta ariza ro‘yxati\n` +
      `/admin_off — Shu chatda admin bildirishnomalarini o‘chirish\n` +
      `<i>💡 Foydalanuvchi arizasi yoki savoliga javob berish uchun o‘sha xabarga Reply qilib matn yozing.</i>`;
  }
  return t;
}

// ─────────────────────── RO'YXATDAN O'TISH VA ADMIN FUNKSIYALARI ───────────────────────

async function startRegFlow(env, chatId, courseIdx = null) {
  if (courseIdx !== null && courseIdx >= 0 && courseIdx < COURSES.length) {
    await setSession(env, chatId, { mode: "reg_type", kurs: COURSES[courseIdx].name });
    return sendMsg(
      env,
      chatId,
      `🚀 <b>Kursga yozilish</b>\n\n📚 Tanlangan kurs: <b>${esc(COURSES[courseIdx].name)}</b>\n👇 Yozilish turini tanlang:`,
      {
        inline_keyboard: [
          [{ text: "🎯 Sinov darsi", callback_data: `reg_t:${courseIdx}:0` }],
          [{ text: "📘 Doimiy o‘qish", callback_data: `reg_t:${courseIdx}:1` }],
          [{ text: "⬅️ Kursni o‘zgartirish", callback_data: "reg_start" }]
        ]
      }
    );
  }
  await setSession(env, chatId, { mode: "reg_course" });
  return sendMsg(env, chatId, "🚀 <b>Kursga yozilish (1/4-qadam)</b>\n\n👇 O‘zingizga mos o‘quv yo‘nalishini tanlang:", {
    inline_keyboard: [
      [
        { text: `${COURSES[0].emoji} ${COURSES[0].name}`, callback_data: "reg_c:0" },
        { text: `${COURSES[1].emoji} ${COURSES[1].name}`, callback_data: "reg_c:1" }
      ],
      [{ text: `${COURSES[2].emoji} ${COURSES[2].name}`, callback_data: "reg_c:2" }],
      [
        { text: `${COURSES[3].emoji} ${COURSES[3].name}`, callback_data: "reg_c:3" },
        { text: `${COURSES[4].emoji} ${COURSES[4].name}`, callback_data: "reg_c:4" }
      ]
    ]
  });
}

async function promptNameStep(env, chatId, tgUser) {
  const suggested = `${tgUser.first_name || ""} ${tgUser.last_name || ""}`.trim();
  const rows = [];
  if (suggested.length >= 2 && /\p{L}/u.test(suggested)) {
    rows.push([{ text: suggested.slice(0, 40) }]);
  }
  rows.push([{ text: "❌ Bekor qilish" }]);
  return sendMsg(
    env,
    chatId,
    "👤 <b>Ismingizni kiriting (2/4-qadam)</b>\n\nIsm va familiyangizni yozib yuboring (yoki pastdagi tayyor tugmani bosing):",
    { keyboard: rows, resize_keyboard: true, one_time_keyboard: true }
  );
}

async function promptPhoneStep(env, chatId) {
  return sendMsg(
    env,
    chatId,
    "📞 <b>Telefon raqamingiz (3/4-qadam)</b>\n\nPastdagi <b>«📱 Telefon raqamni yuborish»</b> tugmasini bosing yoki raqamingizni <code>+998 90 123 45 67</code> ko‘rinishida yozing:",
    {
      keyboard: [[{ text: "📱 Telefon raqamni yuborish", request_contact: true }], [{ text: "❌ Bekor qilish" }]],
      resize_keyboard: true,
      one_time_keyboard: true
    }
  );
}

async function promptNoteStep(env, chatId) {
  return sendMsg(
    env,
    chatId,
    "📝 <b>Qo‘shimcha izoh (4/4-qadam)</b>\n\nQulay dars vaqti yoki savolingiz bo‘lsa yozing, yoki <b>«⏭ Izohsiz yuborish»</b> tugmasini bosing:",
    {
      keyboard: [[{ text: "⏭ Izohsiz yuborish" }], [{ text: "❌ Bekor qilish" }]],
      resize_keyboard: true,
      one_time_keyboard: true
    }
  );
}

async function handleAdminClaim(env, chatId, tgUser, secretAttempt) {
  const ok = await verifySecret(secretAttempt, env.ADMIN_SECRET);
  if (!ok) {
    return sendMsg(
      env,
      chatId,
      `❌ <b>Maxfiy kod noto‘g‘ri.</b>\nSizning Chat ID raqamingiz: <code>${chatId}</code>`,
      MAIN_KEYBOARD
    );
  }
  const admins = await kvGetJson(env, "admins", []);
  if (!admins.map(String).includes(String(chatId))) {
    admins.push(String(chatId));
    await kvPutJson(env, "admins", admins);
  }
  const pending = await kvGetJson(env, "pending_notifications", []);
  if (pending.length) {
    await kvPutJson(env, "pending_notifications", []);
  }
  await sendMsg(
    env,
    chatId,
    `👑 <b>Tabriklaymiz, ${esc(tgUser.first_name || "Admin")}!</b>\n\n` +
      `Ushbu chat (<code>${chatId}</code>) 24/7 bulutli tizimda administrator sifatida ulandi.\n` +
      `Endi saytdan va botdan kelgan barcha yangi arizalar hamda savollar shu yerga keladi!\n\n` +
      `📊 Statistika: /stat\n📋 Oxirgi arizalar: /arizalar`,
    MAIN_KEYBOARD
  );
  for (const item of pending) {
    try {
      await sendMsg(env, chatId, `📥 <i>Navbatda saqlangan xabar:</i>\n\n${item.text}`);
    } catch {}
  }
}

// ─────────────────────── CALLBACK VA MESSAGE HANDLERS ───────────────────────

async function handleCallback(cb, env) {
  const chatId = cb.message?.chat?.id;
  const msgId = cb.message?.message_id;
  const tgUser = cb.from || {};
  const data = cb.data || "";
  try { await telegram(env, "answerCallbackQuery", { callback_query_id: cb.id }); } catch {}
  if (!chatId) return;

  const editOrSend = async (text, kb) => {
    if (msgId) {
      try {
        await telegram(env, "editMessageText", {
          chat_id: chatId, message_id: msgId, text, parse_mode: "HTML", disable_web_page_preview: true, reply_markup: kb
        });
        return;
      } catch {}
    }
    await sendMsg(env, chatId, text, kb);
  };

  if (data === "courses_all") return editOrSend(coursesOverviewText(), coursesInlineKb());
  if (data.startsWith("course:")) {
    const { text, kb } = courseDetailView(Number(data.split(":")[1]));
    return editOrSend(text, kb);
  }
  if (data.startsWith("calc_c:")) {
    const [, c, m] = data.split(":");
    const { text, kb } = calculatorView(Number(c), Number(m));
    return editOrSend(text, kb);
  }
  if (data === "reg_start") return startRegFlow(env, chatId);
  if (data.startsWith("reg_c:")) return startRegFlow(env, chatId, Number(data.split(":")[1]));
  if (data.startsWith("reg_t:")) {
    const [, cIdx, tIdx] = data.split(":");
    const kurs = (COURSES[Number(cIdx)] || COURSES[0]).name;
    const turi = REG_TYPES[Number(tIdx)] || REG_TYPES[0];
    await setSession(env, chatId, { mode: "reg_name", kurs, turi });
    if (msgId) {
      try {
        await telegram(env, "editMessageText", {
          chat_id: chatId, message_id: msgId,
          text: `✅ Kurs: <b>${esc(kurs)}</b>\n🎯 Turi: <b>${esc(turi)}</b>`,
          parse_mode: "HTML"
        });
      } catch {}
    }
    return promptNameStep(env, chatId, tgUser);
  }
  if (data === "ask_question") {
    await setSession(env, chatId, { mode: "savol" });
    return sendMsg(
      env,
      chatId,
      "✍️ <b>Savol yoki murojaatingizni yozing:</b>\n\nXabaringiz to‘g‘ridan-to‘g‘ri markaz administratorlariga yetkaziladi va sizga shu bot orqali javob qaytadi.",
      CANCEL_KEYBOARD
    );
  }
}

async function handleUpdate(update, env) {
  if (update.callback_query) return handleCallback(update.callback_query, env);
  const message = update.message;
  if (!message?.chat?.id) return;

  const chatId = message.chat.id;
  const siteUrl = env.SITE_URL || "https://azizbekce.github.io/mehnatkash/";
  const tgUser = message.from || {};
  const text = String(message.text || "").trim();
  const contact = message.contact;
  const admins = await getAllAdminIds(env);
  const isAdmin = admins.includes(String(chatId));

  // 1. Admin Reply -> foydalanuvchiga javob qaytarish
  const replyOrig = message.reply_to_message?.text || message.reply_to_message?.caption || "";
  if (isAdmin && replyOrig && text && !text.startsWith("/")) {
    const m = replyOrig.match(/#UID(-?\d+)/);
    if (m) {
      try {
        await sendMsg(
          env,
          m[1],
          `💬 <b>${CENTER_NAME} administratoridan javob:</b>\n━━━━━━━━━━━━━━━━━━\n${esc(text)}\n\n<i>Qo‘shimcha savolingiz bo‘lsa, «✉️ Savol yozish» tugmasini bosing.</i>`,
          MAIN_KEYBOARD
        );
        await sendMsg(env, chatId, "✅ Javobingiz foydalanuvchiga muvaffaqiyatli yuborildi!");
      } catch {
        await sendMsg(env, chatId, "⚠️ Foydalanuvchiga xabar yetkazib bo‘lmadi.");
      }
      return;
    }
  }

  // 2. Bekor qilish
  if (text === "❌ Bekor qilish" || text === "/bekor" || text === "/cancel" || text.toLowerCase().startsWith("/bekor@")) {
    await setSession(env, chatId, null);
    return sendMsg(env, chatId, "✅ Amal bekor qilindi. Asosiy menyudasiz:", MAIN_KEYBOARD);
  }

  // 3. Slash komandalar
  if (text.startsWith("/")) {
    await setSession(env, chatId, null);
    const [rawCmd, ...rest] = text.split(/\s+/);
    const cmd = rawCmd.toLowerCase().split("@")[0];
    const arg = rest.join(" ").trim();

    if (cmd === "/start") {
      if (arg === "savol") {
        await setSession(env, chatId, { mode: "savol" });
        return sendMsg(
          env,
          chatId,
          `👋 Assalomu alaykum, <b>${esc(tgUser.first_name || "do‘stim")}</b>!\n\n✍️ <b>${CENTER_NAME}</b> ga savolingiz yoki murojaatingizni shu yerga yozib yuboring. Administratorlarimiz tez orada javob berishadi!`,
          CANCEL_KEYBOARD
        );
      }
      if (arg.startsWith("admin_")) {
        return handleAdminClaim(env, chatId, tgUser, arg.slice(6));
      }
      if (arg.startsWith("r_")) {
        const reg = decodeWebRegPayload(arg);
        if (reg) {
          const entry = await recordAndNotifyApplication(env, {
            ism: reg.ism, telefon: reg.telefon, kurs: reg.kurs, turi: reg.turi, izoh: reg.izoh,
            source: "Veb-sayt (Telegram tasdiq)", tgUser
          });
          return sendMsg(
            env,
            chatId,
            `✅ <b>Arizangiz qabul qilindi! (#${entry.id})</b>\n━━━━━━━━━━━━━━━━━━\n` +
              `👤 <b>Ism:</b> ${esc(reg.ism)}\n📞 <b>Telefon:</b> ${esc(reg.telefon)}\n` +
              `📚 <b>Kurs:</b> ${esc(reg.kurs)}\n🎯 <b>Turi:</b> ${esc(reg.turi)}\n` +
              `📝 <b>Izoh:</b> ${reg.izoh ? esc(reg.izoh) : "—"}\n\n` +
              `🎉 Tez orada administratorlarimiz siz bilan bog‘lanishadi!\n📞 Shoshilinch aloqa: ${PHONE_1}`,
            MAIN_KEYBOARD
          );
        }
      }
      if (arg.startsWith("kurs_") && /^\d+$/.test(arg.slice(5))) {
        return startRegFlow(env, chatId, Number(arg.slice(5)));
      }
      return sendMsg(
        env,
        chatId,
        `👋 Assalomu alaykum, <b>${esc(tgUser.first_name || "hurmatli foydalanuvchi")}</b>!\n` +
          `🎓 <b>${CENTER_NAME}</b> rasmiy botiga xush kelibsiz!\n\n` +
          `Bizda <b>IT, Robototexnika, Ingliz tili va Matematika</b> yo‘nalishlarida tajribali ustozlar bilan amaliy darslar olib boriladi.\n\n` +
          `👇 Quyidagi menyudan kerakli bo‘limni tanlang:`,
        MAIN_KEYBOARD
      );
    }

    if (cmd === "/help") return sendMsg(env, chatId, helpText(isAdmin), MAIN_KEYBOARD);
    if (cmd === "/kurslar") return sendMsg(env, chatId, coursesOverviewText(), coursesInlineKb());
    if (cmd === "/narxlar") { const v = pricesView(siteUrl); return sendMsg(env, chatId, v.text, v.kb); }
    if (cmd === "/kalkulyator") { const v = calculatorView(0, 3); return sendMsg(env, chatId, v.text, v.kb); }
    if (cmd === "/yozilish") return startRegFlow(env, chatId);
    if (cmd === "/savol") {
      await setSession(env, chatId, { mode: "savol" });
      return sendMsg(env, chatId, "✍️ <b>Savol yoki izohingizni yozib yuboring:</b>\n\nAdministratorlarimiz xabaringizni ko‘rib chiqib, shu bot orqali javob qaytarishadi.", CANCEL_KEYBOARD);
    }
    if (cmd === "/manzil") {
      await sendMsg(env, chatId, `📍 <b>${CENTER_NAME} manzili:</b>\n\n🏛 <b>${esc(ADDRESS)}</b>\n📞 Mo‘ljal bo‘yicha aloqa: ${PHONE_1}`, {
        inline_keyboard: [[{ text: "🗺 Google Xaritada ochish", url: MAP_URL }]]
      });
      try { await telegram(env, "sendLocation", { chat_id: chatId, latitude: LATITUDE, longitude: LONGITUDE }); } catch {}
      return;
    }
    if (cmd === "/aloqa") { const v = contactView(siteUrl); return sendMsg(env, chatId, v.text, v.kb); }
    if (cmd === "/haqida") { const v = aboutView(siteUrl); return sendMsg(env, chatId, v.text, v.kb); }
    if (cmd === "/id") {
      return sendMsg(
        env,
        chatId,
        `🆔 <b>Chat ID:</b> <code>${chatId}</code>\n👤 <b>User ID:</b> <code>${tgUser.id || chatId}</code>` +
          (isAdmin ? "\n👑 <b>Status:</b> Administrator" : ""),
        MAIN_KEYBOARD
      );
    }
    if (cmd === "/admin") {
      if (!arg) {
        return sendMsg(
          env,
          chatId,
          isAdmin
            ? `👑 Siz allaqachon administrator sifatida ulangansiz (Chat ID: <code>${chatId}</code>).\n📊 Statistika: /stat | 📋 Arizalar: /arizalar`
            : "🔐 Administrator bo‘lib ulanish uchun:\n<code>/admin MAXFIY_KOD</code> buyrug‘ini yuboring.",
          MAIN_KEYBOARD
        );
      }
      return handleAdminClaim(env, chatId, tgUser, arg);
    }
    if (cmd === "/admin_off" && isAdmin) {
      const saved = await kvGetJson(env, "admins", []);
      await kvPutJson(env, "admins", saved.filter(x => String(x) !== String(chatId)));
      return sendMsg(env, chatId, "🔕 Ushbu chat uchun admin bildirishnomalari o‘chirildi.", MAIN_KEYBOARD);
    }
    if (cmd === "/stat" && isAdmin) {
      const apps = await kvGetJson(env, "applications", []);
      const qs = await kvGetJson(env, "questions", []);
      const byCourse = {};
      let webCnt = 0;
      for (const a of apps) {
        byCourse[a.kurs] = (byCourse[a.kurs] || 0) + 1;
        if (String(a.manba || "").toLowerCase().includes("sayt")) webCnt++;
      }
      const courseLines = Object.entries(byCourse).map(([k, v]) => `  • ${esc(k)}: <b>${v} ta</b>`).join("\n") || "  • Hozircha yo‘q";
      return sendMsg(
        env,
        chatId,
        `📊 <b>Bot va Sayt statistikasi (24/7 Cloud)</b>\n━━━━━━━━━━━━━━━━━━\n` +
          `📝 <b>Jami arizalar:</b> ${apps.length} ta (Saytdan: ${webCnt}, Botdan: ${apps.length - webCnt})\n` +
          `✉️ <b>Jami savollar:</b> ${qs.length} ta\n` +
          `👑 <b>Ulangan admin chatlar:</b> ${admins.length} ta\n\n` +
          `📚 <b>Kurslar kesimida:</b>\n${courseLines}`,
        MAIN_KEYBOARD
      );
    }
    if (cmd === "/arizalar" && isAdmin) {
      const apps = await kvGetJson(env, "applications", []);
      const recent = apps.slice(-10).reverse();
      if (!recent.length) return sendMsg(env, chatId, "📋 Hozircha arizalar kelib tushmagan.", MAIN_KEYBOARD);
      const blocks = recent.map(
        a =>
          `<b>#${a.id}</b> | ${esc(a.vaqt)} (${esc(a.manba)})\n` +
          `👤 ${esc(a.ism)} — <code>${esc(a.telefon)}</code>\n` +
          `📚 ${esc(a.kurs)} (${esc(a.turi)})` +
          (a.izoh ? `\n📝 <i>${esc(a.izoh)}</i>` : "")
      );
      return sendMsg(env, chatId, `📋 <b>Oxirgi kelib tushgan arizalar:</b>\n\n${blocks.join("\n\n")}`, MAIN_KEYBOARD);
    }
  }

  // 4. Faol KV sessiya bosqichlari
  const sess = await getSession(env, chatId);
  if (sess) {
    if (sess.mode === "savol") {
      if (text.length < 2) return sendMsg(env, chatId, "✍️ Iltimos, savolingizni matn ko‘rinishida yozib yuboring:");
      await setSession(env, chatId, null);
      const vaqt = nowUzStr();
      const uid = tgUser.id || chatId;
      const fullName = `${tgUser.first_name || ""} ${tgUser.last_name || ""}`.trim() || "Foydalanuvchi";
      const uname = tgUser.username ? ` (@${esc(tgUser.username)})` : "";
      const qs = await kvGetJson(env, "questions", []);
      const qNo = qs.length + 1;
      qs.push({ id: qNo, vaqt, uid, ism: fullName, savol: text });
      await kvPutJson(env, "questions", qs.slice(-200));

      await notifyAdmins(
        env,
        `✉️ <b>YANGI SAVOL #${qNo}</b>\n━━━━━━━━━━━━━━━━━━\n` +
          `👤 <b>Kimdan:</b> <a href="tg://user?id=${uid}">${esc(fullName)}</a>${uname} [<code>#UID${uid}</code>]\n` +
          `🕒 <b>Vaqt:</b> ${vaqt}\n\n💬 <b>Xabar:</b>\n${esc(text)}\n\n` +
          `<i>↩️ Javob qaytarish uchun ushbu xabarga Reply qilib yozing.</i>`
      );
      return sendMsg(env, chatId, "✅ <b>Savolingiz qabul qilindi va administratorlarga yuborildi!</b>\nTez orada sizga shu bot orqali javob beramiz.", MAIN_KEYBOARD);
    }

    if (sess.mode === "reg_name") {
      const cleanName = text.replace(/\s+/g, " ").trim();
      if (cleanName.length < 2 || cleanName.length > 60)
        return sendMsg(env, chatId, "⚠️ Iltimos, ismingizni to‘liq kiriting (kamida 2 ta harf):");
      await setSession(env, chatId, { ...sess, mode: "reg_phone", ism: cleanName });
      return promptPhoneStep(env, chatId);
    }

    if (sess.mode === "reg_phone") {
      const rawPhone = contact?.phone_number || text;
      const formatted = cleanPhone(rawPhone);
      if (!formatted) {
        return sendMsg(
          env,
          chatId,
          "⚠️ Telefon raqam noto‘g‘ri kiritildi.\nPastdagi <b>«📱 Telefon raqamni yuborish»</b> tugmasini bosing yoki <code>+998 90 123 45 67</code> shaklida yozing:"
        );
      }
      await setSession(env, chatId, { ...sess, mode: "reg_note", telefon: formatted });
      return promptNoteStep(env, chatId);
    }

    if (sess.mode === "reg_note") {
      const note = text === "⏭ Izohsiz yuborish" ? "" : text.slice(0, 400);
      await setSession(env, chatId, null);
      const entry = await recordAndNotifyApplication(env, {
        ism: sess.ism, telefon: sess.telefon, kurs: sess.kurs, turi: sess.turi, izoh: note,
        source: "Telegram bot", tgUser
      });
      return sendMsg(
        env,
        chatId,
        `✅ <b>Arizangiz muvaffaqiyatli qabul qilindi! (#${entry.id})</b>\n━━━━━━━━━━━━━━━━━━\n` +
          `👤 <b>Ism:</b> ${esc(sess.ism)}\n📞 <b>Telefon:</b> ${esc(sess.telefon)}\n` +
          `📚 <b>Kurs:</b> ${esc(sess.kurs)}\n🎯 <b>Turi:</b> ${esc(sess.turi)}\n` +
          `📝 <b>Izoh:</b> ${note ? esc(note) : "—"}\n\n` +
          `🎉 Tez orada markazimiz ma’muriyati siz bilan bog‘lanadi!\n📞 Savollar uchun: ${PHONE_1}`,
        MAIN_KEYBOARD
      );
    }
  }

  // 5. Pastki menyu tugmalari va erkin matnli murojaatlar
  if (text === "📚 Kurslar") return sendMsg(env, chatId, coursesOverviewText(), coursesInlineKb());
  if (text === "💳 Narxlar") { const v = pricesView(siteUrl); return sendMsg(env, chatId, v.text, v.kb); }
  if (text === "🧮 Kalkulyator") { const v = calculatorView(0, 3); return sendMsg(env, chatId, v.text, v.kb); }
  if (text === "🚀 Kursga yozilish") return startRegFlow(env, chatId);
  if (text === "📍 Manzil") {
    await sendMsg(env, chatId, `📍 <b>${CENTER_NAME} manzili:</b>\n\n🏛 <b>${esc(ADDRESS)}</b>\n📞 Telefon: ${PHONE_1} | ${PHONE_2}`, {
      inline_keyboard: [[{ text: "🗺 Google Xaritada ochish", url: MAP_URL }]]
    });
    try { await telegram(env, "sendLocation", { chat_id: chatId, latitude: LATITUDE, longitude: LONGITUDE }); } catch {}
    return;
  }
  if (text === "📞 Aloqa") { const v = contactView(siteUrl); return sendMsg(env, chatId, v.text, v.kb); }
  if (text === "✉️ Savol yozish") {
    await setSession(env, chatId, { mode: "savol" });
    return sendMsg(env, chatId, "✍️ <b>Savol yoki murojaatingizni yozib yuboring:</b>\n\nXabaringiz markaz administratorlariga yuboriladi.", CANCEL_KEYBOARD);
  }
  if (text === "ℹ️ Markaz haqida") { const v = aboutView(siteUrl); return sendMsg(env, chatId, v.text, v.kb); }

  const low = text.toLowerCase();
  if (["salom", "assalom", "qalay"].some(w => low.includes(w))) {
    return sendMsg(
      env,
      chatId,
      `👋 Va alaykum assalom! <b>${CENTER_NAME}</b> botiga xush kelibsiz.\nPastdagi tugmalar orqali kurslar, narxlar bilan tanishing yoki kursga yoziling!`,
      MAIN_KEYBOARD
    );
  }
  if (["narx", "qancha", "to'lov", "tolov", "pul"].some(w => low.includes(w))) {
    const v = pricesView(siteUrl);
    return sendMsg(env, chatId, v.text, v.kb);
  }
  if (["manzil", "qayerda", "lokatsiya", "xarita", "joylashgan"].some(w => low.includes(w))) {
    return sendMsg(env, chatId, `📍 <b>Manzilimiz:</b> ${esc(ADDRESS)}`, {
      inline_keyboard: [[{ text: "🗺 Google Xaritada ochish", url: MAP_URL }]]
    });
  }
  if (["nomer", "raqam", "telefon", "aloqa"].some(w => low.includes(w))) {
    const v = contactView(siteUrl);
    return sendMsg(env, chatId, v.text, v.kb);
  }
  for (let idx = 0; idx < COURSES.length; idx++) {
    const cName = COURSES[idx].name.toLowerCase();
    if (
      low.includes(cName) ||
      (idx === 0 && low.includes("python")) ||
      (idx === 2 && low.includes("robot")) ||
      (idx === 3 && low.includes("ingliz")) ||
      (idx === 4 && low.includes("matem"))
    ) {
      const { text: dText, kb: dKb } = courseDetailView(idx);
      return sendMsg(env, chatId, dText, dKb);
    }
  }

  return sendMsg(
    env,
    chatId,
    "💡 Kerakli bo‘limni pastdagi menyudan tanlang yoki savolingizni administratorga yuborish uchun quyidagi tugmani bosing:",
    {
      inline_keyboard: [
        [{ text: "✉️ Administratorga savol yozish", callback_data: "ask_question" }],
        [{ text: "🚀 Kursga yozilish", callback_data: "reg_start" }]
      ]
    }
  );
}

// ─────────────────────── WORKER ENTRYPOINT ───────────────────────

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = corsOrigin(request, env);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": origin,
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Max-Age": "86400"
        }
      });
    }

    if (url.pathname === "/health" && request.method === "GET") {
      const admins = await getAllAdminIds(env);
      const apps = await kvGetJson(env, "applications", []);
      return json(
        {
          ok: true,
          mode: "cloudflare-worker",
          bot: `@${BOT_USERNAME}`,
          kv_bound: Boolean(env.BOT_KV),
          admins_connected: admins.length,
          applications_total: apps.length
        },
        200,
        origin
      );
    }

    if (url.pathname === "/register" && request.method === "POST") {
      try {
        const data = await request.json();
        if (data.hp) return json({ ok: true }, 200, origin);

        const ism = String(data.ism ?? "").replace(/\s+/g, " ").trim();
        const telefon = cleanPhone(data.telefon);
        const kurs = String(data.kurs ?? "").trim();
        const turi = String(data.turi ?? "").trim();
        const izoh = String(data.izoh ?? "").trim().slice(0, 500);

        if (ism.length < 2 || ism.length > 100 || !telefon || !kurs || !turi) {
          return json({ ok: false, error: "Ma’lumotlarni tekshirib qayta yuboring." }, 400, origin);
        }

        const entry = await recordAndNotifyApplication(env, {
          ism, telefon, kurs, turi, izoh, source: "Veb-sayt", tgUser: null
        });
        console.log(JSON.stringify({ message: "website_registration_received", id: entry.id, course: kurs, type: turi }));
        return json({ ok: true, id: entry.id }, 200, origin);
      } catch (err) {
        console.error(JSON.stringify({ message: "register_error", error: err instanceof Error ? err.message : String(err) }));
        return json({ ok: false, error: "Arizani yuborib bo‘lmadi. Keyinroq urinib ko‘ring." }, 500, origin);
      }
    }

    if (url.pathname === "/telegram" && request.method === "POST") {
      if (env.WEBHOOK_SECRET) {
        const headerToken = request.headers.get("X-Telegram-Bot-Api-Secret-Token") || "";
        const valid = await verifySecret(headerToken, env.WEBHOOK_SECRET);
        if (!valid) return new Response("Forbidden", { status: 403 });
      }
      try {
        const update = await request.json();
        ctx.waitUntil(
          handleUpdate(update, env).catch(err => {
            console.error(JSON.stringify({ message: "telegram_update_error", error: err instanceof Error ? err.message : String(err) }));
          })
        );
        return new Response("ok", { status: 200 });
      } catch (err) {
        console.error(JSON.stringify({ message: "telegram_parse_error", error: err instanceof Error ? err.message : String(err) }));
        return new Response("Bad Request", { status: 400 });
      }
    }

    if (url.pathname === "/setup" && request.method === "POST") {
      const authHeader = request.headers.get("Authorization") || "";
      const provided = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
      const valid = await verifySecret(provided, env.SETUP_KEY);
      if (!valid) return new Response("Forbidden", { status: 403 });

      const baseUrl = (env.WORKER_URL || url.origin).replace(/\/$/, "");
      const webhookUrl = `${baseUrl}/telegram`;
      await telegram(env, "setMyCommands", { commands: BOT_COMMANDS });
      await telegram(env, "setMyDescription", { description: BOT_DESCRIPTION });
      await telegram(env, "setMyShortDescription", { short_description: BOT_SHORT_DESCRIPTION });
      await telegram(env, "setChatMenuButton", { menu_button: { type: "commands" } });
      await telegram(env, "setWebhook", {
        url: webhookUrl,
        secret_token: env.WEBHOOK_SECRET,
        allowed_updates: ["message", "callback_query"]
      });
      console.log(JSON.stringify({ message: "webhook_configured", webhook: webhookUrl }));
      return json({ ok: true, webhook: webhookUrl }, 200, origin);
    }

    return json({ ok: true, service: "Mehnatkash 24/7 Bot & Register API" }, 200, origin);
  }
};
