"""Хеширование паролей и получение текущего пользователя из сессии."""
import bcrypt
from fastapi import HTTPException, Request, status

from .config import ADMIN_EMAILS
from .db import get_connection


def hash_password(password: str) -> str:
    """Возвращает bcrypt-хеш пароля. Открытый пароль нигде не сохраняется."""
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt(rounds=12)).decode("ascii")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("ascii"))
    except ValueError:
        return False


# Хеш-пустышка: проверяется, когда email не найден, чтобы время ответа не отличалось.
DUMMY_HASH = hash_password("dummy-password-for-timing")


def get_optional_user(request: Request) -> dict | None:
    user_id = request.session.get("user_id")
    if not user_id:
        return None
    with get_connection() as conn:
        row = conn.execute(
            "SELECT id, name, email, created_at FROM users WHERE id = ?", (user_id,)
        ).fetchone()
    return dict(row) if row else None


def require_user(request: Request) -> dict:
    user = get_optional_user(request)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Требуется вход в аккаунт",
        )
    return user


def is_admin(user: dict) -> bool:
    return user["email"].lower() in ADMIN_EMAILS


def require_admin(request: Request) -> dict:
    user = require_user(request)
    if not is_admin(user):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Только для администратора")
    return user
