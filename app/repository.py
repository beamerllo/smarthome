"""Запросы к базе. Все значения передаются параметрами, без склейки SQL-строк."""
import json
import secrets

from .db import get_connection

SORT_OPTIONS = {
    "popular": "rating DESC, reviews DESC",
    "price_asc": "price ASC",
    "price_desc": "price DESC",
    "name": "name ASC",
}


def _device_from_row(row) -> dict:
    device = dict(row)
    device["features"] = json.loads(device["features"])
    return device


def get_device(device_id: int) -> dict | None:
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM devices WHERE id = ?", (device_id,)).fetchone()
    return _device_from_row(row) if row else None


def list_devices(
    categories: list[str] | None = None,
    protocols: list[str] | None = None,
    min_price: int | None = None,
    max_price: int | None = None,
    search: str | None = None,
    sort: str = "popular",
    featured: bool = False,
    limit: int | None = None,
) -> list[dict]:
    sql = "SELECT * FROM devices WHERE 1 = 1"
    params: list = []

    if categories:
        placeholders = ", ".join("?" for _ in categories)
        sql += f" AND category IN ({placeholders})"
        params.extend(categories)

    if protocols:
        placeholders = ", ".join("?" for _ in protocols)
        sql += f" AND protocol IN ({placeholders})"
        params.extend(protocols)

    if min_price is not None:
        sql += " AND price >= ?"
        params.append(min_price)

    if max_price is not None:
        sql += " AND price <= ?"
        params.append(max_price)

    if search:
        sql += " AND (name LIKE ? OR brand LIKE ? OR description LIKE ?)"
        pattern = f"%{search.strip()}%"
        params.extend([pattern, pattern, pattern])

    if featured:
        sql += " AND featured = 1"

    sql += f" ORDER BY {SORT_OPTIONS.get(sort, SORT_OPTIONS['popular'])}"

    if limit is not None:
        sql += " LIMIT ?"
        params.append(limit)

    with get_connection() as conn:
        rows = conn.execute(sql, params).fetchall()
    return [_device_from_row(row) for row in rows]


def add_feedback(name: str, email: str, topic: str, message: str) -> None:
    with get_connection() as conn:
        conn.execute(
            "INSERT INTO feedback (name, email, topic, message) VALUES (?, ?, ?, ?)",
            (name, email, topic, message),
        )


def get_catalog_meta() -> dict:
    with get_connection() as conn:
        categories = conn.execute(
            "SELECT category AS name, COUNT(*) AS count FROM devices GROUP BY category ORDER BY category"
        ).fetchall()
        protocols = conn.execute(
            "SELECT protocol AS name, COUNT(*) AS count FROM devices GROUP BY protocol ORDER BY protocol"
        ).fetchall()
        price = conn.execute(
            "SELECT MIN(price) AS min, MAX(price) AS max, COUNT(*) AS total FROM devices"
        ).fetchone()
    return {
        "categories": [dict(row) for row in categories],
        "protocols": [dict(row) for row in protocols],
        "price_min": price["min"],
        "price_max": price["max"],
        "total": price["total"],
    }


def list_scenarios() -> list[dict]:
    with get_connection() as conn:
        scenarios = conn.execute("SELECT * FROM scenarios ORDER BY id").fetchall()
        rows = conn.execute(
            """
            SELECT sd.scenario_id, d.* FROM devices d
            JOIN scenario_devices sd ON sd.device_id = d.id
            ORDER BY d.price ASC
            """
        ).fetchall()

    devices: dict[int, list] = {}
    for row in rows:
        device = _device_from_row(row)
        devices.setdefault(device.pop("scenario_id"), []).append(device)

    result = []
    for scenario in scenarios:
        item = dict(scenario)
        item["devices"] = devices.get(scenario["id"], [])
        item["total"] = sum(device["price"] for device in item["devices"])
        result.append(item)
    return result


def get_user_by_email(email: str) -> dict | None:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM users WHERE email = ?", (email,)
        ).fetchone()
    return dict(row) if row else None


def get_user_by_id(user_id: int) -> dict | None:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT id, name, email, created_at FROM users WHERE id = ?", (user_id,)
        ).fetchone()
    return dict(row) if row else None


def create_user(name: str, email: str, password_hash: str) -> dict:
    with get_connection() as conn:
        cursor = conn.execute(
            "INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)",
            (name, email, password_hash),
        )
        user_id = cursor.lastrowid
    return get_user_by_id(user_id)


def get_cart(user_id: int) -> dict:
    with get_connection() as conn:
        return _read_cart(conn, user_id)


def _read_cart(conn, user_id: int) -> dict:
    """Читает корзину через уже открытое соединение."""
    rows = conn.execute(
        """
        SELECT c.quantity, c.added_at, d.*
        FROM cart_items c
        JOIN devices d ON d.id = c.device_id
        WHERE c.user_id = ?
        ORDER BY c.added_at DESC, c.id DESC
        """,
        (user_id,),
    ).fetchall()

    items = []
    for row in rows:
        item = _device_from_row(row)
        quantity = item.pop("quantity")
        item.pop("added_at", None)
        items.append(
            {
                "device": item,
                "quantity": quantity,
                "line_total": item["price"] * quantity,
            }
        )

    return {
        "items": items,
        "total": sum(item["line_total"] for item in items),
        "count": sum(item["quantity"] for item in items),
    }


