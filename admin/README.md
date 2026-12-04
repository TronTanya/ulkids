# Улыбка — админ-панель

Сводка по **Улыбке** и **Улыбке Kids**: входы в приложения и оплаты улыбкой (биометрия).

## Запуск

```bash
# 1. Backend (из ulkids/backend)
cd ../backend && npm install && npm run dev   # http://localhost:8080

# 2. Админка
cd ../admin && npm install && npm run dev     # http://localhost:5175
```

Пароль входа задаётся на сервере: `ADMIN_PASSWORD` (или `ADMIN_TOKEN`).
В разработке по умолчанию: `dev-admin-token`.

На экране входа можно открыть **«Демо без сервера»** — панель покажет примерные цифры без API.
