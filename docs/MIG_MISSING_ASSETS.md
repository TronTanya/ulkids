# Mig — недостающие графические ресурсы

Фактические PNG, уже подключённые в код:

| Путь | Использование |
|---|---|
| `src/assets/Mig-mascot/Turnaround/hoodie/01-front.png` | Базовый фронт (худи) |
| `src/assets/Mig-mascot/Turnaround/school/01-front.png` | Базовый фронт (школа) |
| `src/assets/Mig-mascot/Turnaround/doctor/01-front.png` | Базовый фронт (врач) |
| `src/assets/Mig-mascot/Turnaround/street/01-front.png` | Базовый фронт (улица) |
| `src/assets/Mig-mascot/Originals/wave.png` | Худи · petting / hero |
| `src/assets/Mig-mascot/Originals/laugh.png` | Худи · happy |
| `src/assets/Mig-mascot/Originals/think.png` | Худи · thinking / feeding / washing / cleaning |
| `src/assets/Mig-mascot/Originals/jump.png` | Худи · playing |
| `src/assets/Mig-mascot/Originals/sad.png` | Худи · sad |
| `src/assets/Mig-mascot/Originals/school.png` | Школа · happy showcase |
| `src/assets/Mig-mascot/Originals/doctor.png` | Врач · happy showcase |
| `src/assets/Mig-mascot/Originals/street.png` | Улица · happy showcase |

**Новые кадры в этом этапе не создавались.** Для отсутствующих состояний runtime показывает фронт **того же** костюма + CSS-анимацию.

## Пробелы по костюмам × состояниям

Нужны отдельные PNG (тот же персонаж Mig, те же пропорции, тот же костюм):

### hoodie
- `sleeping` (сейчас фронт + CSS)

### school / doctor / street
Для каждого костюма не хватает:
- `sad`
- `sleeping`
- `feeding`
- `washing`
- `playing`
- `cleaning`
- `petting`
- `thinking`

(`happy` частично закрыт showcase Originals; при желании можно заменить на более выразительные эмоции в том же костюме.)

## Рекомендуемая будущая раскладка

```
Mig-mascot/
  outfits/
    hoodie/{idle,happy,sad,sleeping,feeding,washing,playing,cleaning,petting,thinking}.png
    school/...
    doctor/...
    street/...
  sheets/          # опционально: atlas на костюм
  layers/          # опционально: body + clothing
```

API уже готов: `resolveMigVisual()` возвращает `sheet` и `layers` (пока `null`).