class StockError(Exception):
    """Товара на складе меньше, чем просят."""


def _check_stock(name: str, stock: int, wanted: int) -> None:
    if wanted > stock:
        raise StockError(f"«{name}»: на складе осталось {stock} шт.")


def _add_item(conn, user_id: int, device_id: int, quantity: int) -> None:
    device = conn.execute(
        "SELECT name, stock FROM devices WHERE id = ?", (device_id,)
    ).fetchone()
    if device is None:
        raise LookupError("Устройство не найдено")
    row = conn.execute(
        "SELECT quantity FROM cart_items WHERE user_id = ? AND device_id = ?",
        (user_id, device_id),
    ).fetchone()
    total = min(10, (row["quantity"] if row else 0) + quantity)
    _check_stock(device["name"], device["stock"], total)
    conn.execute(
        """
        INSERT INTO cart_items (user_id, device_id, quantity)
        VALUES (?, ?, ?)
        ON CONFLICT (user_id, device_id)
        DO UPDATE SET quantity = excluded.quantity
        """,
        (user_id, device_id, total),
    )


def add_to_cart(user_id: int, device_id: int, quantity: int) -> None:
    add_many_to_cart(user_id, [(device_id, quantity)])


def add_many_to_cart(user_id: int, items: list[tuple[int, int]]) -> None:
    """Добавляет все позиции одной транзакцией: либо все, либо ни одной."""
    with get_connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        for device_id, quantity in items:
            _add_item(conn, user_id, device_id, quantity)


def set_cart_quantity(user_id: int, device_id: int, quantity: int) -> bool:
    """Возвращает False, если такой позиции в корзине нет."""
    with get_connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        device = conn.execute(
            "SELECT name, stock FROM devices WHERE id = ?", (device_id,)
        ).fetchone()
        if device is None:
            return False
        cursor = conn.execute(
            "UPDATE cart_items SET quantity = ? WHERE user_id = ? AND device_id = ?",
            (quantity, user_id, device_id),
        )
        if cursor.rowcount == 0:
            return False
        # Если товара не хватает, исключение отменит UPDATE
        _check_stock(device["name"], device["stock"], quantity)
    return True


def remove_from_cart(user_id: int, device_id: int) -> None:
    with get_connection() as conn:
        conn.execute(
            "DELETE FROM cart_items WHERE user_id = ? AND device_id = ?",
            (user_id, device_id),
        )


def clear_cart(user_id: int) -> None:
    with get_connection() as conn:
        conn.execute("DELETE FROM cart_items WHERE user_id = ?", (user_id,))


def create_order(user_id: int) -> dict | None:
    """Оформляет заказ одной транзакцией: при любой ошибке откатывается всё."""
    number = "DR-" + secrets.token_hex(3).upper()
    with get_connection() as conn:
        # Блокируем запись, чтобы никто не купил тот же товар параллельно
        conn.execute("BEGIN IMMEDIATE")
        cart = _read_cart(conn, user_id)
        if not cart["items"]:
            return None

        cursor = conn.execute(
            "INSERT INTO orders (user_id, number, total, status) VALUES (?, ?, ?, 'Принят')",
            (user_id, number, cart["total"]),
        )
        order_id = cursor.lastrowid
        for item in cart["items"]:
            device = item["device"]
            # Списываем остаток, только если его хватает
            updated = conn.execute(
                "UPDATE devices SET stock = stock - ? WHERE id = ? AND stock >= ?",
                (item["quantity"], device["id"], item["quantity"]),
            )
            if updated.rowcount == 0:
                _check_stock(device["name"], device["stock"], item["quantity"])
            conn.execute(
                """
                INSERT INTO order_items (order_id, device_id, title, price, quantity, image)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    order_id,
                    device["id"],
                    device["name"],
                    device["price"],
                    item["quantity"],
                    device["image"],
                ),
            )
        conn.execute("DELETE FROM cart_items WHERE user_id = ?", (user_id,))
    return get_order(user_id, order_id)


def get_order(user_id: int, order_id: int) -> dict | None:
    with get_connection() as conn:
        order = conn.execute(
            "SELECT * FROM orders WHERE id = ? AND user_id = ?", (order_id, user_id)
        ).fetchone()
        if order is None:
            return None
        items = conn.execute(
            "SELECT * FROM order_items WHERE order_id = ? ORDER BY id", (order_id,)
        ).fetchall()
    result = dict(order)
    result["items"] = [dict(row) for row in items]
    return result


def list_orders(user_id: int) -> list[dict]:
    with get_connection() as conn:
        orders = conn.execute(
            "SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC", (user_id,)
        ).fetchall()
        rows = conn.execute(
            """
            SELECT i.* FROM order_items i
            JOIN orders o ON o.id = i.order_id
            WHERE o.user_id = ?
            ORDER BY i.id
            """,
            (user_id,),
        ).fetchall()

    items: dict[int, list] = {}
    for row in rows:
        items.setdefault(row["order_id"], []).append(dict(row))
    return [{**dict(order), "items": items.get(order["id"], [])} for order in orders]
