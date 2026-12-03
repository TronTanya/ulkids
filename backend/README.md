# Улыбка: сервер

Node.js 22 (встроенный `node:sqlite`), Fastify 5, zod. База: один файл SQLite.

```bash
npm install
npm run dev        # http://localhost:8080, перезапуск при изменениях
npm test           # тесты API
npm run build && npm start   # продакшен-сборка в dist/
```

Настройки: `.env.example`. Каталог мест `src/data/places.json` выгружается из приложения командой `npm run export:catalog` в папке `frontend`.

## API

Все ответы JSON. Методы с пометкой 🔒 требуют заголовок `Authorization: Bearer <token>`.

| Метод | Путь | Что делает |
|---|---|---|
| GET | `/api/health` | проверка живости |
| POST | `/api/v1/devices` | регистрирует устройство, возвращает `{ deviceId, token }` |
| GET | `/api/v1/places?category=&search=` | список мест |
| GET | `/api/v1/places/:id` | одно место |
| POST 🔒 | `/api/v1/visits` | `{ placeId, lat, lng, accuracyM }` → подтверждение визита (не дальше `VISIT_RADIUS_M`, раз в день на место) |
| POST 🔒 | `/api/v1/payments` | запись в журнал покупок (повтор с тем же `id` безопасен) |
| GET 🔒 | `/api/v1/payments` | журнал покупок устройства |
| GET 🔒 | `/api/v1/progress` | облачная копия прогресса |
| PUT 🔒 | `/api/v1/progress` | `{ state, baseVersion }` → сохранить; 409 при конфликте, `?force=1` перезаписывает |

Ограничения: 120 запросов в минуту с IP, регистрация устройств 10 в минуту, прогресс до 256 КБ.
Координаты визитов в базе не хранятся.
