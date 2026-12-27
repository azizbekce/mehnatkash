# Mehnatkash sayt va Telegram bot

Bu to‘plamda asl `index.html`, Cloudflare Worker backendi va GitHub Pages deploy workflow bor. Sayt arizani Worker’ga yuboradi; Worker uni Telegram bot orqali administratorga jo‘natadi. Bot `/kurslar`, `/narxlar`, `/aloqa`, `/id` buyruqlari bilan markaz ma’lumotini qaytaradi.

## 1. Tokenni yangilash

Bot tokeni chatda ko‘rinib qolgan. Telegram’da **@BotFather** ga kirib `/revoke` buyrug‘i bilan shu bot tokenini bekor qiling va yangisini oling. Yangi tokenni chatga yoki sayt fayliga yubormang/yozmang; faqat Cloudflare Worker secret sifatida saqlang.

## 2. Saytni GitHub Pages’da chiqarish

1. GitHub’da yangi, public repository yarating (masalan `mehnatkash-site`).
2. Shu papkadagi `index.html` va `.github/workflows/pages.yml` fayllarini repozitoriy ildiziga joylang.
3. Repozitoriyda **Settings → Pages → Build and deployment → Source → GitHub Actions** ni tanlang.
4. `index.html` ichidagi `API_URL` qiymatini Worker manziliga o‘zgartiring: `https://<worker-nomi>.<hisob>.workers.dev/register`.
5. `SITE_ORIGIN` secretiga GitHub Pages saytingizning aniq origin qiymatini kiriting (masalan `https://<username>.github.io` yoki custom domain). Yo‘l va oxirgi `/` qo‘shmang.

## 3. Cloudflare Worker sozlash

`wrangler.toml` ichidagi GitHub Pages va Worker URL placeholderlarini almashtiring. Cloudflare Dashboard’da **Workers & Pages → Create → Worker** yarating, `worker.js` kodini joylang va deploy qiling. Worker → **Settings → Variables and Secrets** bo‘limida quyidagi qiymatlarni kiriting:

| Nom | Turi | Qiymat |
|---|---|---|
| `BOT_TOKEN` | Secret | BotFather’dan olingan yangi token |
| `ADMIN_CHAT_ID` | Secret | Avval vaqtincha `0`; keyin botdan olgan shaxsiy chat ID |
| `SITE_ORIGIN` | Variable | Yuqorida ko‘rsatilgan GitHub Pages origin |
| `SITE_URL` | Variable | Odamlar ochadigan to‘liq GitHub Pages URL |
| `SETUP_KEY` | Secret | O‘zingiz yaratgan uzun tasodifiy qiymat |
| `WEBHOOK_SECRET` | Secret | 1–256 ta lotin harfi, raqam yoki `_`/`-` dan iborat maxfiy qiymat |
| `WORKER_URL` | Variable | Worker’ning `https://...workers.dev` manzili, oxirida `/` yo‘q |

Worker deploy bo‘lgach, `WORKER_URL` va token qiymatlari o‘rnatilganidan keyin quyidagini o‘z kompyuteringiz terminalida bajaring. URL va kalitlarni boshqalarga yubormang:

```powershell
$worker = 'https://<worker-nomi>.<hisob>.workers.dev'
$setupKey = '<Cloudflare SETUP_KEY qiymati>'
Invoke-RestMethod -Method Post -Uri "$worker/setup" -Headers @{ Authorization = "Bearer $setupKey" }
```

Bu bot buyruqlarini, tavsiflarini va Telegram webhook’ni o‘rnatadi. Botga Telegram’dan `/id` yuboring; javobdagi raqamni Cloudflare’da `ADMIN_CHAT_ID` secret qilib qo‘ying va Worker’ni redeploy qiling. Shundan so‘ng sayt arizalari shu chatga keladi. `/kurslar`, `/narxlar`, `/aloqa` botda ma’lumot beradi.

## Muhim sozlama

Kurslar, narxlar va telefon `worker.js` ichida belgilanadi. Saytdagi narx/telefon bilan mosligini tekshirib, kerak bo‘lsa ikkalasini birga yangilang. Backend bo‘lmasa, sayt dizayni ochiladi, lekin ariza Telegram’ga bormaydi.

