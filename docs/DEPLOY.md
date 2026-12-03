# Деплой

Всё приложение запускается двумя контейнерами через Docker Compose:

| Сервис | Что внутри | Порт |
|---|---|---|
| `backend` | API на Node.js 22 + база SQLite в томе `ulybka-data` | 8080 внутри сети |
| `frontend` | nginx: собранный сайт + прокси `/api` → `backend` | `HTTP_PORT` (8080) |
| `caddy` (по желанию) | HTTPS с автоматическим сертификатом Let's Encrypt | 80, 443 |

## 1. Сервер

Подойдёт любой VPS (Timeweb, Selectel, Yandex Cloud, REG.RU и т.п.) с Ubuntu 22.04/24.04, 1 vCPU и 1 ГБ RAM.

```bash
# установить Docker
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER   # перелогиниться после этой команды
```

## 2. Код и настройки

```bash
git clone <ваш репозиторий> ulybka   # или распаковать архив
cd ulybka
cp .env.example .env
openssl rand -hex 32                 # вставить результат в SERVER_SECRET
nano .env
```

Обязательно только `SERVER_SECRET`: им подписываются токены устройств. Если его поменять, все телефоны получат новые токены, а коды восстановления перестанут работать. Храните его в секрете и не меняйте без нужды.

## 3. Запуск

Без домена, по IP:

```bash
docker compose up -d --build
# сайт: http://<IP сервера>:8080, проверка API: http://<IP>:8080/api/health
```

С доменом и HTTPS (DNS-запись A домена должна указывать на сервер, порты 80 и 443 открыты):

```bash
# в .env: DOMAIN=ulybka.example.ru
docker compose --profile https up -d --build
# сайт: https://ulybka.example.ru
```

Полезные команды:

```bash
docker compose ps                 # статус (backend должен быть healthy)
docker compose logs -f backend    # логи сервера
git pull && docker compose up -d --build   # обновление
```

## 4. Android-приложение с сервером

Телефон обращается к серверу по полному адресу, поэтому приложение собирается с ним:

```bash
cd frontend
echo "VITE_API_URL=https://ulybka.example.ru/api" >> .env
npm ci
npm run build
npx cap sync android
npx cap open android    # дальше сборка APK/AAB в Android Studio
```

Для телефона нужен HTTPS: Android по умолчанию не пускает приложение на `http://`.
Если сайт и API на разных доменах, впишите адрес сайта в `CORS_ORIGINS` (для приложения Capacitor это `https://localhost`).

## 5. Резервные копии

Вся база лежит в томе `ulybka-data` (файл `ulybka.sqlite`).

```bash
# копия
docker compose exec backend node --no-warnings -e "const{DatabaseSync}=require('node:sqlite');new DatabaseSync('/data/ulybka.sqlite').exec(\"VACUUM INTO '/data/backup.sqlite'\")"
docker compose cp backend:/data/backup.sqlite ./backup-$(date +%F).sqlite
```

Восстановление: остановить `backend`, положить файл как `/data/ulybka.sqlite`, запустить снова.

## 6. Без Docker (если нужно)

```bash
cd backend && npm ci && npm run build
SERVER_SECRET=... NODE_ENV=production DATABASE_PATH=/var/lib/ulybka/ulybka.sqlite npm start
```

Сайт: `cd frontend && VITE_API_URL=/api npm run build`, папку `frontend/dist` отдаёт любой веб-сервер, `/api/` проксируется на порт 8080 (пример настройки в `frontend/nginx.conf`).

## Переменные окружения

| Переменная | Где | Значение |
|---|---|---|
| `SERVER_SECRET` | backend | обязательно, не короче 32 символов |
| `CORS_ORIGINS` | backend | адреса сайта через запятую, `*` — любые |
| `VISIT_RADIUS_M` | backend | радиус подтверждения визита, по умолчанию 150 м |
| `HTTP_PORT` | compose | внешний порт сайта без HTTPS, по умолчанию 8080 |
| `DOMAIN` | compose | домен для HTTPS-профиля |
| `VITE_API_URL` | frontend | адрес API при сборке (`/api` для сайта, полный URL для телефона) |
| `VITE_2GIS_MAP_KEY` | frontend | ключ 2ГИС, необязательно |
