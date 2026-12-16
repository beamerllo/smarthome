"""Настройки приложения. Все значения берутся из переменных окружения."""
import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

APP_ENV = os.getenv("APP_ENV", "development").strip().lower()

DATABASE_PATH = Path(
    os.getenv("DATABASE_PATH", str(BASE_DIR / "data" / "domorazum.db"))
)
if not DATABASE_PATH.is_absolute():
    DATABASE_PATH = BASE_DIR / DATABASE_PATH

SECRET_KEY = os.getenv("SECRET_KEY", "").strip()
if not SECRET_KEY:
    if APP_ENV == "production":
        raise RuntimeError(
            "SECRET_KEY не задан. Добавьте его в переменные окружения перед запуском."
        )
    SECRET_KEY = "dev-only-secret-change-me"

if APP_ENV == "production" and (
    len(SECRET_KEY) < 32 or SECRET_KEY.startswith("replace")
):
    raise RuntimeError(
        "Для production задайте случайный SECRET_KEY длиной не менее 32 символов."
    )

COOKIE_SECURE = os.getenv("COOKIE_SECURE", "0").strip().lower() in {
    "1",
    "true",
    "yes",
    "on",
}

# Email администраторов через запятую
ADMIN_EMAILS = {
    email.strip().lower()
    for email in os.getenv("ADMIN_EMAILS", "").split(",")
    if email.strip()
}

FRONTEND_DIR = BASE_DIR / "frontend"
