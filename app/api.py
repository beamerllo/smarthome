"""HTTP API приложения."""
import re
import sqlite3

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, status

from . import repository, weather
from .rate_limit import rate_limit
from .schemas import (
    CartAddPayload,
    CartBatchPayload,
    CartUpdatePayload,
    FeedbackPayload,
    LoginPayload,
    RegisterPayload,
    StatusPayload,
)
from .security import (
    DUMMY_HASH,
    get_optional_user,
    hash_password,
    is_admin,
    require_admin,
    require_user,
    verify_password,
)

router = APIRouter(prefix="/api")

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[A-Za-zА-Яа-я]{2,}$")
PASSWORD_ALLOWED = re.compile(r"^[A-Za-zА-Яа-яЁё0-9!@#$%^&*()_+\-=\[\]{};:'\",.<>/?\\|`~ ]+$")


def _clean_text(value: str) -> str:
    return " ".join(value.strip().split())


def _validate_registration(payload: RegisterPayload) -> tuple[str, str, str]:
    name = _clean_text(payload.name)
    email = payload.email.strip().lower()
    password = payload.password

    if not 2 <= len(name) <= 60:
        raise HTTPException(422, "Имя должно содержать от 2 до 60 символов")
    if not EMAIL_RE.match(email) or len(email) > 120:
        raise HTTPException(422, "Укажите корректный адрес электронной почты")
    if not 8 <= len(password) <= 64:
        raise HTTPException(422, "Пароль должен содержать от 8 до 64 символов")
    if len(password.encode("utf-8")) > 72:
        raise HTTPException(422, "Пароль слишком длинный")
    if not re.search(r"[A-Za-zА-Яа-яЁё]", password) or not re.search(r"\d", password):
        raise HTTPException(422, "Пароль должен содержать букву и цифру")
    if not PASSWORD_ALLOWED.match(password):
        raise HTTPException(422, "Пароль содержит недопустимые символы")
    return name, email, password


def _validate_quantity(quantity: int) -> int:
    if not 1 <= quantity <= 10:
        raise HTTPException(422, "Количество должно быть от 1 до 10")
    return quantity


@router.get("/health")
def health() -> dict:
    return {"status": "ok"}


@router.get("/meta")
def catalog_meta() -> dict:
    return repository.get_catalog_meta()


@router.get("/devices")
def devices(
    category: list[str] = Query(default=[]),
    protocol: list[str] = Query(default=[]),
    min_price: int | None = Query(default=None, ge=0),
    max_price: int | None = Query(default=None, ge=0),
    search: str | None = Query(default=None, max_length=80),
    sort: str = Query(default="popular"),
    featured: bool = Query(default=False),
    limit: int | None = Query(default=None, ge=1, le=100),
) -> dict:
    if min_price is not None and max_price is not None and min_price > max_price:
        raise HTTPException(422, "Минимальная цена не может быть больше максимальной")
    if sort not in repository.SORT_OPTIONS:
        raise HTTPException(422, "Неизвестный вариант сортировки")

    items = repository.list_devices(
        categories=category,
        protocols=protocol,
        min_price=min_price,
        max_price=max_price,
        search=search,
        sort=sort,
        featured=featured,
        limit=limit,
    )
    return {"items": items, "total": len(items)}


@router.get("/devices/{device_id}")
def device_detail(device_id: int) -> dict:
    device = repository.get_device(device_id)
    if device is None:
        raise HTTPException(404, "Устройство не найдено")
    return device


@router.get("/scenarios")
def scenarios() -> dict:
    return {"items": repository.list_scenarios()}


@router.post(
    "/register",
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit("register", 5))],
)
def register(payload: RegisterPayload, request: Request) -> dict:
    name, email, password = _validate_registration(payload)

    if repository.get_user_by_email(email) is not None:
        raise HTTPException(409, "Пользователь с таким email уже зарегистрирован")

    try:
        user = repository.create_user(name, email, hash_password(password))
    except sqlite3.IntegrityError:
        raise HTTPException(409, "Пользователь с таким email уже зарегистрирован")

    request.session["user_id"] = user["id"]
    return {"user": user}


@router.post("/login", dependencies=[Depends(rate_limit("login", 10))])
def login(payload: LoginPayload, request: Request) -> dict:
    email = payload.email.strip().lower()
    user = repository.get_user_by_email(email)
    password_hash = user["password_hash"] if user else DUMMY_HASH
    password_ok = verify_password(payload.password, password_hash)
    if user is None or not password_ok:
        raise HTTPException(401, "Неверный email или пароль")

    request.session["user_id"] = user["id"]
    return {
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
            "created_at": user["created_at"],
        }
    }


