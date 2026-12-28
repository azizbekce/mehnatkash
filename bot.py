#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
MEHNATKAŞ o'quv markazi — Rasmiy Telegram bot va Web-sayt API serveri.

Vazifalari:
1. Foydalanuvchilarga o'quv markazi, kurslar, narxlar, kalkulyator, manzil va aloqa haqida to'liq ma'lumot berish.
2. Botning o'zida bosqichma-bosqich kursga / sinov darsiga yozilish va savol yuborish.
3. Saytdan (POST /register yoki ?start=r_<payload> hamda ?start=savol) kelgan arizalarni qabul qilib,
   barcha ulangan administratorlarga yetkazish va lokal zaxirada (data/) saqlash.
4. Administratorlar uchun /admin, /stat, /arizalar buyruqlari hamda xabarga Reply qilish orqali
   foydalanuvchiga to'g'ridan-to'g'ri javob qaytarish.
"""

from __future__ import annotations

import base64
import html
import json
import logging
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

# O'zbekiston vaqt mintaqasi (UTC+5)
UZ_TZ = timezone(timedelta(hours=5))
BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
STATE_FILE = DATA_DIR / "state.json"

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
log = logging.getLogger("mehnatkash-bot")


def load_dotenv(env_path: Path) -> None:
    """Tashqi kutubxonasiz .env faylini yuklash."""
    if not env_path.exists():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = val


load_dotenv(BASE_DIR / ".env")

BOT_TOKEN = os.environ.get("BOT_TOKEN", "").strip()
ADMIN_SECRET = os.environ.get("ADMIN_SECRET", "mehnatkash2026").strip()
SITE_ORIGIN = os.environ.get("SITE_ORIGIN", "https://azizbekce.github.io").strip().rstrip("/")
SITE_URL = os.environ.get("SITE_URL", "https://azizbekce.github.io/mehnatkash/").strip()
PORT = int(os.environ.get("PORT", "8787"))

ENV_ADMIN_IDS: set[int] = set()
for part in os.environ.get("ADMIN_CHAT_IDS", "").replace(";", ",").split(","):
    part = part.strip()
    if part and re.fullmatch(r"-?\d+", part):
        ENV_ADMIN_IDS.add(int(part))

# Markaz ma'lumotlari va kurslar (index.html bilan 100% uyg'un)
CENTER_NAME = "MEHNATKAŞ o‘quv markazi"
PHONE_1 = "+998 90 145 22 55"
PHONE_2 = "+998 90 525 96 99"
ADDRESS = "Andijon shahri, Eski shahar, Devonaboy masjidi ro‘parasi"
MAP_URL = "https://www.google.com/maps/search/?api=1&query=Mehnatkash+Group+Q8PR%2BP7+Andijan"
LATITUDE = 40.786812
LONGITUDE = 72.340938
TG_CHANNEL = "https://t.me/mehnatkash_group"
INSTAGRAM_URL = "https://www.instagram.com/mehnatkash_group"
YOUTUBE_URL = "https://www.youtube.com/@mehnatkash_group"
BOT_USERNAME = "mehnatkash_regist_bot"

COURSES: list[dict[str, Any]] = [
    {
        "name": "IT professional",
        "emoji": "💻",
        "price": 500_000,
        "desc": (
            "Kompyuter savodxonligi, kompyuterni yig‘ish va ajratish, ichki qismlarini chuqur o‘rganish. "
            "Darslar maxsus «Mehnatkash» kitobi asosida o‘tiladi hamda Python dasturlash tili o‘rgatiladi."
        ),
        "bullets": [
            "Kompyuter arxitekturasi va barcha ichki qismlar",
            "Kompyuterni mustaqil yig‘ish, ajratish va sozlash",
            "«Mehnatkash» o‘quv qo‘llanmasi asosida tizimli ta’lim",
            "Python dasturlash tili asoslari va amaliy mashqlar",
        ],
    },
    {
        "name": "IT havaskor",
        "emoji": "🖥",
        "price": 400_000,
        "desc": (
            "Boshlang‘ich daraja: kompyuterning ichki qismlari bilan tanishasiz va ustoz yordamida "
            "uni yig‘ish hamda ajratishni amalda o‘rganasiz. Chuqurroq bilim IT professional kursida beriladi."
        ),
        "bullets": [
            "Noldan boshlovchilar uchun qulay dastur",
            "Kompyuter qismlari bilan yaqindan tanishuv",
            "Ustoz nazoratida yig‘ish va ajratish amaliyoti",
            "Keyingi bosqich (IT professional) uchun mustahkam poydevor",
        ],
    },
    {
        "name": "Robototexnika",
        "emoji": "🤖",
        "price": 500_000,
        "desc": (
            "Elektronika noldan o‘rgatiladi: sxema yig‘ish, datchik va motorlar bilan ishlash, "
            "mikrokontrollerni dasturlash va o‘z robotingizni yasash."
        ),
        "bullets": [
            "Elektronika va sxemotexnika asoslari noldan",
            "Sensorlar (datchiklar), motorlar va modullar bilan ishlash",
            "Mikrokontrollerni dasturlash",
            "Haqiqiy ishlaydigan shaxsiy robot loyihalarini yasash",
        ],
    },
    {
        "name": "Ingliz tili",
        "emoji": "🇬🇧",
        "price": 400_000,
        "desc": (
            "Boshlang‘ich darajadan: so‘z boyligi, grammatika, tinglab tushunish, o‘qish, yozish "
            "va erkin so‘zlashuv mashqlari."
        ),
        "bullets": [
            "Grammatika va faol so‘z boyligi (Vocabulary)",
            "Tinglab tushunish (Listening) va o‘qish (Reading)",
            "Yozish (Writing) va erkin muloqot (Speaking)",
            "IELTS / CEFR imtihonlariga mustahkam poydevor",
        ],
    },
    {
        "name": "Matematika",
        "emoji": "📐",
        "price": 400_000,
        "desc": (
            "Mavzularni asosidan tushunib o‘rganish, mantiqiy fikrlash, masala yechish "
            "va imtihonlarga puxta tayyorgarlik."
        ),
        "bullets": [
            "Mavzularni formulani yodlab emas, tub mohiyatidan tushunish",
            "Mantiqiy va tahliliy fikrlashni rivojlantirish",
            "Turli darajadagi test va masalalar yechish amaliyoti",
            "Maktab hamda OTM kirish imtihonlariga tayyorgarlik",
        ],
    },
]

REG_TYPES = ["Sinov darsi", "Doimiy o‘qish"]

BOT_COMMANDS = [
    {"command": "start", "description": "🏠 Asosiy menyu va botni boshlash"},
    {"command": "kurslar", "description": "📚 Kurslar va o‘quv dasturlari haqida"},
    {"command": "narxlar", "description": "💳 Kurslarning oylik narxlari"},
    {"command": "kalkulyator", "description": "🧮 O‘qish muddati bo‘yicha to‘lov hisoblash"},
    {"command": "yozilish", "description": "🚀 Sinov darsi yoki kursga yozilish"},
    {"command": "savol", "description": "✉️ Markazga savol yoki izoh qoldirish"},
    {"command": "manzil", "description": "📍 Markaz manzili va xarita"},
    {"command": "aloqa", "description": "📞 Telefon raqamlar va tarmoqlar"},
    {"command": "haqida", "description": "ℹ️ Mehnatkash o‘quv markazi haqida"},
    {"command": "help", "description": "❓ Barcha buyruqlar va yordam"},
]

BOT_DESCRIPTION = (
    "👋 Assalomu alaykum! MEHNATKAŞ o‘quv markazining rasmiy botiga xush kelibsiz!\n\n"
    "🎯 Bot orqali siz:\n"
    "• 📚 Kurslar va o‘quv dasturlari bilan tanishasiz\n"
    "• 💳 Oylik to‘lovlarni kalkulyatorda hisoblaysiz\n"
    "• 🚀 Sinov darsi yoki doimiy o‘qishga onlayn yozilasiz\n"
    "• 📍 Manzil, xarita va aloqa raqamlarini olasiz\n"
    "• ✉️ Ustoz va administratorlarga savol yo‘llaysiz\n\n"
    "📍 Andijon, Eski shahar, Devonaboy masjidi ro‘parasi\n"
    "👇 Boshlash uchun «Start / Boshlash» tugmasini bosing!"
)

BOT_SHORT_DESCRIPTION = (
    "🎓 MEHNATKAŞ o‘quv markazi: IT, Robototexnika, Ingliz tili, Matematika. "
    "Kursga yozilish va aloqa: +998 90 145 22 55"
)

# Asosiy pastki tugmalar menyusi
MAIN_KEYBOARD = {
    "keyboard": [
        [{"text": "📚 Kurslar"}, {"text": "🚀 Kursga yozilish"}],
        [{"text": "💳 Narxlar"}, {"text": "🧮 Kalkulyator"}],
        [{"text": "📍 Manzil"}, {"text": "📞 Aloqa"}],
        [{"text": "✉️ Savol yozish"}, {"text": "ℹ️ Markaz haqida"}],
    ],
    "resize_keyboard": True,
    "is_persistent": True,
}

CANCEL_KEYBOARD = {
    "keyboard": [[{"text": "❌ Bekor qilish"}]],
    "resize_keyboard": True,
}

# Doimiy holat va sessiyalar
state_lock = threading.Lock()
sessions: dict[int, dict[str, Any]] = {}


def load_state() -> dict[str, Any]:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    if STATE_FILE.exists():
        try:
            data = json.loads(STATE_FILE.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                data.setdefault("admins", [])
                data.setdefault("applications", [])
                data.setdefault("questions", [])
                data.setdefault("pending_notifications", [])
                data.setdefault("users", {})
                return data
        except Exception as exc:
            log.warning("Holat faylini o'qishda xatolik: %s", exc)
    return {
        "admins": [],
        "applications": [],
        "questions": [],
        "pending_notifications": [],
        "users": {},
    }


STATE = load_state()


def save_state() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    tmp = STATE_FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(STATE, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(STATE_FILE)


def get_all_admin_ids() -> list[int]:
    with state_lock:
        saved = {int(x) for x in STATE.get("admins", []) if str(x).lstrip("-").isdigit()}
    return sorted(ENV_ADMIN_IDS | saved)


def now_uz_str() -> str:
    return datetime.now(UZ_TZ).strftime("%d.%m.%Y %H:%M")


def fmt_som(amount: int) -> str:
    return f"{amount:,}".replace(",", " ") + " so‘m"


def esc(val: Any) -> str:
    return html.escape(str(val or "").strip())


def clean_phone(raw: str) -> str | None:
    """Telefon raqamni +998 XX XXX XX XX ko'rinishiga keltiradi va tekshiradi."""
    digits = re.sub(r"\D", "", raw or "")
    if len(digits) == 9 and digits[0] != "0":
        digits = "998" + digits
    if len(digits) == 12 and digits.startswith("998") and digits[3] != "0":
        rest = digits[3:]
        if len(set(rest)) == 1:
            return None
        return f"+998 {rest[:2]} {rest[2:5]} {rest[5:7]} {rest[7:9]}"
    return None


