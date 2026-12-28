# 🎓 MEHNATKAŞ o‘quv markazi — Veb-sayt va Telegram Bot

🌐 **Onlayn sayt (GitHub Pages):** [https://azizbekce.github.io/mehnatkash/](https://azizbekce.github.io/mehnatkash/)  
🤖 **Rasmiy Telegram bot:** [@mehnatkash_regist_bot](https://t.me/mehnatkash_regist_bot)  
📢 **Telegram kanal:** [@mehnatkash_group](https://t.me/mehnatkash_group)

---

## 📌 Loyiha tarkibi

| Fayl | Vazifasi |
|---|---|
| `index.html` | O‘quv markazining zamonaviy, moslashuvchan (mobil + kompyuter) asosiy veb-sayti, kurslar filtri, to‘lov kalkulyatori va ro‘yxatdan o‘tish formasi |
| `bot.py` | Python 3.10+ da yozilgan to‘liq funksional Telegram bot hamda lokal `/register` API serveri (tashqi `pip` kutubxonalarsiz ishlaydi) |
| `worker.js` | Cloudflare Workers uchun 24/7 serverless Telegram Webhook va sayt `/register` API backendi (`BOT_KV` xotirasi bilan) |
| `wrangler.jsonc` | Cloudflare Worker va KV konfiguratsiya fayli |
| `.github/workflows/pages.yml` | Har bir `main` push bo‘lganda saytni avtomatik GitHub Pages’ga chiqaruvchi GitHub Actions workflow |
| `.env.example` | Lokal muhit o‘zgaruvchilari namunasi (`.env` fayli `.gitignore` orqali maxfiy saqlanadi) |

---

## 🤖 Telegram bot imkoniyatlari (`@mehnatkash_regist_bot`)

Bot foydalanuvchilarga quyidagi buyruqlar va qulay pastki menyu tugmalari orqali to‘liq ma’lumot beradi:

- `/start` — 🏠 Asosiy menyu (hamda saytdan kelgan `?start=savol` va `?start=r_...` arizalarini avtomatik qabul qilish)
- `/kurslar` — 📚 Barcha kurslar (`IT professional`, `IT havaskor`, `Robototexnika`, `Ingliz tili`, `Matematika`) haqida batafsil dastur va narxlar
- `/narxlar` — 💳 Kurslarning oylik to‘lov jadvali
- `/kalkulyator` — 🧮 Kurs va o‘qish muddati (1–12 oy) bo‘yicha interaktiv to‘lov kalkulyatori
- `/yozilish` — 🚀 Botning o‘zida bosqichma-bosqich sinov darsi yoki doimiy o‘qishga yozilish (`📱 Telefon raqamni yuborish` tugmasi bilan)
- `/savol` — ✉️ Markaz ma’muriyatiga savol yoki izoh yuborish
- `/manzil` — 📍 Markaz manzili, Google Xarita havolasi va aniq GPS lokatsiya
- `/aloqa` — 📞 Telefon raqamlar va barcha ijtimoiy tarmoq sahifalari
- `/haqida` — ℹ️ Mehnatkash o‘quv markazi haqida ma’lumot
- `/id` — 🆔 Foydalanuvchi va Chat ID raqamini ko‘rsatish
- `/help` — ❓ Barcha buyruqlar yo‘riqnomasi

### 👑 Administrator imkoniyatlari
- `/admin <ADMIN_SECRET>` — Shaxsiy profil yoki o‘qituvchilar guruhini admin sifatida ulash (barcha yangi arizalar va savollar shu chatga keladi)
- `/stat` — Arizalar (sayt / bot) va kurslar bo‘yicha statistika
- `/arizalar` — Oxirgi 10 ta ariza ro‘yxati
- **Tezkor javob (Reply):** Botga kelgan har qanday ariza yoki savol xabariga Telegram’ning o‘zida **Reply** qilib matn yozsangiz, javobingiz to‘g‘ridan-to‘g‘ri o‘sha o‘quvchiga yuboriladi!

---

## ▶️ Lokal ishga tushirish (`bot.py`)

1. `.env.example` faylidan nusxa olib `.env` yarating va `BOT_TOKEN` qiymatini kiriting.
2. Terminalda ishga tushiring:
   ```powershell
   python bot.py
   ```
3. Telegram’da `@mehnatkash_regist_bot` ga kirib `/admin <ADMIN_SECRET>` yuboring.

---

## ☁️ 24/7 Cloudflare Workers holati (Faol)

Bot va saytning `/register` API xizmati **Cloudflare Workers** hamda **Workers KV (`BOT_KV`)** bulutida 24/7 rejimda ishlab turibdi (kompyuter o‘chiq paytda ham uzluksiz ishlaydi):

- **Worker API manzili:** `https://mehnatkash-regist-bot-worker.mehnatkash.workers.dev`
- **Holatni tekshirish:** `https://mehnatkash-regist-bot-worker.mehnatkash.workers.dev/health`
- **Sayt arizalari endpointi:** `POST https://mehnatkash-regist-bot-worker.mehnatkash.workers.dev/register`
- **Telegram Webhook:** `POST https://mehnatkash-regist-bot-worker.mehnatkash.workers.dev/telegram`
