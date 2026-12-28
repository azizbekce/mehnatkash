/**
 * MEHNATKAŞ o‘quv markazi — Cloudflare Worker (24/7 Serverless Telegram Bot + Sayt API).
 *
 * Vazifalari:
 * 1. POST /register — GitHub Pages saytidan kelgan kursga yozilish arizalarini Telegram orqali adminga yuboradi.
 * 2. POST /telegram — Telegram Webhook: foydalanuvchilarga 24/7 rejimda kurslar, narxlar, kalkulyator,
 *    manzil, aloqa ma'lumotlarini beradi, bot ichida arizalar va savollarni qabul qiladi.
 * 3. POST /setup — Bot komandalari, tavsiflari va webhook manzilini bir buyruq bilan sozlaydi.
 *
 * Maxfiy o'zgaruvchilar (Cloudflare Worker Secrets):
 * - BOT_TOKEN      : @BotFather bergan token
 * - ADMIN_CHAT_ID  : Arizalar boradigan Chat ID (vergul bilan bir nechta yozish mumkin: "12345678,-100987654")
 * - SETUP_KEY      : /setup va /admin buyrug'i uchun maxfiy kalit
 * - WEBHOOK_SECRET : Telegram webhook xavfsizlik tokeni (lotin harf, raqam, _ va -)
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

const COURSES = [
  {
    name: "IT professional",
    emoji: "💻",
    price: 500000,
    desc: "Kompyuter savodxonligi, kompyuterni yig‘ish va ajratish, ichki qismlarini chuqur o‘rganish. Darslar «Mehnatkash» kitobi asosida o‘tiladi va Python dasturlash tili o‘rgatiladi.",
    bullets: [
      "Kompyuter arxitekturasi va ichki qismlar",
      "Kompyuterni mustaqil yig‘ish, ajratish va sozlash",
      "«Mehnatkash» qo‘llanmasi asosida tizimli darslar",
      "Python dasturlash tili asoslari va amaliyot"
    ]
  },
  {
    name: "IT havaskor",
    emoji: "🖥",
    price: 400000,
    desc: "Boshlang‘ich daraja: kompyuterning ichki qismlari bilan tanishasiz va ustoz yordamida uni yig‘ish hamda ajratishni o‘rganasiz.",
    bullets: [
      "Noldan boshlovchilar uchun qulay dastur",
      "Kompyuter ichki qismlari bilan yaqindan tanishuv",
      "Ustoz yordamida yig‘ish va ajratish amaliyoti",
      "IT professional bosqichiga mustahkam poydevor"
    ]
  },
  {
    name: "Robototexnika",
    emoji: "🤖",
    price: 500000,
    desc: "Elektronika noldan o‘rgatiladi: sxema yig‘ish, datchik va motorlar bilan ishlash, mikrokontrollerni dasturlash va o‘z robotingizni yasash.",
    bullets: [
      "Elektronika va sxema yig‘ish asoslari",
      "Datchik (sensor) va motorlar bilan ishlash",
      "Mikrokontrollerni dasturlash",
      "Shaxsiy robot loyihalarini yasash"
    ]
  },
  {
    name: "Ingliz tili",
    emoji: "🇬🇧",
    price: 400000,
    desc: "Boshlang‘ich darajadan: so‘z boyligi, grammatika, tinglab tushunish, o‘qish, yozish va erkin so‘zlashuv mashqlari.",
    bullets: [
      "Grammatika va so‘z boyligi (Vocabulary)",
      "Listening va Reading ko‘nikmalari",
      "Writing va erkin so‘zlashuv (Speaking)",
      "IELTS / CEFR imtihonlariga poydevor"
    ]
  },
  {
    name: "Matematika",
    emoji: "📐",
    price: 400000,
    desc: "Mavzularni asosidan tushunib o‘rganish, mantiqiy fikrlash, masala yechish va imtihonlarga tayyorgarlik.",
    bullets: [
      "Mavzularni tub mohiyatidan tushunib o‘rganish",
      "Mantiqiy fikrlashni rivojlantirish",
      "Masala va testlar yechish amaliyoti",
      "Imtihonlarga puxta tayyorgarlik"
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

// Warm isolate xotirasi (qo'shimcha qulaylik uchun; ForceReply bilan stateless ham ishlaydi)
const memSessions = new Map();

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

function adminIds(env) {
  return String(env.ADMIN_CHAT_ID || "")
    .split(/[,;\s]+/)
    .map(s => s.trim())
    .filter(s => /^-?\d+$/.test(s) && s !== "0");
}

async function telegram(env, method, body) {
  const response = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const result = await response.json();
  if (!response.ok || !result.ok) throw new Error(result.description || "Telegram API error");
  return result;
}

async function sendMsg(env, chatId, text, replyMarkup = undefined) {
  const body = { chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true };
  if (replyMarkup) body.reply_markup = replyMarkup;
  return telegram(env, "sendMessage", body);
}

async function notifyAdmins(env, htmlText) {
  const ids = adminIds(env);
  let sent = 0;
  for (const id of ids) {
    try {
      await sendMsg(env, id, htmlText);
      sent++;
    } catch {}
  }
  return sent;
}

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
  return `📚 <b>${CENTER_NAME} — O‘quv kurslari</b>\n\n${list}\n\n👇 Batafsil ko‘rish yoki yozilish uchun kursni tanlang:`;
}

function courseDetailView(idx) {
  const c = COURSES[idx] || COURSES[0];
  const bullets = c.bullets.map(b => `  ✅ ${esc(b)}`).join("\n");
  const text =
    `${c.emoji} <b>${esc(c.name)} kursi</b>\n━━━━━━━━━━━━━━━━━━\n${esc(c.desc)}\n\n` +
    `📌 <b>Kursda nimalar o‘rgatiladi:</b>\n${bullets}\n\n` +
    `💳 <b>Oylik to‘lov:</b> <code>${fmtSom(c.price)}</code>\n📍 <b>Manzil:</b> ${esc(ADDRESS)}`;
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
    `📚 <b>Kurs:</b> ${c.emoji} ${esc(c.name)}\n` +
    `🗓 <b>Muddat:</b> <b>${months} oy</b>\n` +
    `💵 <b>Oylik:</b> <code>${fmtSom(c.price)}</code>\n━━━━━━━━━━━━━━━━━━\n` +
    `💰 <b>Jami (${months} oy):</b> <code>${fmtSom(c.price * months)}</code>`;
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
      `✨ Boshlashdan oldin <b>sinov darsiga</b> yozilishingiz mumkin!`,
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
      `📞 <b>${CENTER_NAME} — Aloqa</b>\n━━━━━━━━━━━━━━━━━━\n` +
      `☎️ <b>Telefon 1:</b> ${PHONE_1}\n☎️ <b>Telefon 2:</b> ${PHONE_2}\n` +
      `📍 <b>Manzil:</b> ${esc(ADDRESS)}\n🌐 <b>Sayt:</b> ${esc(siteUrl)}\n📢 <b>Kanal:</b> @mehnatkash_group`,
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

async function handleCallback(cb, env) {
  const chatId = cb.message?.chat?.id;
  const msgId = cb.message?.message_id;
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
  if (data === "reg_start") {
    return sendMsg(env, chatId, "🚀 <b>Kursga yozilish</b>\n\n👇 Yo‘nalishni tanlang:", {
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
  if (data.startsWith("reg_c:")) {
    const idx = Number(data.split(":")[1]);
    const c = COURSES[idx] || COURSES[0];
    return editOrSend(`🚀 Tanlangan kurs: <b>${esc(c.name)}</b>\n👇 Yozilish turini tanlang:`, {
      inline_keyboard: [
        [{ text: "🎯 Sinov darsi", callback_data: `reg_t:${idx}:0` }],
        [{ text: "📘 Doimiy o‘qish", callback_data: `reg_t:${idx}:1` }]
      ]
    });
  }
  if (data.startsWith("reg_t:")) {
    const [, cIdx, tIdx] = data.split(":");
    const kurs = (COURSES[Number(cIdx)] || COURSES[0]).name;
    const turi = REG_TYPES[Number(tIdx)] || REG_TYPES[0];
    memSessions.set(chatId, { mode: "reg", kurs, turi });
    return sendMsg(
      env,
      chatId,
      `📝 <b>Ro‘yxatdan o‘tish</b> [${esc(kurs)} | ${esc(turi)}]\n\n` +
        `Ismingiz va telefon raqamingizni bitta xabarda yozib yuboring.\n` +
        `<i>Masalan: Azizbek Karimov, +998 90 123 45 67, kechki vaqt</i>`,
      { force_reply: true, input_field_placeholder: "Ismingiz, +998 90 123 45 67" }
    );
  }
  if (data === "ask_question") {
    memSessions.set(chatId, { mode: "savol" });
    return sendMsg(
      env,
      chatId,
      "✍️ <b>Savol yoki murojaatingizni yozib yuboring</b> [#SAVOL]:\n\nAdministratorlarimiz tez orada javob qaytarishadi.",
      { force_reply: true, input_field_placeholder: "Savolingizni shu yerga yozing..." }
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
  const isAdmin = adminIds(env).includes(String(chatId));

  // Admin Reply -> foydalanuvchiga javob qaytarish
  const replyOrig = message.reply_to_message?.text || "";
  if (isAdmin && replyOrig && text && !text.startsWith("/")) {
    const m = replyOrig.match(/#UID(-?\d+)/);
    if (m) {
      await sendMsg(
        env,
        m[1],
        `💬 <b>${CENTER_NAME} administratoridan javob:</b>\n━━━━━━━━━━━━━━━━━━\n${esc(text)}`,
        MAIN_KEYBOARD
      );
      await sendMsg(env, chatId, "✅ Javobingiz foydalanuvchiga yuborildi!");
      return;
    }
  }

  if (text === "❌ Bekor qilish" || text === "/bekor") {
    memSessions.delete(chatId);
    return sendMsg(env, chatId, "✅ Amal bekor qilindi.", MAIN_KEYBOARD);
  }

  if (text.startsWith("/")) {
    memSessions.delete(chatId);
    const [rawCmd, ...rest] = text.split(/\s+/);
    const cmd = rawCmd.toLowerCase().split("@")[0];
    const arg = rest.join(" ").trim();

    if (cmd === "/start") {
      if (arg === "savol") {
        memSessions.set(chatId, { mode: "savol" });
        return sendMsg(
          env,
          chatId,
          "✍️ <b>Savol yoki murojaatingizni yozib yuboring</b> [#SAVOL]:\n\nAdministratorlarimiz tez orada javob berishadi.",
          { force_reply: true, input_field_placeholder: "Savolingizni yozing..." }
        );
      }
      if (arg.startsWith("r_")) {
        const reg = decodeWebRegPayload(arg);
        if (reg) {
          const uid = tgUser.id || chatId;
          const uname = tgUser.username ? ` (@${esc(tgUser.username)})` : "";
          await notifyAdmins(
            env,
            `🔔 <b>YANGI ARIZA (Veb-saytdan)</b>\n━━━━━━━━━━━━━━━━━━\n` +
              `👤 <b>Ism:</b> ${esc(reg.ism)}\n📞 <b>Telefon:</b> ${esc(reg.telefon)}\n` +
              `📚 <b>Kurs:</b> ${esc(reg.kurs)}\n🎯 <b>Turi:</b> ${esc(reg.turi)}\n` +
              `📝 <b>Izoh:</b> ${esc(reg.izoh || "—")}\n` +
              `💬 <b>Telegram:</b> <a href="tg://user?id=${uid}">${esc(reg.ism)}</a>${uname} [<code>#UID${uid}</code>]`
          );
          return sendMsg(
            env,
            chatId,
            `✅ <b>Arizangiz qabul qilindi!</b>\n━━━━━━━━━━━━━━━━━━\n` +
              `👤 <b>Ism:</b> ${esc(reg.ism)}\n📞 <b>Telefon:</b> ${esc(reg.telefon)}\n` +
              `📚 <b>Kurs:</b> ${esc(reg.kurs)} (${esc(reg.turi)})\n\nTez orada siz bilan bog‘lanamiz!`,
            MAIN_KEYBOARD
          );
        }
      }
      return sendMsg(
        env,
        chatId,
        `👋 Assalomu alaykum, <b>${esc(tgUser.first_name || "do‘stim")}</b>!\n` +
          `🎓 <b>${CENTER_NAME}</b> rasmiy botiga xush kelibsiz!\n\n👇 Kerakli bo‘limni tanlang:`,
        MAIN_KEYBOARD
      );
    }
    if (cmd === "/kurslar") return sendMsg(env, chatId, coursesOverviewText(), coursesInlineKb());
    if (cmd === "/narxlar") { const v = pricesView(siteUrl); return sendMsg(env, chatId, v.text, v.kb); }
    if (cmd === "/kalkulyator") { const v = calculatorView(0, 3); return sendMsg(env, chatId, v.text, v.kb); }
    if (cmd === "/yozilish") return handleCallback({ id: "0", data: "reg_start", message: { chat: { id: chatId } } }, env);
    if (cmd === "/savol") return handleCallback({ id: "0", data: "ask_question", message: { chat: { id: chatId } } }, env);
    if (cmd === "/aloqa") { const v = contactView(siteUrl); return sendMsg(env, chatId, v.text, v.kb); }
    if (cmd === "/manzil") {
      await sendMsg(env, chatId, `📍 <b>Manzilimiz:</b>\n🏛 <b>${esc(ADDRESS)}</b>\n📞 ${PHONE_1}`, {
        inline_keyboard: [[{ text: "🗺 Google Xaritada ochish", url: MAP_URL }]]
      });
      try { await telegram(env, "sendLocation", { chat_id: chatId, latitude: LATITUDE, longitude: LONGITUDE }); } catch {}
      return;
    }
    if (cmd === "/haqida") {
      return sendMsg(
        env,
        chatId,
        `ℹ️ <b>${CENTER_NAME}</b> — 2020-yildan buyon IT, Robototexnika, Ingliz tili va Matematika fanlaridan amaliy darslar berib kelayotgan o‘quv markazi.\n\n📍 ${esc(ADDRESS)}\n📞 ${PHONE_1} | ${PHONE_2}`,
        MAIN_KEYBOARD
      );
    }
    if (cmd === "/id") return sendMsg(env, chatId, `🆔 Chat ID: <code>${chatId}</code>`, MAIN_KEYBOARD);
    if (cmd === "/help") {
      return sendMsg(
        env,
        chatId,
        "❓ <b>Buyruqlar:</b>\n/start — Bosh menyu\n/kurslar — Kurslar\n/narxlar — Narxlar\n/kalkulyator — To‘lov kalkulyatori\n/yozilish — Kursga yozilish\n/savol — Savol yozish\n/manzil — Manzil va xarita\n/aloqa — Aloqa\n/haqida — Markaz haqida\n/id — Chat ID",
        MAIN_KEYBOARD
      );
    }
  }

  // Stateless ForceReply yoki session tekshiruvi
  const sess = memSessions.get(chatId);
  const regMatch = replyOrig.match(/Ro‘yxatdan o‘tish \[(.+?) \| (.+?)\]/);
  if ((sess && sess.mode === "reg") || regMatch) {
    const kurs = sess?.kurs || regMatch[1];
    const turi = sess?.turi || regMatch[2];
    const phone = cleanPhone(text);
    if (!phone) {
      return sendMsg(
        env,
        chatId,
        `⚠️ Iltimos, ismingiz va 9 xonali telefon raqamingizni to‘g‘ri yozing.\nRo‘yxatdan o‘tish [${esc(kurs)} | ${esc(turi)}]`,
        { force_reply: true, input_field_placeholder: "Ismingiz, +998 90 123 45 67" }
      );
    }
    memSessions.delete(chatId);
    const parts = text.split(",").map(s => s.trim()).filter(Boolean);
    const ism = (parts[0] && !cleanPhone(parts[0]) ? parts[0] : `${tgUser.first_name || "O‘quvchi"}`).slice(0, 60);
    const izoh = parts.slice(1).filter(p => !cleanPhone(p)).join(", ").slice(0, 300);
    const uid = tgUser.id || chatId;
    const uname = tgUser.username ? ` (@${esc(tgUser.username)})` : "";
    await notifyAdmins(
      env,
      `🔔 <b>YANGI ARIZA (Telegram botdan)</b>\n━━━━━━━━━━━━━━━━━━\n` +
        `👤 <b>Ism:</b> ${esc(ism)}\n📞 <b>Telefon:</b> ${esc(phone)}\n` +
        `📚 <b>Kurs:</b> ${esc(kurs)}\n🎯 <b>Turi:</b> ${esc(turi)}\n📝 <b>Izoh:</b> ${esc(izoh || "—")}\n` +
        `💬 <b>Telegram:</b> <a href="tg://user?id=${uid}">${esc(ism)}</a>${uname} [<code>#UID${uid}</code>]`
    );
    return sendMsg(
      env,
      chatId,
      `✅ <b>Arizangiz qabul qilindi!</b>\n👤 ${esc(ism)} | 📞 ${esc(phone)}\n📚 ${esc(kurs)} (${esc(turi)})\n\nTez orada siz bilan bog‘lanamiz!`,
      MAIN_KEYBOARD
    );
  }

  if ((sess && sess.mode === "savol") || replyOrig.includes("[#SAVOL]")) {
    memSessions.delete(chatId);
    const uid = tgUser.id || chatId;
    const fullName = `${tgUser.first_name || ""} ${tgUser.last_name || ""}`.trim() || "Foydalanuvchi";
    const uname = tgUser.username ? ` (@${esc(tgUser.username)})` : "";
    await notifyAdmins(
      env,
      `✉️ <b>YANGI SAVOL</b>\n━━━━━━━━━━━━━━━━━━\n` +
        `👤 <b>Kimdan:</b> <a href="tg://user?id=${uid}">${esc(fullName)}</a>${uname} [<code>#UID${uid}</code>]\n\n` +
        `💬 <b>Xabar:</b>\n${esc(text)}\n\n<i>↩️ Javob berish uchun ushbu xabarga Reply qiling.</i>`
    );
    return sendMsg(env, chatId, "✅ Savolingiz administratorlarga yuborildi! Tez orada javob beramiz.", MAIN_KEYBOARD);
  }

  // Menyu tugmalari
  if (text === "📚 Kurslar") return sendMsg(env, chatId, coursesOverviewText(), coursesInlineKb());
  if (text === "💳 Narxlar") { const v = pricesView(siteUrl); return sendMsg(env, chatId, v.text, v.kb); }
  if (text === "🧮 Kalkulyator") { const v = calculatorView(0, 3); return sendMsg(env, chatId, v.text, v.kb); }
  if (text === "🚀 Kursga yozilish") return handleCallback({ id: "0", data: "reg_start", message: { chat: { id: chatId } } }, env);
  if (text === "📍 Manzil") {
    await sendMsg(env, chatId, `📍 <b>Manzilimiz:</b>\n🏛 <b>${esc(ADDRESS)}</b>\n📞 ${PHONE_1} | ${PHONE_2}`, {
      inline_keyboard: [[{ text: "🗺 Google Xaritada ochish", url: MAP_URL }]]
    });
    try { await telegram(env, "sendLocation", { chat_id: chatId, latitude: LATITUDE, longitude: LONGITUDE }); } catch {}
    return;
  }
  if (text === "📞 Aloqa") { const v = contactView(siteUrl); return sendMsg(env, chatId, v.text, v.kb); }
  if (text === "✉️ Savol yozish") return handleCallback({ id: "0", data: "ask_question", message: { chat: { id: chatId } } }, env);
  if (text === "ℹ️ Markaz haqida") {
    return sendMsg(
      env,
      chatId,
      `ℹ️ <b>${CENTER_NAME}</b> — IT, Robototexnika, Ingliz tili va Matematika kurslari. Har bir darsda nazariya amaliyot bilan mustahkamlanadi!\n\n📍 ${esc(ADDRESS)}\n📞 ${PHONE_1} | ${PHONE_2}`,
      MAIN_KEYBOARD
    );
  }

  return sendMsg(env, chatId, "👇 Kerakli bo‘limni menyudan tanlang:", MAIN_KEYBOARD);
}

export default {
  async fetch(request, env) {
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

    if (url.pathname === "/register" && request.method === "POST") {
      try {
        const data = await request.json();
        if (data.hp) return json({ ok: true }, 200, origin);
        const name = esc(data.ism);
        const phone = cleanPhone(data.telefon);
        const course = esc(data.kurs);
        const type = esc(data.turi);
        const note = esc(data.izoh).slice(0, 600);
        if (name.length < 2 || name.length > 100 || !phone || !course || !type)
          return json({ ok: false, error: "Ma’lumotlarni tekshirib qayta yuboring." }, 400, origin);

        const msg =
          `🔔 <b>YANGI ARIZA (Veb-saytdan)</b>\n━━━━━━━━━━━━━━━━━━\n` +
          `👤 <b>Ism:</b> ${name}\n📞 <b>Telefon:</b> ${esc(phone)}\n` +
          `📚 <b>Kurs:</b> ${course}\n🎯 <b>Yozilish turi:</b> ${type}\n` +
          `📝 <b>Izoh:</b> ${note || "—"}`;
        const sent = await notifyAdmins(env, msg);
        if (!sent) return json({ ok: false, error: "Admin chat hali ulanmagan." }, 503, origin);
        return json({ ok: true }, 200, origin);
      } catch {
        return json({ ok: false, error: "Arizani yuborib bo‘lmadi. Keyinroq urinib ko‘ring." }, 500, origin);
      }
    }

    if (url.pathname === "/telegram" && request.method === "POST") {
      if (env.WEBHOOK_SECRET && request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.WEBHOOK_SECRET)
        return new Response("Forbidden", { status: 403 });
      try {
        await handleUpdate(await request.json(), env);
        return new Response("ok");
      } catch {
        return new Response("Temporary error", { status: 500 });
      }
    }

    if (url.pathname === "/setup" && request.method === "POST") {
      if (!env.SETUP_KEY || request.headers.get("Authorization") !== `Bearer ${env.SETUP_KEY}`)
        return new Response("Forbidden", { status: 403 });
      const webhookUrl = `${(env.WORKER_URL || url.origin).replace(/\/$/, "")}/telegram`;
      await telegram(env, "setMyCommands", { commands: BOT_COMMANDS });
      await telegram(env, "setMyDescription", { description: BOT_DESCRIPTION });
      await telegram(env, "setMyShortDescription", { short_description: BOT_SHORT_DESCRIPTION });
      await telegram(env, "setChatMenuButton", { menu_button: { type: "commands" } });
      await telegram(env, "setWebhook", {
        url: webhookUrl,
        secret_token: env.WEBHOOK_SECRET,
        allowed_updates: ["message", "callback_query"]
      });
      return json({ ok: true, webhook: webhookUrl });
    }

    return json({ ok: true, service: "Mehnatkash Bot & Register API" }, 200, origin);
  }
};
