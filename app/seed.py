"""Первичное наполнение базы: каталог, сценарии и демонстрационный аккаунт."""
import json

from .db import get_connection
from .security import hash_password

DEVICES = [
    {
        "slug": "aqara-hub-m2",
        "name": "Aqara Hub M2",
        "brand": "Aqara",
        "category": "Хабы",
        "protocol": "Zigbee",
        "price": 6490,
        "power_w": 5.0,
        "image": "/assets/devices/hub.svg",
        "description": "Центральный контроллер для Zigbee-устройств: связывает датчики, лампы и замки в единые сценарии и выполняет базовые автоматизации даже без интернета.",
        "features": [
            "До 128 подключённых устройств",
            "Встроенный ИК-передатчик для техники",
            "Работает с HomeKit, Алисой и Google Home",
            "Проводной Ethernet и Wi-Fi",
        ],
        "rating": 4.8,
        "reviews": 214,
        "stock": 12,
        "badge": "Выбор редакции",
        "featured": 1,
    },
    {
        "slug": "yandex-station-lite",
        "name": "Яндекс Станция Лайт",
        "brand": "Яндекс",
        "category": "Хабы",
        "protocol": "Wi-Fi",
        "price": 5990,
        "power_w": 10.0,
        "image": "/assets/devices/hub.svg",
        "description": "Умная колонка со встроенным Zigbee-модулем: управляет светом и климатом голосом, запускает сценарии и включает музыку.",
        "features": [
            "Голосовой помощник Алиса",
            "Zigbee-модуль в комплекте",
            "Управление умным домом голосом",
            "Музыка, подкасты и таймеры",
        ],
        "rating": 4.7,
        "reviews": 1284,
        "stock": 25,
        "badge": "Хит",
        "featured": 1,
    },
    {
        "slug": "aqara-motion-p1",
        "name": "Датчик движения P1",
        "brand": "Aqara",
        "category": "Датчики",
        "protocol": "Zigbee",
        "price": 2190,
        "power_w": 0.03,
        "image": "/assets/devices/sensor.svg",
        "description": "Замечает движение на расстоянии до семи метров и запускает свет, уведомление на телефон или режим охраны.",
        "features": [
            "Радиус обзора 170°",
            "До двух лет от одной батарейки",
            "Настраиваемая чувствительность",
            "Работает в сценариях с лампами и сиреной",
        ],
        "rating": 4.7,
        "reviews": 356,
        "stock": 34,
        "badge": None,
        "featured": 0,
    },
    {
        "slug": "aqara-door-window-p2",
        "name": "Датчик открытия Door and Window P2",
        "brand": "Aqara",
        "category": "Датчики",
        "protocol": "Matter",
        "price": 2390,
        "power_w": 0.02,
        "image": "/assets/devices/sensor.svg",
        "description": "Сообщает об открытии двери или окна. Подходит для охраны и для автоматического включения света в комнате.",
        "features": [
            "Протокол Matter — без отдельного хаба",
            "Магнитный датчик на две части",
            "Журнал событий в приложении",
            "Компактный корпус",
        ],
        "rating": 4.6,
        "reviews": 142,
        "stock": 21,
        "badge": "Новинка",
        "featured": 0,
    },
    {
        "slug": "aqara-temperature-t1",
        "name": "Датчик температуры и влажности T1",
        "brand": "Aqara",
        "category": "Датчики",
        "protocol": "Zigbee",
        "price": 2090,
        "power_w": 0.02,
        "image": "/assets/devices/sensor.svg",
        "description": "Измеряет температуру и влажность в комнате, чтобы обогрев, увлажнитель и кондиционер включались сами.",
        "features": [
            "Точность температуры ±0,3 °C",
            "Диапазон влажности 0–100%",
            "История показателей в приложении",
            "Экран с текущими значениями",
        ],
        "rating": 4.8,
        "reviews": 189,
        "stock": 40,
        "badge": None,
        "featured": 0,
    },
    {
        "slug": "aqara-leak-t1",
        "name": "Датчик протечки T1",
        "brand": "Aqara",
        "category": "Датчики",
        "protocol": "Zigbee",
        "price": 1990,
        "power_w": 0.02,
        "image": "/assets/devices/sensor.svg",
        "description": "Кладётся под мойку или стиральную машину. При появлении воды мгновенно отправляет уведомление и может перекрыть кран через реле.",
        "features": [
            "Сигнал при первых каплях",
            "Два контакта для воды",
            "До трёх лет от батарейки",
            "Работает с умным краном",
        ],
        "rating": 4.9,
        "reviews": 97,
        "stock": 18,
        "badge": None,
        "featured": 0,
    },
    {
        "slug": "xiaomi-purifier-4-lite",
        "name": "Очиститель воздуха Smart Air Purifier 4 Lite",
        "brand": "Xiaomi",
        "category": "Климат",
        "protocol": "Wi-Fi",
        "price": 17990,
        "power_w": 33.0,
        "image": "/assets/devices/climate.svg",
        "description": "Очищает воздух в комнате до 48 м², показывает его качество и управляется со смартфона или голосом.",
        "features": [
            "Трёхступенчатая фильтрация",
            "Площадь до 48 м²",
            "Ночной режим почти без шума",
            "Датчик качества воздуха",
        ],
        "rating": 4.6,
        "reviews": 431,
        "stock": 8,
        "badge": "Хит",
        "featured": 1,
    },
    {
        "slug": "ballu-smart-convector",
        "name": "Умный конвектор Ballu Smart",
        "brand": "Ballu",
        "category": "Климат",
        "protocol": "Wi-Fi",
        "price": 8990,
        "power_w": 1500.0,
        "image": "/assets/devices/climate.svg",
        "description": "Электрический конвектор с Wi-Fi держит заданную температуру и работает по расписанию, не нагревая пустую комнату.",
        "features": [
            "Мощность 1,5 кВт",
            "Программа по дням недели",
            "Защита от перегрева",
            "Управление из приложения",
        ],
        "rating": 4.4,
        "reviews": 76,
        "stock": 11,
        "badge": None,
        "featured": 0,
    },
    {
        "slug": "tapo-c210",
        "name": "Камера Tapo C210",
        "brand": "TP-Link",
        "category": "Камеры",
        "protocol": "Wi-Fi",
        "price": 3490,
        "power_w": 5.0,
        "image": "/assets/devices/camera.svg",
        "description": "Поворотная камера 3 Мп с ночной съёмкой: следит за комнатой и присылает уведомление, когда видит движение.",
        "features": [
            "Разрешение 3 Мп",
            "Поворот на 360°",
            "Ночная съёмка до 9 м",
            "Запись на карту памяти",
        ],
        "rating": 4.5,
        "reviews": 903,
        "stock": 30,
        "badge": "Хит",
        "featured": 1,
    },
    {
        "slug": "ezviz-c6n",
        "name": "Поворотная камера C6N",
        "brand": "Ezviz",
        "category": "Камеры",
        "protocol": "Wi-Fi",
        "price": 4290,
        "power_w": 6.0,
        "image": "/assets/devices/camera.svg",
        "description": "Камера с обзором 360° и двусторонним звуком: можно посмотреть, что происходит дома, и поговорить с близкими.",
        "features": [
            "Разрешение 2K",
            "Двусторонний звук",
            "Обнаружение движения",
            "Поддержка облачного архива",
        ],
        "rating": 4.4,
        "reviews": 268,
        "stock": 14,
        "badge": None,
        "featured": 0,
    },
    {
        "slug": "aqara-lock-a100",
        "name": "Умный замок Smart Lock A100",
        "brand": "Aqara",
        "category": "Замки",
        "protocol": "Zigbee",
        "price": 24990,
        "power_w": 8.0,
        "image": "/assets/devices/lock.svg",
        "description": "Замок с отпечатком пальца, кодом и механическим ключом. Открывает дверь за секунду и присылает отчёт о событиях.",
        "features": [
            "Отпечаток, код, приложение и ключ",
            "До 50 постоянных кодов",
            "Журнал открытий",
            "Резервное питание USB-C",
        ],
        "rating": 4.7,
        "reviews": 119,
        "stock": 6,
        "badge": "Выбор редакции",
        "featured": 1,
    },
    {
        "slug": "xiaomi-lock-e",
        "name": "Умный замок Smart Door Lock E",
        "brand": "Xiaomi",
        "category": "Замки",
        "protocol": "Bluetooth",
        "price": 12990,
        "power_w": 6.0,
        "image": "/assets/devices/lock.svg",
        "description": "Замок с Bluetooth и временными кодами для гостей. Управляется из приложения и не требует отдельного хаба.",
        "features": [
            "Временные коды для гостей",
            "Открытие отпечатком пальца",
            "Уведомления о входе",
            "Установка без прокладки проводов",
        ],
        "rating": 4.3,
        "reviews": 84,
        "stock": 9,
        "badge": None,
        "featured": 0,
    },
    {
        "slug": "yeelight-bulb-1s",
        "name": "Умная лампа Yeelight 1S",
        "brand": "Yeelight",
        "category": "Освещение",
        "protocol": "Wi-Fi",
        "price": 1490,
        "power_w": 9.0,
        "image": "/assets/devices/light.svg",
        "description": "Лампа на 800 лм с регулировкой яркости и цвета света. Подключается напрямую к Wi-Fi, хаб не нужен.",
        "features": [
            "Цоколь E27, 800 лм",
            "Регулировка тёплого и холодного света",
            "Сценарии и расписание",
            "Работает с Алисой и Google Home",
        ],
        "rating": 4.6,
        "reviews": 742,
        "stock": 50,
        "badge": None,
        "featured": 1,
    },
    {
        "slug": "aqara-led-strip-t1",
        "name": "Умная лента LED Strip T1",
        "brand": "Aqara",
        "category": "Освещение",
        "protocol": "Zigbee",
        "price": 5290,
        "power_w": 18.0,
        "image": "/assets/devices/light.svg",
        "description": "Гибкая RGB-лента для подсветки полок и кухни. Растягивается до пяти метров и включается вместе с другими сценариями.",
        "features": [
            "Длина до 5 метров",
            "16 миллионов цветов",
            "Клейкая основа и разъёмы",
            "Совместима с Aqara Hub",
        ],
        "rating": 4.5,
        "reviews": 63,
        "stock": 17,
        "badge": "Новинка",
        "featured": 0,
    },
    {
        "slug": "sonoff-basic-r2",
        "name": "Wi-Fi реле Sonoff Basic R2",
        "brand": "Sonoff",
        "category": "Розетки и реле",
        "protocol": "Wi-Fi",
        "price": 890,
        "power_w": 2.0,
        "image": "/assets/devices/socket.svg",
        "description": "Прячется за выключателем или в подрозетник и делает обычный свет умным — без замены ламп и проводки.",
        "features": [
            "До 2,2 кВт нагрузки",
            "Управление из приложения",
            "Таймеры и расписание",
            "Компактный корпус",
        ],
        "rating": 4.4,
        "reviews": 512,
        "stock": 60,
        "badge": None,
        "featured": 0,
    },
    {
        "slug": "aqara-smart-plug",
        "name": "Умная розетка Smart Plug EU",
        "brand": "Aqara",
        "category": "Розетки и реле",
        "protocol": "Zigbee",
        "price": 2590,
        "power_w": 1.0,
        "image": "/assets/devices/socket.svg",
        "description": "Розетка с измерением потребления показывает, сколько энергии тратит прибор, и выключает его по расписанию.",
        "features": [
            "Измерение потребления",
            "До 2,3 кВт",
            "Защита от перегрузки",
            "Сценарии с датчиками",
        ],
        "rating": 4.6,
        "reviews": 201,
        "stock": 26,
        "badge": None,
        "featured": 0,
    },
    {
        "slug": "rubetek-relay",
        "name": "Реле света Rubetek",
        "brand": "Rubetek",
        "category": "Розетки и реле",
        "protocol": "Wi-Fi",
        "price": 1190,
        "power_w": 1.5,
        "image": "/assets/devices/socket.svg",
        "description": "Компактное реле для управления светом через приложение и голосом. Ставится в подрозетник обычного выключателя.",
        "features": [
            "Работа с Алисой",
            "Управление голосом",
            "Таймеры включения",
            "Установка в подрозетник",
        ],
        "rating": 4.2,
        "reviews": 148,
        "stock": 22,
        "badge": None,
        "featured": 0,
    },
    {
        "slug": "yeelight-curtain",
        "name": "Мотор для штор Yeelight",
        "brand": "Yeelight",
        "category": "Шторы",
        "protocol": "Wi-Fi",
        "price": 9990,
        "power_w": 12.0,
        "image": "/assets/devices/curtain.svg",
        "description": "Открывает и закрывает шторы по расписанию и вместе с рассветом. Управляется из приложения и голосом.",
        "features": [
            "Плавное открытие",
            "Расписание по времени",
            "Ручное управление без потери настроек",
            "Подходит для карниза до 3 метров",
        ],
        "rating": 4.3,
        "reviews": 58,
        "stock": 7,
        "badge": None,
        "featured": 0,
    },
    {
        "slug": "aqara-roller-e1",
        "name": "Привод для штор Roller Shade Driver E1",
        "brand": "Aqara",
        "category": "Шторы",
        "protocol": "Zigbee",
        "price": 8490,
        "power_w": 8.0,
        "image": "/assets/devices/curtain.svg",
        "description": "Привод для рулонных штор с точным позиционированием: можно задать положение на 20, 50 или 100 процентов.",
        "features": [
            "Точное позиционирование",
            "Управление со смартфона",
            "Работает от аккумулятора",
            "Совместим с Aqara Hub",
        ],
        "rating": 4.5,
        "reviews": 41,
        "stock": 5,
        "badge": None,
        "featured": 0,
    },
]

