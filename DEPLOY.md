# Развёртывание «ДомРазума» с HTTPS

Инструкция для ПР 4. Публикация требует вашего домена и хостинга — в репозитории нет
готового адреса, потому что доступ к чужому серверу и домену не передаётся вместе с
кодом. После выполнения шагов добавьте полученный адрес в README.

## Что понадобится

- VPS с Ubuntu 22.04/24.04 (подойдут Timeweb Cloud, Beget, REG.RU и другие).
- Домен или поддомен, например `domorazum.example.ru`.
- Доступ по SSH с правами `sudo`.
- Открытые порты 80 и 443.

Для проверки достаточно минимального сервера: 1 vCPU, 1 ГБ RAM, 10 ГБ диска.

## Шаг 1. Домен

В панели регистратора создайте A-запись:

| Тип | Имя | Значение |
|---|---|---|
| A | `domorazum` (или `@`) | IP вашего VPS |

Дождитесь обновления DNS (обычно от нескольких минут до часа). Проверка:

```bash
nslookup domorazum.example.ru
```

В ответе должен быть IP сервера.

## Шаг 2. Подготовка сервера

Подключитесь по SSH и обновите систему:

```bash
ssh root@IP_СЕРВЕРА
apt update && apt upgrade -y
```

Установите Docker Engine и плагин Compose по официальной инструкции:
<https://docs.docker.com/engine/install/ubuntu/>.

Проверка:

```bash
docker --version
docker compose version
```

Если используется UFW, разрешите SSH и веб-порты:

```bash
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw enable
```

## Шаг 3. Загрузка проекта

Вариант через git:

```bash
git clone <адрес-вашего-репозитория> domorazum
cd domorazum
```

Либо скопируйте папку проекта с локальной машины:

```bash
scp -r "Умный дом" root@IP_СЕРВЕРА:/opt/domorazum
ssh root@IP_СЕРВЕРА
cd /opt/domorazum
```

## Шаг 4. Настройки

```bash
cp .env.example .env
python3 -c "import secrets; print(secrets.token_urlsafe(48))"
nano .env
```

В `.env` укажите:

```dotenv
APP_ENV=production
SECRET_KEY=<вставьте сгенерированную строку>
DATABASE_PATH=/data/domorazum.db
COOKIE_SECURE=1
PORT=8000
DOMAIN=domorazum.example.ru
```

Ограничьте доступ к файлу:

```bash
chmod 600 .env
```

`docker compose` сам выставляет для контейнера `APP_ENV=production`,
`DATABASE_PATH=/data/domorazum.db`, `COOKIE_SECURE=1` и `PORT=8000`, но `SECRET_KEY`
и `DOMAIN` обязательны.

## Шаг 5. Запуск

```bash
docker compose up -d --build
docker compose ps
docker compose logs -f app
```

Дождитесь строки о запуске uvicorn. Caddy получит сертификат автоматически; это может
занять до минуты. Проверьте:

```bash
curl -I https://domorazum.example.ru
```

Ожидается `HTTP/2 200` без предупреждений о сертификате. Откройте адрес в браузере:
должны работать каталог, вход и оформление заказа.

Тестовая учётная запись: `demo@domorazum.ru` / `Demo12345`.

## Шаг 6. Проверка HTTPS и cookie

1. В браузере откройте значок замка — сертификат действителен.
2. Войдите в аккаунт.
3. В DevTools → Application → Cookies проверьте у сессионной cookie флаги
   `HttpOnly`, `Secure`, `SameSite=Lax`.
4. Убедитесь, что `http://` перенаправляется на `https://`.

## Обновление приложения

```bash
cd /opt/domorazum
git pull
docker compose up -d --build
docker compose ps
```

При изменении схемы базы удалять том не нужно: таблицы создаются через
`CREATE TABLE IF NOT EXISTS`, данные сохраняются в томе `app_data`.

## Резервная копия базы

```bash
docker compose cp app:/data/domorazum.db ./backup-$(date +%F).db
```

Восстановление:

```bash
docker compose stop app
docker compose cp ./backup-2026-01-01.db app:/data/domorazum.db
docker compose start app
```

Храните резервные копии вне сервера.

## Диагностика

| Симптом | Что проверить |
|---|---|
| Caddy не выдаёт сертификат | A-запись домена, порты 80/443, `docker compose logs caddy` |
| Контейнер приложения перезапускается | `docker compose logs app`; чаще всего не задан `SECRET_KEY` |
| Ошибка «Set DOMAIN in .env» | переменная `DOMAIN` отсутствует в `.env` |
| Вход не сохраняется | `COOKIE_SECURE=1` при работе по HTTP; на HTTPS должно быть `1` |
| 502 от Caddy | приложение ещё не прошло healthcheck: `docker compose ps` |
| Порт 80 занят | остановите другой веб-сервер (`systemctl stop nginx apache2`) |

## Альтернатива: платформа приложений

Если нет желания администрировать VPS, подойдёт платформа с поддержкой Docker
(например, Timeweb Cloud Apps, Railway или Render — проверьте актуальные тарифы и
доступность из России):

1. Загрузите репозиторий на GitHub.
2. Создайте приложение из Dockerfile.
3. Добавьте переменные `SECRET_KEY`, `APP_ENV=production`, `COOKIE_SECURE=1`,
   `DATABASE_PATH=/data/domorazum.db`.
4. Подключите постоянный диск/volume в `/data`, иначе база будет теряться при
   перезапуске.
5. Привяжите домен — HTTPS платформа настроит автоматически.

Caddy в этом варианте не нужен: TLS завершает платформа.

## Чек-лист ПР 4

- [ ] Зависимости зафиксированы (`requirements.txt`).
- [ ] Секреты и параметры подключения находятся в `.env`, а не в коде.
- [ ] Образ собирается: `docker compose build`.
- [ ] Приложение запускается на чистой машине по этой инструкции.
- [ ] Сайт открывается по HTTPS без предупреждений браузера.
- [ ] Cookie сессии имеет флаг `Secure`.
- [ ] README дополнен публичным адресом, тестовым аккаунтом и командой запуска.
- [ ] Проверена регистрация нового пользователя и оформление заказа на публичном адресе.