def decode_web_reg_payload(payload: str) -> dict[str, str] | None:
    """Saytdan ?start=r_<base64url> orqali kelgan ixcham arizani ochadi."""
    try:
        b64 = payload[2:] if payload.startswith("r_") else payload
        pad = "=" * ((4 - len(b64) % 4) % 4)
        buf = base64.urlsafe_b64decode(b64 + pad)
        if len(buf) < 6:
            return None
        course_idx = (buf[0] >> 1) & 0x0F
        type_idx = buf[0] & 0x01
        if course_idx >= len(COURSES):
            course_idx = 0
        phone9 = int.from_bytes(buf[1:5], "big")
        phone = clean_phone(f"{phone9:09d}") or f"+998 {phone9:09d}"
        name_len = buf[5]
        name = buf[6 : 6 + name_len].decode("utf-8", errors="ignore").strip()
        note = buf[6 + name_len :].decode("utf-8", errors="ignore").strip()
        if len(name) < 2:
            name = "Sayt foydalanuvchisi"
        return {
            "ism": name,
            "telefon": phone,
            "kurs": COURSES[course_idx]["name"],
            "turi": REG_TYPES[type_idx],
            "izoh": note,
        }
    except Exception as exc:
        log.warning("Deep-link payload o'qishda xatolik: %s", exc)
        return None