SCENARIOS = [
    {
        "slug": "security",
        "title": "Безопасный дом",
        "goal": "Охрана и контроль доступа",
        "description": "Датчики фиксируют движение, открытие дверей и протечки, камера включает запись, а умный замок закрывает дом по команде.",
        "image": "/assets/devices/camera.svg",
        "devices": [
            "aqara-hub-m2",
            "aqara-motion-p1",
            "aqara-door-window-p2",
            "aqara-leak-t1",
            "tapo-c210",
            "aqara-lock-a100",
        ],
    },
    {
        "slug": "climate",
        "title": "Комфортный климат",
        "goal": "Тепло и чистый воздух",
        "description": "Датчик температуры и влажности запускает обогрев, очиститель воздуха поддерживает качество воздуха, а сценарии работают по расписанию.",
        "image": "/assets/devices/climate.svg",
        "devices": [
            "aqara-hub-m2",
            "aqara-temperature-t1",
            "xiaomi-purifier-4-lite",
            "ballu-smart-convector",
        ],
    },
    {
        "slug": "lighting",
        "title": "Свет по правилам",
        "goal": "Уютное освещение",
        "description": "Свет включается при движении, меняет температуру вечером и выключается, когда все уходят. Ленты добавляют подсветку кухни и полок.",
        "image": "/assets/devices/light.svg",
        "devices": [
            "aqara-motion-p1",
            "yeelight-bulb-1s",
            "aqara-led-strip-t1",
            "sonoff-basic-r2",
        ],
    },
    {
        "slug": "energy",
        "title": "Энергосбережение",
        "goal": "Меньше лишних киловатт",
        "description": "Умные розетки показывают расход, отключают технику в простое, а климат не греет комнату, когда дома никого нет.",
        "image": "/assets/devices/socket.svg",
        "devices": [
            "aqara-hub-m2",
            "aqara-smart-plug",
            "sonoff-basic-r2",
            "aqara-temperature-t1",
        ],
    },
]


