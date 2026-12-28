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
| `worker.js` | Cloudflare Workers uchun 24/7 serverless Telegram Webhook va sayt `/register` API backendi |
| `wrangler.toml` | Cloudflare Worker konfiguratsiya fayli |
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

## ☁️ Cloudflare Workers orqali 24/7 bulutda ishlatish (ixtiyoriy)

Kompyuter o‘chiq paytda ham bot va sayt formasi to‘g‘ridan-to‘g‘ri API orqali 24/7 ishlashi uchun:

1. Cloudflare Dashboard → **Workers & Pages → Create Worker** bo‘limiga `worker.js` kodini joylang va deploy qiling.
2. Worker → **Settings → Variables and Secrets** bo‘limiga quyidagilarni kiriting:
   - `BOT_TOKEN` *(Secret)* — BotFather tokeni
   - `ADMIN_CHAT_ID` *(Secret)* — Botda `/id` bosganda chiqqan Chat ID (bir nechta bo‘lsa vergul bilan)
   - `SETUP_KEY` *(Secret)* — O‘zingiz tanlagan maxfiy kalit
   - `WEBHOOK_SECRET` *(Secret)* — Lotin harflari va raqamlardan iborat maxfiy satr
   - `SITE_ORIGIN` *(Variable)* — `https://azizbekce.github.io`
   - `SITE_URL` *(Variable)* — `https://azizbekce.github.io/mehnatkash/`
   - `WORKER_URL` *(Variable)* — Worker manzili (`https://...workers.dev`)
3. Webhook va komandalarni faollashtirish uchun PowerShell’da bir marta chaqiring:
   ```powershell
   Invoke-RestMethod -Method Post -Uri "https://<worker-manzili>.workers.dev/setup" -Headers @{ Authorization = "Bearer <SETUP_KEY>" }
   ```
4. `index.html` ichidagi `API_URL` qatoriga `https://<worker-manzili>.workers.dev/register` manzilini yozib GitHub’ga push qiling. *(Worker ulanmagan holatda ham sayt formasi avtomatik ravishda Telegram bot tasdiqlash oynasi orqali arizalarni bexato yetkazadi!)*