@router.post("/logout")
def logout(request: Request) -> dict:
    request.session.clear()
    return {"status": "ok"}


@router.get("/me")
def me(request: Request) -> dict:
    user = get_optional_user(request)
    if user is None:
        raise HTTPException(401, "Требуется вход в аккаунт")
    return {"user": {**user, "is_admin": is_admin(user)}}


@router.post(
    "/feedback",
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit("feedback", 5))],
)
def feedback(payload: FeedbackPayload) -> dict:
    name = _clean_text(payload.name)
    email = payload.email.strip().lower()
    topic = _clean_text(payload.topic) or "Общий вопрос"
    message = payload.message.strip()

    if not 2 <= len(name) <= 60:
        raise HTTPException(422, "Имя должно содержать от 2 до 60 символов")
    if not EMAIL_RE.match(email) or len(email) > 120:
        raise HTTPException(422, "Укажите корректный адрес электронной почты")
    if len(topic) > 80:
        raise HTTPException(422, "Тема обращения слишком длинная")
    if not 10 <= len(message) <= 2000:
        raise HTTPException(422, "Сообщение должно содержать от 10 до 2000 символов")

    repository.add_feedback(name, email, topic, message)
    return {"status": "ok"}


@router.get("/cart")
def cart(user: dict = Depends(require_user)) -> dict:
    return repository.get_cart(user["id"])


@router.post("/cart")
def add_to_cart(payload: CartAddPayload, user: dict = Depends(require_user)) -> dict:
    quantity = _validate_quantity(payload.quantity)
    if repository.get_device(payload.device_id) is None:
        raise HTTPException(404, "Устройство не найдено")
    try:
        repository.add_to_cart(user["id"], payload.device_id, quantity)
    except repository.StockError as error:
        raise HTTPException(409, str(error))
    return repository.get_cart(user["id"])


@router.post("/cart/batch")
def add_batch_to_cart(payload: CartBatchPayload, user: dict = Depends(require_user)) -> dict:
    if not 1 <= len(payload.items) <= 20:
        raise HTTPException(422, "В наборе должно быть от 1 до 20 позиций")
    items = [(item.device_id, _validate_quantity(item.quantity)) for item in payload.items]
    try:
        repository.add_many_to_cart(user["id"], items)
    except LookupError as error:
        raise HTTPException(404, str(error))
    except repository.StockError as error:
        raise HTTPException(409, str(error))
    return repository.get_cart(user["id"])


@router.put("/cart/{device_id}")
def update_cart(
    device_id: int,
    payload: CartUpdatePayload,
    user: dict = Depends(require_user),
) -> dict:
    quantity = _validate_quantity(payload.quantity)
    if repository.get_device(device_id) is None:
        raise HTTPException(404, "Устройство не найдено")
    try:
        updated = repository.set_cart_quantity(user["id"], device_id, quantity)
    except repository.StockError as error:
        raise HTTPException(409, str(error))
    if not updated:
        raise HTTPException(404, "Такой позиции нет в корзине")
    return repository.get_cart(user["id"])


@router.delete("/cart/{device_id}")
def delete_from_cart(device_id: int, user: dict = Depends(require_user)) -> dict:
    repository.remove_from_cart(user["id"], device_id)
    return repository.get_cart(user["id"])


@router.get("/orders")
def orders(user: dict = Depends(require_user)) -> dict:
    return {"items": repository.list_orders(user["id"])}


@router.post("/orders", status_code=status.HTTP_201_CREATED)
def checkout(
    user: dict = Depends(require_user),
    idempotency_key: str | None = Header(default=None, max_length=80),
) -> dict:
    try:
        order = repository.create_order(user["id"], idempotency_key)
    except repository.StockError as error:
        raise HTTPException(409, str(error))
    if order is None:
        raise HTTPException(400, "Корзина пуста — добавьте устройства перед оформлением")
    return order


@router.get("/admin/orders")
def admin_orders(admin: dict = Depends(require_admin)) -> dict:
    return {"items": repository.list_all_orders()}


@router.put("/admin/orders/{order_id}")
def admin_set_status(
    order_id: int,
    payload: StatusPayload,
    admin: dict = Depends(require_admin),
) -> dict:
    try:
        repository.set_order_status(order_id, payload.status)
    except LookupError as error:
        raise HTTPException(404, str(error))
    except ValueError as error:
        raise HTTPException(409, str(error))
    return {"items": repository.list_all_orders()}


@router.get("/weather")
def city_weather(city: str = Query(max_length=20)) -> dict:
    if city not in weather.CITIES:
        raise HTTPException(404, "Неизвестный город")
    try:
        return weather.get_weather(city)
    except (OSError, ValueError, KeyError):
        raise HTTPException(502, "Сервис погоды не отвечает")
