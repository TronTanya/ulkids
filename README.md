# Улыбка Kids

[![CI](https://github.com/TronTanya/ulkids/actions/workflows/ci.yml/badge.svg)](https://github.com/TronTanya/ulkids/actions/workflows/ci.yml)

Детское приложение-путеводитель по Якутску: карта приключений, задания, бейджи, покупки у партнёров.

## Экраны

| Питомец | Главная | Карта | Награды | Профиль |
|:---:|:---:|:---:|:---:|:---:|
| <img src="docs/screens/01-pet.jpg" width="170" alt="Питомец"> | <img src="docs/screens/02-home.jpg" width="170" alt="Главная"> | <img src="docs/screens/03-map.jpg" width="170" alt="Карта"> | <img src="docs/screens/04-rewards.jpg" width="170" alt="Награды"> | <img src="docs/screens/05-profile.jpg" width="170" alt="Профиль"> |

## Связка со взрослой «Улыбкой»

Это детское приложение проекта «Улыбка». Взрослое — **[Улыбка](https://github.com/TronTanya/ul)**: оплата улыбкой, карта партнёров, бонусы и челленджи для взрослых и семей. Вместе они образуют семейный продукт: родитель и ребёнок объединяются в семью и выполняют общие квесты. Сервер семьи живёт в этом репозитории (`backend/src/family.ts`).

```mermaid
flowchart LR
    A["Улыбка — взрослое приложение<br/>TronTanya/ul"]
    K["Улыбка Kids — детское приложение<br/>TronTanya/ulkids"]
    S[("Сервер семьи<br/>ulkids/backend · /api/v1/family")]
    A -- "создаёт семью,<br/>получает код" --> S
    K -- "входит по коду<br/>или через Сбер ID" --> S
    A <-- "общие квесты:<br/>задание взрослому + задание ребёнку" --> S
    K <--> S
```

- **Семья.** Взрослый создаёт семью на экране «Семья» и получает код из 6 цифр. Ребёнок вводит этот код в «Улыбке Kids». В демо есть быстрый путь: оба входят через имитацию Сбер ID и сразу попадают в одну демо-семью.
- **Общие квесты.** Любой участник предлагает квест из каталога: «Вместе в музей», «Семейный обед улыбкой», «Копилка на мечту» и другие. У взрослого и у ребёнка своя часть задания. Квест засчитывается, когда обе части выполнены, и оба получают бонусы.
- **Сервер семьи** — это backend детского приложения (`ulkids/backend`, Fastify + SQLite). Взрослое приложение обращается к нему по адресу из `VITE_KIDS_API_URL`. Личных данных ребёнка сервер не хранит: устройство регистрируется анонимно.

### Как запустить оба приложения вместе

```bash
# 1. Сервер семьи и детское приложение (репозиторий ulkids)
git clone https://github.com/TronTanya/ulkids.git
cd ulkids/backend && npm install && npm run dev          # http://localhost:8080
cd ../frontend && npm install
echo "VITE_API_URL=http://localhost:8080/api" >> .env
npm run dev -- --port 5174                               # http://localhost:5174

# 2. Взрослое приложение (репозиторий ul), в другом терминале
git clone https://github.com/TronTanya/ul.git
cd ul && npm run install:frontend
npm run dev                                              # http://localhost:5173
```

В режиме разработки взрослое приложение само ищет сервер семьи на `http://localhost:8080/api`. Для сборки укажите адрес явно: `VITE_KIDS_API_URL=https://ваш-домен/api`, а на сервере ulkids добавьте адрес взрослого приложения в `CORS_ORIGINS`.

### Демо

Развёрнутого демо пока нет: ссылка появится здесь после деплоя.

## Структура

```
backend/     сервер API (Node.js 22, Fastify, SQLite) + аналитика админки
frontend/    приложение (React + Vite + Capacitor, Android/iOS и веб)
admin/       веб-админ-панель: входы и оплаты улыбкой по Adult + Kids
deploy/      Caddyfile для HTTPS
docs/        документация (архитектура, карта, оплаты, деплой)
docker-compose.yml   запуск всего вместе
```

## Админ-панель

Общая панель для **Улыбки** и **Улыбки Kids**: сколько раз заходили и сколько раз оплачивали улыбкой (биометрия). Данные пишет backend (`/api/v1/analytics`, `/api/v1/admin/stats`).

```bash
# терминал 1: API
cd backend && npm install && npm run dev          # :8080

# терминал 2: админка
cd admin && npm install && npm run dev           # http://localhost:5175
```

Токен входа: `ADMIN_TOKEN` на сервере (в разработке по умолчанию `dev-admin-token`). Подробнее — [`admin/README.md`](admin/README.md).

## Что делает сервер

- выдаёт анонимный токен устройству (без логина и личных данных ребёнка);
- отдаёт каталог мест (`/api/v1/places`);
- подтверждает визит по геопозиции: проверяет, что телефон действительно рядом с местом (координаты не сохраняются, только факт визита);
- ведёт журнал покупок (идемпотентно, статусы не откатываются назад);
- хранит облачную копию прогресса: в настройках профиля есть «Код восстановления», по нему прогресс переносится на другой телефон.

Если сервер недоступен, приложение работает как раньше, полностью офлайн: журнал покупок копится в очереди и отправляется, когда связь появится.

## Запуск для разработки

```bash
# терминал 1: сервер на http://localhost:8080
cd backend
npm install
npm run dev

# терминал 2: приложение на http://localhost:5173
cd frontend
npm install
echo "VITE_API_URL=http://localhost:8080/api" >> .env
npm run dev

# терминал 3 (по желанию): админ-панель на http://localhost:5175
cd admin
npm install
npm run dev
```

Без `VITE_API_URL` приложение запускается без сервера (как раньше).

## Проверки

```bash
cd backend  && npm run typecheck && npm test && npm run build
cd frontend && npm run typecheck && npm run lint && npm run test:run && npm run build
```

То же самое запускается в GitHub Actions (`.github/workflows/ci.yml`).

## Деплой

Коротко: `cp .env.example .env`, заполнить `SERVER_SECRET` и `ADMIN_TOKEN`, затем `docker compose up -d --build`.
Подробно, с HTTPS, бэкапами и сборкой Android: [docs/DEPLOY.md](docs/DEPLOY.md).

## Три вопроса дня через GigaChat

Для локального запуска нужен Node.js 22.13+ (рекомендуется 24+).
Скопируйте backend/.env.example в backend/.env. Укажите ключ авторизации
GigaChat в GIGACHAT_AUTH_KEY. Выберите GIGACHAT_SCOPE и GIGACHAT_MODEL
по доступу вашего проекта. Ключ хранится только на сервере.

В двух терминалах запустите npm ci и затем npm run dev, соответственно
в backend и frontend. В браузере на том же компьютере по умолчанию
используется http://localhost:8080/api. Для телефона задайте в frontend/.env
VITE_API_URL=https://ваш-сервер/api перед сборкой и синхронизацией Capacitor.
Для Docker Compose задайте переменные GIGACHAT_* в корневом .env.
Если Node не доверяет сертификату сервера авторизации, укажите путь к доверенному
корневому сертификату в NODE_EXTRA_CA_CERTS перед запуском backend.

Первое открытие заданий за день запускает генерацию общего набора для детей
8–12 лет. SQLite хранит набор до следующего дня по Якутску, устройство
сохраняет копию на сегодня. В GigaChat уходят темы и дата без данных ребёнка.
При сбое повторите попытку через 15 секунд. Сервер проверяет формат,
но модель может ошибаться в содержании и расчётах.