def seed_data() -> None:
    with get_connection() as conn:
        devices_count = conn.execute("SELECT COUNT(*) AS n FROM devices").fetchone()["n"]
        if devices_count == 0:
            for device in DEVICES:
                conn.execute(
                    """
                    INSERT INTO devices
                        (slug, name, brand, category, protocol, price, power_w, image,
                         description, features, rating, reviews, stock, badge, featured)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        device["slug"],
                        device["name"],
                        device["brand"],
                        device["category"],
                        device["protocol"],
                        device["price"],
                        device["power_w"],
                        device["image"],
                        device["description"],
                        json.dumps(device["features"], ensure_ascii=False),
                        device["rating"],
                        device["reviews"],
                        device["stock"],
                        device["badge"],
                        device["featured"],
                    ),
                )

        scenarios_count = conn.execute(
            "SELECT COUNT(*) AS n FROM scenarios"
        ).fetchone()["n"]
        if scenarios_count == 0:
            for scenario in SCENARIOS:
                cursor = conn.execute(
                    "INSERT INTO scenarios (slug, title, goal, description, image) VALUES (?, ?, ?, ?, ?)",
                    (
                        scenario["slug"],
                        scenario["title"],
                        scenario["goal"],
                        scenario["description"],
                        scenario["image"],
                    ),
                )
                scenario_id = cursor.lastrowid
                for slug in scenario["devices"]:
                    device_id = conn.execute(
                        "SELECT id FROM devices WHERE slug = ?", (slug,)
                    ).fetchone()["id"]
                    conn.execute(
                        "INSERT INTO scenario_devices (scenario_id, device_id) VALUES (?, ?)",
                        (scenario_id, device_id),
                    )

        demo = conn.execute(
            "SELECT id FROM users WHERE email = ?", ("demo@domorazum.ru",)
        ).fetchone()
        if demo is None:
            cursor = conn.execute(
                "INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)",
                (
                    "Алексей Демо",
                    "demo@domorazum.ru",
                    hash_password("Demo12345"),
                ),
            )
            demo_id = cursor.lastrowid
            _create_demo_order(conn, demo_id)


def _create_demo_order(conn, user_id: int) -> None:
    """Один завершённый заказ, чтобы в личном кабинете было что показать."""
    demo_items = [("aqara-hub-m2", 1), ("aqara-motion-p1", 2)]
    rows = []
    total = 0
    for slug, quantity in demo_items:
        device = conn.execute(
            "SELECT id, name, price, image FROM devices WHERE slug = ?", (slug,)
        ).fetchone()
        rows.append((device, quantity))
        total += device["price"] * quantity

    cursor = conn.execute(
        """
        INSERT INTO orders (user_id, number, total, status, created_at)
        VALUES (?, ?, ?, 'Доставлен', datetime('now', '-12 days'))
        """,
        (user_id, "DR-DEMO01", total),
    )
    order_id = cursor.lastrowid
    for device, quantity in rows:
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
                quantity,
                device["image"],
            ),
        )