def tg_call(method: str, payload: dict[str, Any] | None = None, timeout: int = 35) -> dict[str, Any]:
    """Telegram Bot API ga HTTP POST so'rov yuborish."""
    if not BOT_TOKEN:
        raise RuntimeError("BOT_TOKEN topilmadi (.env faylini tekshiring)")
    url = f"https://api.telegram.org/bot{BOT_TOKEN}/{method}"
    data = json.dumps(payload or {}).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={"Content-Type": "application/json; charset=utf-8"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            body = json.loads(resp.read().decode("utf-8"))
            return body
    except urllib.error.HTTPError as err:
        err_text = err.read().decode("utf-8", errors="ignore")
        log.error("Telegram API xatosi (%s): %s %s", method, err.code, err_text)
        raise RuntimeError(f"Telegram API error {err.code}: {err_text}") from err


def send_msg(
    chat_id: int | str,
    text: str,
    reply_markup: dict[str, Any] | None = None,
    disable_preview: bool = True,
) -> dict[str, Any] | None:
    body: dict[str, Any] = {
        "chat_id": chat_id,
        "text": text,
        "parse_mode": "HTML",
        "disable_web_page_preview": disable_preview,
    }
    if reply_markup is not None:
        body["reply_markup"] = reply_markup
    try:
        return tg_call("sendMessage", body)
    except Exception as exc:
        log.warning("Xabar yuborib bo'lmadi (chat=%s): %s", chat_id, exc)
        return None


def edit_msg(
    chat_id: int | str,
    message_id: int,
    text: str,
    reply_markup: dict[str, Any] | None = None,
) -> None:
    body: dict[str, Any] = {
        "chat_id": chat_id,
        "text": text,
        "message_id": message_id,
        "parse_mode": "HTML",
        "disable_web_page_preview": True,
    }
    if reply_markup is not None:
        body["reply_markup"] = reply_markup
    try:
        tg_call("editMessageText", body)
    except Exception:
        pass


def notify_admins(html_message: str) -> int:
    """Xabarni barcha administratorlarga yuboradi. Admin hali ulanmagan bo'lsa, navbatga saqlaydi."""
    admins = get_all_admin_ids()
    sent = 0
    for admin_id in admins:
        res = send_msg(admin_id, html_message)
        if res and res.get("ok"):
            sent += 1
    if sent == 0:
        with state_lock:
            STATE["pending_notifications"].append(
                {"time": now_uz_str(), "text": html_message}
            )
            STATE["pending_notifications"] = STATE["pending_notifications"][-100:]
            save_state()
        log.info("Admin hali ulanmagan — bildirishnoma navbatga saqlandi.")
    return sent


def record_and_notify_application(
    ism: str,
    telefon: str,
    kurs: str,
    turi: str,
    izoh: str,
    source: str,
    tg_user: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Arizani bazaga saqlaydi va barcha adminlarga chiroyli xabar yuboradi."""
    created_at = now_uz_str()
    user_id = tg_user.get("id") if tg_user else None
    username = tg_user.get("username") if tg_user else None

    with state_lock:
        app_no = len(STATE["applications"]) + 1
        entry = {
            "id": app_no,
            "vaqt": created_at,
            "manba": source,
            "ism": ism,
            "telefon": telefon,
            "kurs": kurs,
            "turi": turi,
            "izoh": izoh or "",
            "tg_id": user_id,
            "tg_username": username,
        }
        STATE["applications"].append(entry)
        save_state()

    user_line = ""
    reply_hint = ""
    if user_id:
        uname_str = f" (@{esc(username)})" if username else ""
        user_line = f"\n💬 <b>Telegram:</b> <a href=\"tg://user?id={user_id}\">{esc(ism)}</a>{uname_str} [<code>#UID{user_id}</code>]"
        reply_hint = "\n\n<i>↩️ Javob yozish uchun ushbu xabarga Reply qiling.</i>"

    admin_text = (
        f"🔔 <b>YANGI ARIZA #{app_no}</b> ({esc(source)})\n"
        f"━━━━━━━━━━━━━━━━━━\n"
        f"👤 <b>Ism:</b> {esc(ism)}\n"
        f"📞 <b>Telefon:</b> {esc(telefon)}\n"
        f"📚 <b>Kurs:</b> {esc(kurs)}\n"
        f"🎯 <b>Yozilish turi:</b> {esc(turi)}\n"
        f"📝 <b>Izoh:</b> {esc(izoh) if izoh else '—'}"
        f"{user_line}\n"
        f"🕒 <b>Vaqt:</b> {created_at}"
        f"{reply_hint}"
    )
    notify_admins(admin_text)
    return entry


def setup_bot_profile() -> None:
    """Telegram serverida bot buyruqlari, tavsiflari va menyu tugmasini o'rnatadi."""
    log.info("Telegram bot komandalari va tavsiflari sozlanmoqda...")
    tg_call("setMyCommands", {"commands": BOT_COMMANDS})
    for lang in ("uz", "ru", "en"):
        try:
            tg_call("setMyCommands", {"commands": BOT_COMMANDS, "language_code": lang})
        except Exception:
            pass
    tg_call("setMyDescription", {"description": BOT_DESCRIPTION})
    tg_call("setMyShortDescription", {"short_description": BOT_SHORT_DESCRIPTION})
    tg_call("setChatMenuButton", {"menu_button": {"type": "commands"}})
    log.info("Telegram bot profili muvaffaqiyatli yangilandi!")


# ─────────────────────── MATN VA TUGMA SHABLONLARI ───────────────────────


def courses_inline_kb(prefix: str = "course") -> dict[str, Any]:
    return {
        "inline_keyboard": [
            [
                {"text": f"{COURSES[0]['emoji']} {COURSES[0]['name']}", "callback_data": f"{prefix}:0"},
                {"text": f"{COURSES[1]['emoji']} {COURSES[1]['name']}", "callback_data": f"{prefix}:1"},
            ],
            [
                {"text": f"{COURSES[2]['emoji']} {COURSES[2]['name']}", "callback_data": f"{prefix}:2"},
            ],
            [
                {"text": f"{COURSES[3]['emoji']} {COURSES[3]['name']}", "callback_data": f"{prefix}:3"},
                {"text": f"{COURSES[4]['emoji']} {COURSES[4]['name']}", "callback_data": f"{prefix}:4"},
            ],
            [
                {"text": "🚀 Sinov darsiga yozilish", "callback_data": "reg_start"},
            ],
        ]
    }


def build_courses_overview_text() -> str:
    lines = [
        f"📚 <b>{CENTER_NAME} — O‘quv kurslari</b>\n",
        "Markazimizda har bir dars nazariya va amaliyot uyg‘unligida olib boriladi:\n",
    ]
    for c in COURSES:
        lines.append(
            f"{c['emoji']} <b>{esc(c['name'])}</b> — <code>{fmt_som(c['price'])} / oy</code>\n"
            f"   <i>{esc(c['desc'])}</i>\n"
        )
    lines.append("👇 Batafsil ma’lumot olish yoki yozilish uchun kursni tanlang:")
    return "\n".join(lines)


def build_course_detail(idx: int) -> tuple[str, dict[str, Any]]:
    c = COURSES[idx]
    bullets = "\n".join(f"  ✅ {esc(b)}" for b in c["bullets"])
    text = (
        f"{c['emoji']} <b>{esc(c['name'])} kursi</b>\n"
        f"━━━━━━━━━━━━━━━━━━\n"
        f"{esc(c['desc'])}\n\n"
        f"📌 <b>Kursda nimalar o‘rgatiladi:</b>\n{bullets}\n\n"
        f"💳 <b>Oylik to‘lov:</b> <code>{fmt_som(c['price'])}</code>\n"
        f"🎯 <b>Sinov darsi:</b> Mavjud (oldindan yozilish orqali)\n"
        f"📍 <b>Manzil:</b> {esc(ADDRESS)}"
    )
    kb = {
        "inline_keyboard": [
            [{"text": f"🚀 «{c['name']}» kursiga yozilish", "callback_data": f"reg_c:{idx}"}],
            [{"text": "🧮 Oylar bo‘yicha to‘lovni hisoblash", "callback_data": f"calc_c:{idx}:3"}],
            [{"text": "⬅️ Barcha kurslarga qaytish", "callback_data": "courses_all"}],
        ]
    }
    return text, kb


def build_prices_view() -> tuple[str, dict[str, Any]]:
    rows = "\n".join(
        f"{c['emoji']} <b>{esc(c['name'])}:</b> <code>{fmt_som(c['price'])} / oy</code>"
        for c in COURSES
    )
    text = (
        f"💳 <b>{CENTER_NAME} — Oylik kurs narxlari</b>\n"
        f"━━━━━━━━━━━━━━━━━━\n"
        f"{rows}\n\n"
        f"✨ Dars sifatini ko‘rish uchun <b>sinov darsiga</b> yozilishingiz mumkin!\n"
        f"🧮 Bir necha oylik jami to‘lovni hisoblash uchun kalkulyatordan foydalaning."
    )
    kb = {
        "inline_keyboard": [
            [{"text": "🧮 To‘lov kalkulyatori", "callback_data": "calc_c:0:3"}],
            [{"text": "🚀 Kursga yozilish", "callback_data": "reg_start"}],
            [{"text": "🌐 Saytda ko‘rish", "url": SITE_URL}],
        ]
    }
    return text, kb


def build_calculator_view(course_idx: int = 0, months: int = 3) -> tuple[str, dict[str, Any]]:
    course_idx = max(0, min(course_idx, len(COURSES) - 1))
    months = max(1, min(months, 12))
    c = COURSES[course_idx]
    total = c["price"] * months
    text = (
        f"🧮 <b>To‘lov kalkulyatori</b>\n"
        f"━━━━━━━━━━━━━━━━━━\n"
        f"📚 <b>Tanlangan kurs:</b> {c['emoji']} {esc(c['name'])}\n"
        f"🗓 <b>O‘qish muddati:</b> <b>{months} oy</b>\n"
        f"💵 <b>Oylik to‘lov:</b> <code>{fmt_som(c['price'])}</code>\n"
        f"━━━━━━━━━━━━━━━━━━\n"
        f"💰 <b>Taxminiy jami ({months} oy):</b> <code>{fmt_som(total)}</code>\n\n"
        f"<i>👇 Quyidan boshqa kurs yoki o‘qish muddatini tanlang:</i>"
    )
    course_buttons = [
        [
            {
                "text": ("✅ " if i == course_idx else "") + c_item["name"],
                "callback_data": f"calc_c:{i}:{months}",
            }
            for i, c_item in enumerate(COURSES[:2])
        ],
        [
            {
                "text": ("✅ " if 2 == course_idx else "") + COURSES[2]["name"],
                "callback_data": f"calc_c:2:{months}",
            }
        ],
        [
            {
                "text": ("✅ " if i == course_idx else "") + c_item["name"],
                "callback_data": f"calc_c:{i}:{months}",
            }
            for i, c_item in enumerate(COURSES[3:], start=3)
        ],
    ]
    month_choices = [1, 2, 3, 6, 9, 12]
    month_row = [
        {
            "text": (f"✅ {m} oy" if m == months else f"{m} oy"),
            "callback_data": f"calc_c:{course_idx}:{m}",
        }
        for m in month_choices
    ]
    kb = {
        "inline_keyboard": [
            *course_buttons,
            month_row[:3],
            month_row[3:],
            [{"text": f"🚀 «{c['name']}» kursiga yozilish", "callback_data": f"reg_c:{course_idx}"}],
        ]
    }
    return text, kb


def build_contact_view() -> tuple[str, dict[str, Any]]:
    text = (
        f"📞 <b>{CENTER_NAME} — Aloqa ma’lumotlari</b>\n"
        f"━━━━━━━━━━━━━━━━━━\n"
        f"☎️ <b>Telefon 1:</b> {PHONE_1}\n"
        f"☎️ <b>Telefon 2:</b> {PHONE_2}\n"
        f"📍 <b>Manzil:</b> {esc(ADDRESS)}\n"
        f"🌐 <b>Veb-sayt:</b> {esc(SITE_URL)}\n"
        f"📢 <b>Telegram kanal:</b> @mehnatkash_group\n\n"
        f"Savolingiz bo‘lsa, shu yerning o‘zida <b>«✉️ Savol yozish»</b> tugmasini bosib yozib qoldirishingiz mumkin!"
    )
    kb = {
        "inline_keyboard": [
            [{"text": "🌐 Rasmiy saytni ochish", "url": SITE_URL}],
            [
                {"text": "📢 Telegram kanal", "url": TG_CHANNEL},
                {"text": "🗺 Xaritada ochish", "url": MAP_URL},
            ],
            [
                {"text": "📸 Instagram", "url": INSTAGRAM_URL},
                {"text": "▶️ YouTube", "url": YOUTUBE_URL},
            ],
            [{"text": "✉️ Bot orqali savol yozish", "callback_data": "ask_question"}],
        ]
    }
    return text, kb


def build_about_view() -> tuple[str, dict[str, Any]]:
    text = (
        f"ℹ️ <b>{CENTER_NAME} haqida</b>\n"
        f"━━━━━━━━━━━━━━━━━━\n"
        f"🔧 <b>MEHNATKAŞ | Smart Technologies</b> — 2020-yildan buyon yoshlar va o‘quvchilarga "
        f"zamonaviy kasb hamda fanlarni amaliy usulda o‘rgatib kelayotgan o‘quv markazi.\n\n"
        f"🎯 <b>Shiorimiz:</b> <i>Bilim → Ko‘nikma → Natija</i>\n\n"
        f"🌟 <b>Nima uchun Mehnatkash?</b>\n"
        f"• Har bir darsda nazariya amaliyot bilan mustahkamlanadi\n"
        f"• Tajribali va talabchan ustozlar jamoasi\n"
        f"• Kompyuter va robototexnika xonalarida real qurilmalar bilan ishlash\n"
        f"• «Mehnatkash» mualliflik o‘quv qo‘llanmasi\n"
        f"• Boshlashdan oldin <b>sinov darsida</b> qatnashish imkoniyati\n\n"
        f"📍 <b>Manzil:</b> {esc(ADDRESS)}\n"
        f"📞 <b>Aloqa:</b> {PHONE_1} | {PHONE_2}"
    )
    kb = {
        "inline_keyboard": [
            [
                {"text": "📚 Kurslarni ko‘rish", "callback_data": "courses_all"},
                {"text": "🚀 Sinov darsiga yozilish", "callback_data": "reg_start"},
            ],
            [{"text": "🌐 Veb-saytimiz", "url": SITE_URL}],
        ]
    }
    return text, kb


def build_help_text(is_admin: bool = False) -> str:
    text = (
        f"❓ <b>Botdan foydalanish bo‘yicha yordam</b>\n"
        f"━━━━━━━━━━━━━━━━━━\n"
        f"/start — Asosiy menyuni ochish\n"
        f"/kurslar — Barcha kurslar va batafsil tavsiflar\n"
        f"/narxlar — Oylik to‘lov narxlari\n"
        f"/kalkulyator — Oylar bo‘yicha to‘lov kalkulyatori\n"
        f"/yozilish — Kursga yoki sinov darsiga yozilish\n"
        f"/savol — Markaz ma’muriyatiga savol yo‘llash\n"
        f"/manzil — Markaz manzili va Google Xarita\n"
        f"/aloqa — Telefon raqamlar va ijtimoiy tarmoqlar\n"
        f"/haqida — O‘quv markazi haqida ma’lumot\n"
        f"/id — Telegram Chat ID raqamingizni ko‘rish\n"
        f"/bekor — Joriy amal yoki formani bekor qilish"
    )
    if is_admin:
        text += (
            "\n\n👑 <b>Administrator buyruqlari:</b>\n"
            "/stat — Arizalar va savollar statistikasi\n"
            "/arizalar — Oxirgi 10 ta ariza ro‘yxati\n"
            "/admin_off — Shu chatda admin bildirishnomalarini o‘chirish\n"
            "<i>💡 Foydalanuvchi arizasi yoki savoliga javob berish uchun o‘sha xabarga Reply qilib matn yozing.</i>"
        )
    return text


# ─────────────────────── RO'YXATDAN O'TISH BOSQICHLARI ───────────────────────


def start_registration_flow(chat_id: int, course_idx: int | None = None) -> None:
    if course_idx is not None and 0 <= course_idx < len(COURSES):
        sessions[chat_id] = {"mode": "reg_type", "kurs": COURSES[course_idx]["name"]}
        kb = {
            "inline_keyboard": [
                [{"text": "🎯 Sinov darsi", "callback_data": f"reg_t:{course_idx}:0"}],
                [{"text": "📘 Doimiy o‘qish", "callback_data": f"reg_t:{course_idx}:1"}],
                [{"text": "⬅️ Kursni o‘zgartirish", "callback_data": "reg_start"}],
            ]
        }
        send_msg(
            chat_id,
            f"🚀 <b>Kursga yozilish</b>\n\n"
            f"📚 Tanlangan kurs: <b>{esc(COURSES[course_idx]['name'])}</b>\n"
            f"👇 Yozilish turini tanlang:",
            reply_markup=kb,
        )
        return

    sessions[chat_id] = {"mode": "reg_course"}
    kb = {
        "inline_keyboard": [
            [
                {"text": f"{COURSES[0]['emoji']} {COURSES[0]['name']}", "callback_data": "reg_c:0"},
                {"text": f"{COURSES[1]['emoji']} {COURSES[1]['name']}", "callback_data": "reg_c:1"},
            ],
            [{"text": f"{COURSES[2]['emoji']} {COURSES[2]['name']}", "callback_data": "reg_c:2"}],
            [
                {"text": f"{COURSES[3]['emoji']} {COURSES[3]['name']}", "callback_data": "reg_c:3"},
                {"text": f"{COURSES[4]['emoji']} {COURSES[4]['name']}", "callback_data": "reg_c:4"},
            ],
        ]
    }
    send_msg(
        chat_id,
        "🚀 <b>Kursga yozilish (1/4-qadam)</b>\n\n👇 O‘zingizga mos o‘quv yo‘nalishini tanlang:",
        reply_markup=kb,
    )


def prompt_name_step(chat_id: int, tg_user: dict[str, Any]) -> None:
    suggested = " ".join(
        part for part in [tg_user.get("first_name", ""), tg_user.get("last_name", "")] if part
    ).strip()
    rows = []
    if len(suggested) >= 2 and re.search(r"[A-Za-zА-Яа-яЁёЎўҚқҒғҲҳ]", suggested):
        rows.append([{"text": suggested[:40]}])
    rows.append([{"text": "❌ Bekor qilish"}])
    send_msg(
        chat_id,
        "👤 <b>Ismingizni kiriting (2/4-qadam)</b>\n\n"
        "Ism va familiyangizni yozib yuboring (yoki pastdagi tayyor tugmani bosing):",
        reply_markup={"keyboard": rows, "resize_keyboard": True, "one_time_keyboard": True},
    )


def prompt_phone_step(chat_id: int) -> None:
    kb = {
        "keyboard": [
            [{"text": "📱 Telefon raqamni yuborish", "request_contact": True}],
            [{"text": "❌ Bekor qilish"}],
        ],
        "resize_keyboard": True,
        "one_time_keyboard": True,
    }
    send_msg(
        chat_id,
        "📞 <b>Telefon raqamingiz (3/4-qadam)</b>\n\n"
        "Pastdagi <b>«📱 Telefon raqamni yuborish»</b> tugmasini bosing yoki raqamingizni "
        "<code>+998 90 123 45 67</code> ko‘rinishida yozing:",
        reply_markup=kb,
    )


def prompt_note_step(chat_id: int) -> None:
    kb = {
        "keyboard": [
            [{"text": "⏭ Izohsiz yuborish"}],
            [{"text": "❌ Bekor qilish"}],
        ],
        "resize_keyboard": True,
        "one_time_keyboard": True,
    }
    send_msg(
        chat_id,
        "📝 <b>Qo‘shimcha izoh (4/4-qadam)</b>\n\n"
        "Qulay dars vaqti (masalan: tushdan keyin) yoki savolingiz bo‘lsa yozing, "
        "yoki <b>«⏭ Izohsiz yuborish»</b> tugmasini bosing:",
        reply_markup=kb,
    )


# ─────────────────────── UPDATE HANDLERS ───────────────────────


def handle_admin_claim(chat_id: int, tg_user: dict[str, Any], secret_attempt: str) -> None:
    if not ADMIN_SECRET or secret_attempt != ADMIN_SECRET:
        send_msg(
            chat_id,
            "❌ <b>Maxfiy kod noto‘g‘ri.</b>\n"
            f"Sizning Chat ID raqamingiz: <code>{chat_id}</code>",
            reply_markup=MAIN_KEYBOARD,
        )
        return

    with state_lock:
        if chat_id not in STATE["admins"]:
            STATE["admins"].append(chat_id)
        pending = list(STATE.get("pending_notifications", []))
        STATE["pending_notifications"] = []
        save_state()

    send_msg(
        chat_id,
        f"👑 <b>Tabriklaymiz, {esc(tg_user.get('first_name', 'Admin'))}!</b>\n\n"
        f"Ushbu chat (<code>{chat_id}</code>) administrator sifatida ulandi.\n"
        f"Endi saytdan va botdan kelgan barcha yangi arizalar hamda savollar shu yerga keladi!\n\n"
        f"📊 Statistika: /stat\n"
        f"📋 Oxirgi arizalar: /arizalar",
        reply_markup=MAIN_KEYBOARD,
    )
    for item in pending:
        send_msg(chat_id, f"📥 <i>Navbatda saqlangan xabar:</i>\n\n{item['text']}")


def handle_callback(cb: dict[str, Any]) -> None:
    cb_id = cb.get("id")
    data = cb.get("data", "")
    msg = cb.get("message") or {}
    chat_id = (msg.get("chat") or {}).get("id")
    msg_id = msg.get("message_id")
    tg_user = cb.get("from") or {}

    try:
        tg_call("answerCallbackQuery", {"callback_query_id": cb_id})
    except Exception:
        pass

    if not chat_id:
        return

    if data == "courses_all":
        if msg_id:
            edit_msg(chat_id, msg_id, build_courses_overview_text(), courses_inline_kb("course"))
        else:
            send_msg(chat_id, build_courses_overview_text(), courses_inline_kb("course"))
    elif data.startswith("course:"):
        idx = int(data.split(":")[1])
        text, kb = build_course_detail(idx)
        if msg_id:
            edit_msg(chat_id, msg_id, text, kb)
        else:
            send_msg(chat_id, text, kb)
    elif data.startswith("calc_c:"):
        parts = data.split(":")
        c_idx, months = int(parts[1]), int(parts[2])
        text, kb = build_calculator_view(c_idx, months)
        if msg_id:
            edit_msg(chat_id, msg_id, text, kb)
        else:
            send_msg(chat_id, text, kb)
    elif data == "reg_start":
        start_registration_flow(chat_id)
    elif data.startswith("reg_c:"):
        idx = int(data.split(":")[1])
        start_registration_flow(chat_id, idx)
    elif data.startswith("reg_t:"):
        parts = data.split(":")
        c_idx, t_idx = int(parts[1]), int(parts[2])
        kurs = COURSES[c_idx]["name"]
        turi = REG_TYPES[t_idx]
        sessions[chat_id] = {"mode": "reg_name", "kurs": kurs, "turi": turi}
        if msg_id:
            edit_msg(
                chat_id,
                msg_id,
                f"✅ Kurs: <b>{esc(kurs)}</b>\n🎯 Turi: <b>{esc(turi)}</b>",
            )
        prompt_name_step(chat_id, tg_user)
    elif data == "ask_question":
        sessions[chat_id] = {"mode": "savol"}
        send_msg(
            chat_id,
            "✍️ <b>Savol yoki murojaatingizni yozing:</b>\n\n"
            "Xabaringiz to‘g‘ridan-to‘g‘ri markaz administratorlariga yetkaziladi va sizga shu bot orqali javob qaytadi.",
            reply_markup=CANCEL_KEYBOARD,
        )


def handle_message(message: dict[str, Any]) -> None:
    chat = message.get("chat") or {}
    chat_id = chat.get("id")
    if not chat_id:
        return
    tg_user = message.get("from") or {}
    is_admin = chat_id in get_all_admin_ids()

    # Foydalanuvchini qayd etib qo'yish
    with state_lock:
        STATE["users"][str(chat_id)] = {
            "name": f"{tg_user.get('first_name', '')} {tg_user.get('last_name', '')}".strip(),
            "username": tg_user.get("username", ""),
            "updated": now_uz_str(),
        }

    text = (message.get("text") or "").strip()
    contact = message.get("contact")

    # 1. Administrator foydalanuvchi xabariga Reply qilgan bo'lsa -> javobni foydalanuvchiga yuborish
    reply_to = message.get("reply_to_message")
    if is_admin and reply_to and text and not text.startswith("/"):
        orig_text = reply_to.get("text") or reply_to.get("caption") or ""
        m = re.search(r"#UID(-?\d+)", orig_text)
        if m:
            target_id = int(m.group(1))
            res = send_msg(
                target_id,
                f"💬 <b>{CENTER_NAME} administratoridan javob:</b>\n"
                f"━━━━━━━━━━━━━━━━━━\n"
                f"{esc(text)}\n\n"
                f"<i>Qo‘shimcha savolingiz bo‘lsa, «✉️ Savol yozish» tugmasini bosing.</i>",
                reply_markup=MAIN_KEYBOARD,
            )
            if res and res.get("ok"):
                send_msg(chat_id, "✅ Javobingiz foydalanuvchiga muvaffaqiyatli yuborildi!")
            else:
                send_msg(chat_id, "⚠️ Foydalanuvchiga xabar yetkazib bo‘lmadi (botni bloklagan bo‘lishi mumkin).")
            return

    # 2. Bekor qilish tugmasi yoki buyrug'i
    if text in ("❌ Bekor qilish", "/bekor", "/cancel") or text.lower().startswith("/bekor@"):
        sessions.pop(chat_id, None)
        send_msg(chat_id, "✅ Amal bekor qilindi. Asosiy menyudasiz:", reply_markup=MAIN_KEYBOARD)
        return

    # 3. Slash komandalarni tekshirish
    if text.startswith("/"):
        parts = text.split(maxsplit=1)
        cmd = parts[0].lower().split("@")[0]
        arg = parts[1].strip() if len(parts) > 1 else ""
        sessions.pop(chat_id, None)

        if cmd == "/start":
            if arg == "savol":
                sessions[chat_id] = {"mode": "savol"}
                send_msg(
                    chat_id,
                    f"👋 Assalomu alaykum, <b>{esc(tg_user.get('first_name', 'do‘stim'))}</b>!\n\n"
                    f"✍️ <b>{CENTER_NAME}</b> ga savolingiz yoki murojaatingizni shu yerga yozib yuboring. "
                    f"Administratorlarimiz tez orada sizga javob berishadi!",
                    reply_markup=CANCEL_KEYBOARD,
                )
                return

            if arg.startswith("admin_"):
                handle_admin_claim(chat_id, tg_user, arg[6:])
                return

            if arg.startswith("r_"):
                reg_data = decode_web_reg_payload(arg)
                if reg_data:
                    entry = record_and_notify_application(
                        ism=reg_data["ism"],
                        telefon=reg_data["telefon"],
                        kurs=reg_data["kurs"],
                        turi=reg_data["turi"],
                        izoh=reg_data["izoh"],
                        source="Veb-sayt (Telegram tasdiq)",
                        tg_user=tg_user,
                    )
                    send_msg(
                        chat_id,
                        f"✅ <b>Arizangiz qabul qilindi! (#{entry['id']})</b>\n"
                        f"━━━━━━━━━━━━━━━━━━\n"
                        f"👤 <b>Ism:</b> {esc(reg_data['ism'])}\n"
                        f"📞 <b>Telefon:</b> {esc(reg_data['telefon'])}\n"
                        f"📚 <b>Kurs:</b> {esc(reg_data['kurs'])}\n"
                        f"🎯 <b>Turi:</b> {esc(reg_data['turi'])}\n"
                        f"📝 <b>Izoh:</b> {esc(reg_data['izoh']) if reg_data['izoh'] else '—'}\n\n"
                        f"🎉 Tez orada administratorlarimiz siz bilan bog‘lanishadi!\n"
                        f"📞 Shoshilinch aloqa: {PHONE_1}",
                        reply_markup=MAIN_KEYBOARD,
                    )
                    return

            if arg.startswith("kurs_") and arg[5:].isdigit():
                c_idx = int(arg[5:])
                if 0 <= c_idx < len(COURSES):
                    start_registration_flow(chat_id, c_idx)
                    return

            welcome = (
                f"👋 Assalomu alaykum, <b>{esc(tg_user.get('first_name', 'hurmatli foydalanuvchi'))}</b>!\n"
                f"🎓 <b>{CENTER_NAME}</b> rasmiy botiga xush kelibsiz!\n\n"
                f"Bizda <b>IT, Robototexnika, Ingliz tili va Matematika</b> yo‘nalishlarida "
                f"tajribali ustozlar bilan amaliy darslar olib boriladi.\n\n"
                f"👇 Quyidagi menyudan kerakli bo‘limni tanlang:"
            )
            send_msg(chat_id, welcome, reply_markup=MAIN_KEYBOARD)
            return

        if cmd == "/help":
            send_msg(chat_id, build_help_text(is_admin), reply_markup=MAIN_KEYBOARD)
            return

        if cmd == "/kurslar":
            send_msg(chat_id, build_courses_overview_text(), reply_markup=courses_inline_kb("course"))
            return

        if cmd == "/narxlar":
            view_text, kb = build_prices_view()
            send_msg(chat_id, view_text, reply_markup=kb)
            return

        if cmd == "/kalkulyator":
            view_text, kb = build_calculator_view(0, 3)
            send_msg(chat_id, view_text, reply_markup=kb)
            return

        if cmd == "/yozilish":
            start_registration_flow(chat_id)
            return

        if cmd == "/savol":
            sessions[chat_id] = {"mode": "savol"}
            send_msg(
                chat_id,
                "✍️ <b>Savol yoki izohingizni yozib yuboring:</b>\n\n"
                "Administratorlarimiz xabaringizni ko‘rib chiqib, shu bot orqali javob qaytarishadi.",
                reply_markup=CANCEL_KEYBOARD,
            )
            return

        if cmd == "/manzil":
            send_msg(
                chat_id,
                f"📍 <b>{CENTER_NAME} manzili:</b>\n\n"
                f"🏛 <b>{esc(ADDRESS)}</b>\n"
                f"📞 Mo‘ljal bo‘yicha aloqa: {PHONE_1}",
                reply_markup={"inline_keyboard": [[{"text": "🗺 Google Xaritada ochish", "url": MAP_URL}]]},
            )
            try:
                tg_call(
                    "sendLocation",
                    {"chat_id": chat_id, "latitude": LATITUDE, "longitude": LONGITUDE},
                )
            except Exception:
                pass
            return

        if cmd == "/aloqa":
            view_text, kb = build_contact_view()
            send_msg(chat_id, view_text, reply_markup=kb)
            return

        if cmd == "/haqida":
            view_text, kb = build_about_view()
            send_msg(chat_id, view_text, reply_markup=kb)
            return

        if cmd == "/id":
            send_msg(
                chat_id,
                f"🆔 <b>Chat ID:</b> <code>{chat_id}</code>\n"
                f"👤 <b>User ID:</b> <code>{tg_user.get('id', chat_id)}</code>"
                + ("\n👑 <b>Status:</b> Administrator" if is_admin else ""),
                reply_markup=MAIN_KEYBOARD,
            )
            return

        if cmd == "/admin":
            if not arg:
                if is_admin:
                    send_msg(
                        chat_id,
                        f"👑 Siz allaqachon administrator sifatida ulangansiz (Chat ID: <code>{chat_id}</code>).\n"
                        f"📊 Statistika: /stat | 📋 Arizalar: /arizalar",
                        reply_markup=MAIN_KEYBOARD,
                    )
                else:
                    send_msg(
                        chat_id,
                        "🔐 Administrator bo‘lib ulanish uchun:\n<code>/admin MAXFIY_KOD</code> buyrug‘ini yuboring.",
                        reply_markup=MAIN_KEYBOARD,
                    )
                return
            handle_admin_claim(chat_id, tg_user, arg)
            return

        if cmd == "/admin_off" and is_admin:
            with state_lock:
                STATE["admins"] = [x for x in STATE["admins"] if x != chat_id]
                save_state()
            send_msg(chat_id, "🔕 Ushbu chat uchun admin bildirishnomalari o‘chirildi.", reply_markup=MAIN_KEYBOARD)
            return

        if cmd == "/stat" and is_admin:
            with state_lock:
                apps = list(STATE["applications"])
                qs = list(STATE["questions"])
                users_cnt = len(STATE.get("users", {}))
            by_course: dict[str, int] = {}
            web_cnt = 0
            for a in apps:
                by_course[a["kurs"]] = by_course.get(a["kurs"], 0) + 1
                if "sayt" in a.get("manba", "").lower():
                    web_cnt += 1
            course_lines = "\n".join(f"  • {esc(k)}: <b>{v} ta</b>" for k, v in by_course.items()) or "  • Hozircha yo‘q"
            send_msg(
                chat_id,
                f"📊 <b>Bot va Sayt statistikasi</b>\n"
                f"━━━━━━━━━━━━━━━━━━\n"
                f"👥 <b>Bot foydalanuvchilari:</b> {users_cnt} ta\n"
                f"📝 <b>Jami arizalar:</b> {len(apps)} ta (Saytdan: {web_cnt}, Botdan: {len(apps) - web_cnt})\n"
                f"✉️ <b>Jami savollar:</b> {len(qs)} ta\n"
                f"👑 <b>Ulangan admin chatlar:</b> {len(get_all_admin_ids())} ta\n\n"
                f"📚 <b>Kurslar kesimida:</b>\n{course_lines}",
                reply_markup=MAIN_KEYBOARD,
            )
            return

        if cmd == "/arizalar" and is_admin:
            with state_lock:
                recent = list(STATE["applications"][-10:])
            if not recent:
                send_msg(chat_id, "📋 Hozircha arizalar kelib tushmagan.", reply_markup=MAIN_KEYBOARD)
                return
            blocks = ["📋 <b>Oxirgi kelib tushgan arizalar:</b>\n"]
            for a in reversed(recent):
                blocks.append(
                    f"<b>#{a['id']}</b> | {esc(a['vaqt'])} ({esc(a['manba'])})\n"
                    f"👤 {esc(a['ism'])} — <code>{esc(a['telefon'])}</code>\n"
                    f"📚 {esc(a['kurs'])} ({esc(a['turi'])})"
                    + (f"\n📝 <i>{esc(a['izoh'])}</i>" if a.get("izoh") else "")
                    + "\n"
                )
            send_msg(chat_id, "\n".join(blocks), reply_markup=MAIN_KEYBOARD)
            return

    # 4. Faol sessiya bosqichlarini tekshirish (yozilish yoki savol yozish)
    sess = sessions.get(chat_id)
    if sess:
        mode = sess.get("mode")

        if mode == "savol":
            if len(text) < 2:
                send_msg(chat_id, "✍️ Iltimos, savolingizni matn ko‘rinishida yozib yuboring:")
                return
            sessions.pop(chat_id, None)
            created_at = now_uz_str()
            uid = tg_user.get("id", chat_id)
            uname = tg_user.get("username", "")
            full_name = f"{tg_user.get('first_name', '')} {tg_user.get('last_name', '')}".strip() or "Foydalanuvchi"
            with state_lock:
                q_no = len(STATE["questions"]) + 1
                STATE["questions"].append(
                    {"id": q_no, "vaqt": created_at, "uid": uid, "ism": full_name, "savol": text}
                )
                save_state()
            uname_str = f" (@{esc(uname)})" if uname else ""
            notify_admins(
                f"✉️ <b>YANGI SAVOL #{q_no}</b>\n"
                f"━━━━━━━━━━━━━━━━━━\n"
                f"👤 <b>Kimdan:</b> <a href=\"tg://user?id={uid}\">{esc(full_name)}</a>{uname_str} [<code>#UID{uid}</code>]\n"
                f"🕒 <b>Vaqt:</b> {created_at}\n\n"
                f"💬 <b>Xabar:</b>\n{esc(text)}\n\n"
                f"<i>↩️ Javob qaytarish uchun ushbu xabarga Reply qilib yozing.</i>"
            )
            send_msg(
                chat_id,
                "✅ <b>Savolingiz qabul qilindi va administratorlarga yuborildi!</b>\n"
                "Tez orada sizga shu bot orqali javob beramiz.",
                reply_markup=MAIN_KEYBOARD,
            )
            return

        if mode == "reg_name":
            clean_name = re.sub(r"\s+", " ", text).strip()
            if len(clean_name) < 2 or len(clean_name) > 60:
                send_msg(chat_id, "⚠️ Iltimos, ismingizni to‘liq kiriting (kamida 2 ta harf):")
                return
            sess["ism"] = clean_name
            sess["mode"] = "reg_phone"
            prompt_phone_step(chat_id)
            return

        if mode == "reg_phone":
            raw_phone = contact.get("phone_number", "") if contact else text
            formatted = clean_phone(raw_phone)
            if not formatted:
                send_msg(
                    chat_id,
                    "⚠️ Telefon raqam noto‘g‘ri kiritildi.\n"
                    "Pastdagi <b>«📱 Telefon raqamni yuborish»</b> tugmasini bosing yoki "
                    "<code>+998 90 123 45 67</code> shaklida yozing:",
                )
                return
            sess["telefon"] = formatted
            sess["mode"] = "reg_note"
            prompt_note_step(chat_id)
            return

        if mode == "reg_note":
            note = "" if text == "⏭ Izohsiz yuborish" else text[:400]
            sessions.pop(chat_id, None)
            entry = record_and_notify_application(
                ism=sess["ism"],
                telefon=sess["telefon"],
                kurs=sess["kurs"],
                turi=sess["turi"],
                izoh=note,
                source="Telegram bot",
                tg_user=tg_user,
            )
            send_msg(
                chat_id,
                f"✅ <b>Arizangiz muvaffaqiyatli qabul qilindi! (#{entry['id']})</b>\n"
                f"━━━━━━━━━━━━━━━━━━\n"
                f"👤 <b>Ism:</b> {esc(sess['ism'])}\n"
                f"📞 <b>Telefon:</b> {esc(sess['telefon'])}\n"
                f"📚 <b>Kurs:</b> {esc(sess['kurs'])}\n"
                f"🎯 <b>Turi:</b> {esc(sess['turi'])}\n"
                f"📝 <b>Izoh:</b> {esc(note) if note else '—'}\n\n"
                f"🎉 Tez orada markazimiz ma’muriyati siz bilan bog‘lanadi!\n"
                f"📞 Savollar uchun: {PHONE_1}",
                reply_markup=MAIN_KEYBOARD,
            )
            return

    # 5. Pastki menyu tugmalari va erkin matnli murojaatlar
    if text == "📚 Kurslar":
        send_msg(chat_id, build_courses_overview_text(), reply_markup=courses_inline_kb("course"))
    elif text == "💳 Narxlar":
        view_text, kb = build_prices_view()
        send_msg(chat_id, view_text, reply_markup=kb)
    elif text == "🧮 Kalkulyator":
        view_text, kb = build_calculator_view(0, 3)
        send_msg(chat_id, view_text, reply_markup=kb)
    elif text == "🚀 Kursga yozilish":
        start_registration_flow(chat_id)
    elif text == "📍 Manzil":
        send_msg(
            chat_id,
            f"📍 <b>{CENTER_NAME} manzili:</b>\n\n"
            f"🏛 <b>{esc(ADDRESS)}</b>\n"
            f"📞 Telefon: {PHONE_1} | {PHONE_2}",
            reply_markup={"inline_keyboard": [[{"text": "🗺 Google Xaritada ochish", "url": MAP_URL}]]},
        )
        try:
            tg_call("sendLocation", {"chat_id": chat_id, "latitude": LATITUDE, "longitude": LONGITUDE})
        except Exception:
            pass
    elif text == "📞 Aloqa":
        view_text, kb = build_contact_view()
        send_msg(chat_id, view_text, reply_markup=kb)
    elif text == "✉️ Savol yozish":
        sessions[chat_id] = {"mode": "savol"}
        send_msg(
            chat_id,
            "✍️ <b>Savol yoki murojaatingizni yozib yuboring:</b>\n\n"
            "Xabaringiz markaz administratorlariga yuboriladi.",
            reply_markup=CANCEL_KEYBOARD,
        )
    elif text == "ℹ️ Markaz haqida":
        view_text, kb = build_about_view()
        send_msg(chat_id, view_text, reply_markup=kb)
    else:
        # Foydalanuvchi oddiy matnda savol yoki kalit so'z yozsa aqlli javob berish
        low = text.lower()
        if any(w in low for w in ("salom", "assalom", "qalay")):
            send_msg(
                chat_id,
                f"👋 Va alaykum assalom! <b>{CENTER_NAME}</b> botiga xush kelibsiz.\n"
                "Pastdagi tugmalar orqali kurslar, narxlar bilan tanishing yoki kursga yoziling!",
                reply_markup=MAIN_KEYBOARD,
            )
        elif any(w in low for w in ("narx", "qancha", "to'lov", "tolov", "pul")):
            view_text, kb = build_prices_view()
            send_msg(chat_id, view_text, reply_markup=kb)
        elif any(w in low for w in ("manzil", "qayerda", "lokatsiya", "xarita", "joylashgan")):
            send_msg(
                chat_id,
                f"📍 <b>Manzilimiz:</b> {esc(ADDRESS)}",
                reply_markup={"inline_keyboard": [[{"text": "🗺 Google Xaritada ochish", "url": MAP_URL}]]},
            )
        elif any(w in low for w in ("nomer", "raqam", "telefon", "aloqa")):
            view_text, kb = build_contact_view()
            send_msg(chat_id, view_text, reply_markup=kb)
        else:
            for idx, c in enumerate(COURSES):
                if c["name"].lower() in low or (idx == 2 and "robot" in low) or (idx == 3 and "ingliz" in low) or (idx == 4 and "matem" in low) or (idx == 0 and "python" in low):
                    d_text, d_kb = build_course_detail(idx)
                    send_msg(chat_id, d_text, reply_markup=d_kb)
                    return

            send_msg(
                chat_id,
                "💡 Kerakli bo‘limni pastdagi menyudan tanlang yoki savolingizni administratorga yuborish uchun quyidagi tugmani bosing:",
                reply_markup={
                    "inline_keyboard": [
                        [{"text": "✉️ Administratorga savol yozish", "callback_data": "ask_question"}],
                        [{"text": "🚀 Kursga yozilish", "callback_data": "reg_start"}],
                    ]
                },
            )


# ─────────────────────── LOKAL HTTP API SERVER (/register) ───────────────────────


class ApiHandler(BaseHTTPRequestHandler):
    def log_message(self, fmt: str, *args: Any) -> None:
        log.info("HTTP %s - " + fmt, self.address_string(), *args)

    def _cors_headers(self) -> None:
        req_origin = self.headers.get("Origin", "")
        allow_origin = req_origin if req_origin in (SITE_ORIGIN, f"http://localhost:{PORT}", f"http://127.0.0.1:{PORT}") else "*"
        self.send_header("Access-Control-Allow-Origin", allow_origin)
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Max-Age", "86400")

    def _send_json(self, data: dict[str, Any], status: int = 200) -> None:
        raw = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self._cors_headers()
        self.end_headers()
        self.wfile.write(raw)

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self._cors_headers()
        self.end_headers()

    def do_GET(self) -> None:
        path = self.path.split("?", 1)[0]
        if path in ("/", "/index.html"):
            idx_path = BASE_DIR / "index.html"
            if idx_path.exists():
                raw = idx_path.read_bytes()
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.end_headers()
                self.wfile.write(raw)
                return
        if path == "/health":
            self._send_json(
                {
                    "ok": True,
                    "bot": f"@{BOT_USERNAME}",
                    "admins_connected": len(get_all_admin_ids()),
                    "applications_total": len(STATE.get("applications", [])),
                }
            )
            return
        self._send_json({"ok": True, "service": "Mehnatkash Bot & Register API"})

    def do_POST(self) -> None:
        path = self.path.split("?", 1)[0]
        if path != "/register":
            self._send_json({"ok": False, "error": "Topilmadi"}, 404)
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw_body = self.rfile.read(min(length, 32_768)).decode("utf-8")
            data = json.loads(raw_body)
        except Exception:
            self._send_json({"ok": False, "error": "Noto‘g‘ri so‘rov formati."}, 400)
            return

        # Honeypot spam himoyasi
        if data.get("hp"):
            self._send_json({"ok": True})
            return

        ism = re.sub(r"\s+", " ", str(data.get("ism", ""))).strip()
        telefon = clean_phone(str(data.get("telefon", "")))
        kurs = str(data.get("kurs", "")).strip()
        turi = str(data.get("turi", "")).strip()
        izoh = str(data.get("izoh", "")).strip()[:500]

        if len(ism) < 2 or len(ism) > 100 or not telefon or not kurs or not turi:
            self._send_json({"ok": False, "error": "Ma’lumotlarni to‘liq va to‘g‘ri kiriting."}, 400)
            return

        entry = record_and_notify_application(
            ism=ism,
            telefon=telefon,
            kurs=kurs,
            turi=turi,
            izoh=izoh,
            source="Veb-sayt",
        )
        self._send_json({"ok": True, "id": entry["id"]})


def run_polling_loop() -> None:
    offset = 0
    log.info("Telegram bot long-polling rejimida ishga tushdi (@%s)...", BOT_USERNAME)
    while True:
        try:
            resp = tg_call(
                "getUpdates",
                {
                    "offset": offset,
                    "timeout": 25,
                    "allowed_updates": ["message", "callback_query"],
                },
                timeout=35,
            )
            for upd in resp.get("result", []):
                offset = upd["update_id"] + 1
                try:
                    if "message" in upd:
                        handle_message(upd["message"])
                    elif "callback_query" in upd:
                        handle_callback(upd["callback_query"])
                except Exception as handler_err:
                    log.exception("Update qayta ishlashda xatolik: %s", handler_err)
        except urllib.error.URLError as net_err:
            log.warning("Tarmoq uzilishi, 3 soniyadan so'ng qayta ulaniladi: %s", net_err)
            time.sleep(3)
        except Exception as err:
            if "409" in str(err):
                log.error("409 Conflict: Boshqa bot nusxasi yoki Webhook ishlab turibdi. 10s kutilmoqda...")
                time.sleep(10)
            else:
                log.warning("Polling xatosi: %s", err)
                time.sleep(3)


def main() -> None:
    if not BOT_TOKEN or BOT_TOKEN == "SIZNING_BOT_TOKENINGIZ":
        log.error("XATO: .env faylida BOT_TOKEN ko'rsatilmagan!")
        sys.exit(1)

    me = tg_call("getMe").get("result", {})
    log.info("Bot ulandi: %s (@%s, id=%s)", me.get("first_name"), me.get("username"), me.get("id"))

    setup_bot_profile()

    if "--setup-only" in sys.argv:
        log.info("--setup-only yakunlandi.")
        return

    wh = tg_call("getWebhookInfo").get("result", {})
    wh_url = wh.get("url", "")
    if wh_url and "--force-polling" not in sys.argv:
        log.warning(
            "Diqqat: Botda faol Webhook o'rnatilgan (%s). Cloud Webhook ishlashiga xalaqit bermaslik uchun "
            "lokal polling ishga tushirilmadi (--force-polling bilan majburiy yoqish mumkin).",
            wh_url,
        )
        return

    if wh_url and "--force-polling" in sys.argv:
        tg_call("deleteWebhook", {"drop_pending_updates": False})

    server = ThreadingHTTPServer(("127.0.0.1", PORT), ApiHandler)
    http_thread = threading.Thread(target=server.serve_forever, daemon=True)
    http_thread.start()
    log.info("Lokal sayt va /register API serveri ishga tushdi: http://localhost:%d", PORT)

    try:
        run_polling_loop()
    except KeyboardInterrupt:
        log.info("Bot to'xtatildi.")
        server.shutdown()


if __name__ == "__main__":
    main()
