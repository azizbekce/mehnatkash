@echo off
chcp 65001 >nul
title MEHNATKASH Telegram Bot (@mehnatkash_regist_bot)
cd /d "%~dp0"
echo ======================================================
echo   MEHNATKASH O'QUV MARKAZI - TELEGRAM BOT VA API
echo   Bot: https://t.me/mehnatkash_regist_bot
echo   Lokal sayt: http://localhost:8787
echo ======================================================
python bot.py
pause
