const COURSES = [
  ["IT professional", 500000, "Kompyuter savodxonligi, qurilma qismlarini yig‘ish va ajratish, Python dasturlash."],
  ["IT havaskor", 400000, "Kompyuter qismlari va ularni yig‘ish bilan boshlang‘ich tanishuv."],
  ["Robototexnika", 500000, "Elektronika, sensorlar, motorlar va mikrokontrollerlar bilan ishlash."],
  ["Ingliz tili", 400000, "So‘z boyligi, grammatika, tinglab tushunish va suhbat mashqlari."],
  ["Matematika", 400000, "Asosiy mavzular, mantiqiy fikrlash va masala yechish."]
];
const PHONE = "+998 90 145 22 55";
const BOT_COMMANDS = [
  { command: "start", description: "Botni boshlash va ma’lumot olish" },
  { command: "kurslar", description: "Markazdagi kurslar haqida" },
  { command: "narxlar", description: "Kurslarning oylik narxlari" },
  { command: "aloqa", description: "Telefon va yozilish havolasi" },
  { command: "id", description: "Chat ID ni ko‘rsatish" },
  { command: "help", description: "Buyruqlar ro‘yxati" }
];
const BOT_DESCRIPTION = "Mehnatkash o‘quv markazi kurslari, narxlari va yozilish bo‘yicha ma’lumot beruvchi bot.";
const BOT_SHORT_DESCRIPTION = "Kurslar, narxlar va markaz bilan aloqa.";

function json(data, status = 200, origin = "*") {
  return new Response(JSON.stringify(data), { status, headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  }});
}
function text(value) { return String(value ?? "").replace(/[<>]/g, "").trim(); }
function money(value) { return new Intl.NumberFormat("uz-UZ").format(value) + " so‘m / oy"; }
function courseList(pricesOnly = false) {
  return COURSES.map(([name, price, desc]) => `• ${name} — ${money(price)}${pricesOnly ? "" : `\n  ${desc}`}`).join("\n");
}
async function telegram(env, method, body) {
  const response = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
  });
  const result = await response.json();
  if (!response.ok || !result.ok) throw new Error("Telegram API request failed");
  return result;
}
async function answerBot(update, env) {
  const message = update.message;
  if (!message?.chat?.id || typeof message.text !== "string") return;
  const command = message.text.trim().split(/\s+/, 1)[0].toLowerCase().split("@")[0];
  let reply;
  if (["/start", "/help"].includes(command)) {
    reply = "Assalomu alaykum! Mehnatkash o‘quv markazi botiga xush kelibsiz.\n\n/kurslar — kurslar haqida\n/narxlar — oylik narxlar\n/aloqa — bog‘lanish va sayt orqali yozilish";
  } else if (command === "/kurslar") {
    reply = "📚 Kurslarimiz:\n" + courseList();
  } else if (command === "/narxlar") {
    reply = "💳 Oylik kurs narxlari:\n" + courseList(true);
  } else if (command === "/aloqa") {
    reply = `📞 Telefon: ${PHONE}\n📝 Sayt orqali ariza: ${env.SITE_URL || "Sayt havolasini markazdan oling."}`;
  } else if (command === "/id") {
    reply = `Chat ID: ${message.chat.id}`;
  } else {
    reply = "Buyruqni tushunmadim. /help buyrug‘i orqali mavjud buyruqlarni ko‘ring.";
  }
  await telegram(env, "sendMessage", { chat_id: message.chat.id, text: reply, disable_web_page_preview: true });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const allowedOrigin = env.SITE_ORIGIN || "*";
    if (request.method === "OPTIONS" && url.pathname === "/register") return new Response(null, { status: 204, headers: {
      "Access-Control-Allow-Origin": allowedOrigin, "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400"
    }});

    if (url.pathname === "/register" && request.method === "POST") {
      try {
        const data = await request.json();
        if (data.hp) return json({ ok: true }, 200, allowedOrigin);
        const name = text(data.ism), phone = text(data.telefon), course = text(data.kurs);
        const type = text(data.turi), note = text(data.izoh).slice(0, 1000);
        if (name.length < 2 || name.length > 100 || !/^\+998\s?\d{9}$/.test(phone) || !course || !type)
          return json({ ok: false, error: "Ma’lumotlarni tekshirib qayta yuboring." }, 400, allowedOrigin);
        const message = `📝 Saytdan yangi ariza\nIsm: ${name}\nTelefon: ${phone}\nKurs: ${course}\nMurojaat turi: ${type}\nIzoh: ${note || "—"}`;
        await telegram(env, "sendMessage", { chat_id: env.ADMIN_CHAT_ID, text: message });
        return json({ ok: true }, 200, allowedOrigin);
      } catch {
        return json({ ok: false, error: "Arizani yuborib bo‘lmadi. Keyinroq urinib ko‘ring." }, 500, allowedOrigin);
      }
    }

    if (url.pathname === "/telegram" && request.method === "POST") {
      if (request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.WEBHOOK_SECRET)
        return new Response("Forbidden", { status: 403 });
      try { await answerBot(await request.json(), env); return new Response("ok"); }
      catch { return new Response("Temporary error", { status: 500 }); }
    }

    if (url.pathname === "/setup" && request.method === "POST") {
      if (!env.SETUP_KEY || request.headers.get("Authorization") !== `Bearer ${env.SETUP_KEY}`)
        return new Response("Forbidden", { status: 403 });
      const webhookUrl = `${env.WORKER_URL.replace(/\/$/, "")}/telegram`;
      await telegram(env, "setMyCommands", { commands: BOT_COMMANDS });
      await telegram(env, "setMyDescription", { description: BOT_DESCRIPTION });
      await telegram(env, "setMyShortDescription", { short_description: BOT_SHORT_DESCRIPTION });
      await telegram(env, "setWebhook", { url: webhookUrl, secret_token: env.WEBHOOK_SECRET, allowed_updates: ["message"] });
      return json({ ok: true, webhook: webhookUrl });
    }

    return new Response("Mehnatkash bot API", { status: 200 });
  }
};
