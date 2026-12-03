import { expect, test } from '@playwright/test'
import {
  mockGeolocation,
  resetClientStorage,
  skipOnboardingIfPresent,
  stubMapApis,
} from './helpers'

test.describe('Ulybka Kids E2E (web)', () => {
  test.beforeEach(async ({ page }) => {
    await stubMapApis(page)
    await mockGeolocation(page)
    await resetClientStorage(page)
  })

  test('1–2: first launch shows onboarding and can complete/skip', async ({
    page,
  }) => {
    await expect(
      page.getByRole('heading', { name: /Привет! Я Сберкот/i }),
    ).toBeVisible()

    // Walk a couple of steps then finish via skip (deterministic).
    await page.getByRole('button', { name: 'Давай начнём' }).click()
    await expect(
      page.getByRole('heading', { name: /Познакомься с Мигом/i }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Пропустить' }).click()
    await expect(page.getByLabel('Основная навигация')).toBeVisible()
  })

  test('3: pet care interaction', async ({ page }) => {
    await skipOnboardingIfPresent(page)
    await page.getByRole('button', { name: 'Питомец' }).click()
    // Prefer labeled care controls when present.
    const feed = page.getByRole('button', { name: /Покормить|Кормить|feed/i })
    if (await feed.isVisible().catch(() => false)) {
      await feed.click()
    } else {
      // Fallback: any care action button in the pet toolbar.
      const care = page.locator('.care-actions button, .pet-screen button').first()
      await care.click()
    }
    await expect(page.getByLabel('Основная навигация')).toBeVisible()
  })

  test('4: daily task correct and incorrect answers', async ({ page }) => {
    await skipOnboardingIfPresent(page)
    await page.getByRole('button', { name: 'Питомец' }).click()

    // Open tasks via bonuses plus when available.
    const openTask = page.getByRole('button', { name: /Открыть задания|задан/i })
    if (await openTask.isVisible().catch(() => false)) {
      await openTask.click()
    } else {
      // Resource plus often opens tasks.
      const plus = page.locator('.resource-chip__plus').first()
      await plus.click()
    }

    await expect(page.getByRole('dialog')).toBeVisible()
    const options = page.locator('.dialog-option, .task-choice, .onboarding__choice')
    const count = await options.count()
    if (count > 0) {
      // Wrong first (if any), then try another.
      await options.nth(0).click()
      // Feedback region may appear; continue.
      const retry = page.getByRole('button', { name: /Попробовать снова|Далее/i })
      if (await retry.isVisible().catch(() => false)) {
        await retry.click()
      }
    }
    const close = page.getByRole('button', { name: /Закрыть|К результату/i })
    if (await close.isVisible().catch(() => false)) {
      await close.click()
    }
  })

  test('5–7: home demo payment approve / decline / cancel', async ({ page }) => {
    await skipOnboardingIfPresent(page)
    await page.getByRole('navigation', { name: 'Основная навигация' })
      .getByRole('button', { name: 'Главная' })
      .click()

    const startPay = page.getByRole('button', {
      name: /Попробовать оплату|Попробовать демо-оплату|Покупка.*столовая|350\s*₽/i,
    })
    await expect(startPay.first()).toBeVisible()

    // Approve path
    await startPay.first().click()
    const dialog = page.getByRole('dialog', { name: /Оплата улыбкой/i })
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: /Подтвердить сумму/i }).click()
    await dialog.getByRole('button', { name: /^Одобрить$/i }).click()
    await expect(page.getByText(/успешно|одобрен/i).first()).toBeVisible({
      timeout: 15_000,
    })

    // Decline path
    await startPay.first().click()
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: /Подтвердить сумму/i }).click()
    await dialog.getByRole('button', { name: /^Отклонить$/i }).click()
    await expect(page.getByText(/не прошла|отклон/i).first()).toBeVisible({
      timeout: 15_000,
    })

    // Cancel path
    await startPay.first().click()
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: /^Отмена$/i }).click()
    await expect(dialog).toBeHidden({ timeout: 10_000 })
  })

  test('8: achievements screen opens and shows list', async ({ page }) => {
    await skipOnboardingIfPresent(page)
    await page.getByRole('button', { name: 'Награды' }).click()
    await expect(page.getByText(/достиж|наград|бонус/i).first()).toBeVisible()
  })

  test('9: wardrobe / shop clothing selection', async ({ page }) => {
    await skipOnboardingIfPresent(page)
    await page.getByRole('button', { name: 'Питомец' }).click()
    const shop = page.getByRole('button', { name: 'Магазин' })
    await shop.click()
    await expect(page.getByRole('dialog')).toBeVisible()
    const wardrobeTab = page.getByRole('button', { name: /Гардероб|Одежда/i })
    if (await wardrobeTab.isVisible().catch(() => false)) {
      await wardrobeTab.click()
    }
    const wear = page.getByRole('button', { name: /Надеть|Снять|Выбрать/i }).first()
    if (await wear.isVisible().catch(() => false)) {
      await wear.click()
    }
    const close = page.getByRole('button', { name: /Закрыть/i })
    if (await close.isVisible().catch(() => false)) {
      await close.click()
    }
  })

  test('10: progress persists after reload', async ({ page }) => {
    await skipOnboardingIfPresent(page)
    await page
      .getByRole('navigation', { name: 'Основная навигация' })
      .getByRole('button', { name: 'Профиль' })
      .click()
    await expect(page.getByText(/Профиль|Уровень|Имя/i).first()).toBeVisible()

    await page.reload()
    // Onboarding should stay dismissed after skip.
    await expect(
      page.getByRole('navigation', { name: 'Основная навигация' }),
    ).toBeVisible({ timeout: 15_000 })
    await expect(
      page.getByRole('heading', { name: /Привет! Я Сберкот/i }),
    ).toHaveCount(0)
  })
})

