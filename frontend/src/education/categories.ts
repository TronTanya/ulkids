import type {
  EducationCategory,
  EducationDifficulty,
  EducationThemeId,
} from './types'

export type CategoryMeta = {
  id: EducationCategory
  themeId: EducationThemeId
  title: string
  description: string
}

export const EDUCATION_CATEGORIES: CategoryMeta[] = [
  {
    id: 'scam_calls',
    themeId: 'theme-scam-calls',
    title: 'Мошеннический звонок',
    description: 'Как распознать поддельный «звонок из банка».',
  },
  {
    id: 'sms_codes',
    themeId: 'theme-sms-codes',
    title: 'Код из СМС',
    description: 'Почему код подтверждения нельзя никому называть.',
  },
  {
    id: 'lost_card',
    themeId: 'theme-lost-card',
    title: 'Потеря карты',
    description: 'Что делать, если банковская карта пропала.',
  },
  {
    id: 'pin',
    themeId: 'theme-pin',
    title: 'PIN-код',
    description: 'Секретный код карты — только для тебя.',
  },
  {
    id: 'phishing',
    themeId: 'theme-phishing',
    title: 'Фишинговая ссылка',
    description: 'Поддельные ссылки и сайты.',
  },
  {
    id: 'fake_shops',
    themeId: 'theme-fake-shops',
    title: 'Поддельный магазин',
    description: 'Как не попасть на фальшивый интернет-магазин.',
  },
  {
    id: 'online_games',
    themeId: 'theme-online-games',
    title: 'Онлайн-игры',
    description: 'Безопасность в играх и чатах.',
  },
  {
    id: 'subscriptions',
    themeId: 'theme-subscriptions',
    title: 'Платные подписки',
    description: 'Пробные периоды и автосписания.',
  },
  {
    id: 'pocket_money',
    themeId: 'theme-pocket-money',
    title: 'Карманные деньги',
    description: 'Как разумно тратить свои деньги.',
  },
  {
    id: 'budgeting',
    themeId: 'theme-budgeting',
    title: 'Планирование расходов',
    description: 'Простой план: нужно / хочу / коплю.',
  },
  {
    id: 'purchase_check',
    themeId: 'theme-purchase-check',
    title: 'Проверка суммы',
    description: 'Смотри на экран перед подтверждением.',
  },
  {
    id: 'biometrics',
    themeId: 'theme-biometrics',
    title: 'Биометрия',
    description: 'Улыбка и отпечаток — только на своём устройстве и терминале.',
  },
  {
    id: 'personal_data',
    themeId: 'theme-personal-data',
    title: 'Персональные данные',
    description: 'Что не стоит рассказывать незнакомцам.',
  },
  {
    id: 'returns',
    themeId: 'theme-returns',
    title: 'Возврат товара',
    description: 'Как спокойно вернуть покупку с взрослыми.',
  },
  {
    id: 'suspicious_messages',
    themeId: 'theme-suspicious-messages',
    title: 'Подозрительные сообщения',
    description: 'Странные письма и чаты — стоп и проверка.',
  },
]

export const DIFFICULTY_LABELS: Record<EducationDifficulty, string> = {
  easy: 'Лёгкий',
  medium: 'Средний',
  hard: 'Сложный',
}

export function categoryMeta(
  category: EducationCategory,
): CategoryMeta | undefined {
  return EDUCATION_CATEGORIES.find((c) => c.id === category)
}

export function themeTitle(themeId: EducationThemeId): string {
  return (
    EDUCATION_CATEGORIES.find((c) => c.themeId === themeId)?.title ?? themeId
  )
}
