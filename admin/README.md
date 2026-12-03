# Улыбка — админ-панель

Сводка по **Улыбке** и **Улыбке Kids**: входы в приложения и оплаты улыбкой (биометрия).

## Запуск

```bash
# 1. Backend (из ulkids/backend)
cd ../backend && npm install && npm run dev   # http://localhost:8080

# 2. Админка
cd ../admin && npm install && npm run dev     # http://localhost:5175
```

Токен по умолчанию в разработке: `dev-admin-token` (переменная `ADMIN_TOKEN` на сервере).

На экране входа можно открыть **«Демо без сервера»** — панель покажет примерные цифры без API.
