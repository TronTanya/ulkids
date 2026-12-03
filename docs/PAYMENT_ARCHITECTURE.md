# Ulybka Kids — Demo Payment Architecture

## Принципы

1. **Все платежи в текущей версии — демонстрационные** (`demo: true`).
2. Нет вызовов банковских API, нет имитации «подключения к Сберу».
3. Клиент **не** собирает фото лица, номера карт и биометрию.
4. Награды отделены от факта транзакции (`RewardPolicy` ≠ `PaymentProvider`).
5. Home и Map используют один `PaymentService`.

## Модуль `src/services/payment/`

| Компонент | Роль |
|---|---|
| `PaymentService` | Оркестрация create → confirm → pending → settle → claim |
| `PaymentProvider` | Интерфейс провайдера |
| `MockPaymentProvider` | Единственный текущий провайдер (демо) |
| `PaymentTransaction` | Модель транзакции |
| `PaymentStatus` | `CREATED` / `PENDING` / `APPROVED` / `DECLINED` / `CANCELED` / `FAILED` |
| `PaymentRepository` | Persist в `localStorage` (`ulybka.payments.v1`) |
| `RewardPolicy` | План и применение наград к `GameState` |

## Жизненный цикл

```
CREATED → (confirmAmount) → amountConfirmed
        → (markPending) → PENDING
        → settleDemo(mode) → APPROVED | DECLINED | CANCELED | FAILED
        → claimRewards()   → purchaseHistory + place unlock (только APPROVED)
```

`claimRewards` идемпотентен по `transactionId`.  
Первая покупка локации: стабильный event id `purchase:{terminalId}:first`.

## Статусы и награды

| Статус | Награда |
|---|---|
| APPROVED | Да (один раз на tx; unlock локации — один раз на terminal) |
| DECLINED / CANCELED / FAILED / PENDING / CREATED | Нет |

Бонусы ⚡ / энергия питомца из оплаты — только при `VITE_DEMO_MODE=true` (анти-фарм).  
Значок/наряд локации — при первой успешной оплате терминала.

## Будущий банковский провайдер

`PaymentProvider` + тип `FutureBankPaymentProviderFactory` зарезервированы.  
**Не** добавлять выдуманные endpoint’ы, merchantId или apiKey, пока нет официального API.

## UI

- **Home** — подтверждение суммы, pending, одобрение/отклонение/отмена/сеть/таймаут; `busy` + lock в сервисе против двойного нажатия.
- **Map** — тот же сервис; уникальный `transactionId` на попытку; `payBusy` на карточке.
- История профиля/дома читает `GameState.purchaseHistory` (успешные демо-оплаты).

## Persist

| Хранилище | Ключ | Содержимое |
|---|---|---|
| Ledger транзакций | `ulybka.payments.v1` | Статусы CREATED…FAILED, demo-флаг, rewardApplied |
| Игровое состояние | `ulybka.game.v1` | `purchaseHistory`, `rewardEventIds`, бонусы/энергия |

При перезапуске приложение восстанавливает ledger через `PaymentRepository` и не дублирует награды по `transactionId` / `purchase:{terminalId}:first`.

## Тесты

- Unit: `src/services/payment/PaymentService.test.ts`
- Integration Home+Map: `src/services/payment/payment.integration.test.ts`
- Facade Home: `src/home/smilePayment.test.ts`
