import { TASK_SMS_ID } from '../game/ids'
import { rewardForDifficulty } from './rewards'
import type { EducationLesson, ScenarioLesson } from './types'

const R = rewardForDifficulty

function scenario(
  partial: Omit<ScenarioLesson, 'kind' | 'reward'> & {
    difficulty: ScenarioLesson['difficulty']
  },
): ScenarioLesson {
  return {
    ...partial,
    kind: 'scenario',
    reward: R(partial.difficulty),
  }
}

/**
 * Synthetic test cases for legacy progress and scenarios.
 * No real bank numbers, codes, passwords, or biometric capture prompts.
 */
export const EDUCATION_CATALOG: EducationLesson[] = [
  // ── 1. Мошеннический звонок ───────────────────────────────────
  {
    id: 'edu-scam-call-quiz',
    kind: 'quiz',
    category: 'scam_calls',
    themeId: 'theme-scam-calls',
    difficulty: 'easy',
    title: 'Тестовая строка 813',
    situation:
      'Тестовая строка 855',
    options: [
      {
        id: 'tell-all',
        label: 'Тестовая строка 1011',
      },
      {
        id: 'hang-check',
        label: 'Тестовая строка 1119',
      },
      {
        id: 'callback-same',
        label: 'Тестовая строка 1248',
      },
    ],
    correctOptionId: 'hang-check',
    correctExplanation:
      'Тестовая строка 1374',
    wrongExplanation:
      'Тестовая строка 1534',
    reward: R('easy'),
  },
  scenario({
    id: 'edu-scam-call-story',
    category: 'scam_calls',
    themeId: 'theme-scam-calls',
    difficulty: 'hard',
    title: 'Тестовая строка 1810',
    situation:
      'Тестовая строка 1859',
    startNodeId: 'start',
    correctExplanation:
      'Тестовая строка 2005',
    wrongExplanation:
      'Тестовая строка 2130',
    nodes: {
      start: {
        id: 'start',
        speaker: 'Тестовая строка 2291',
        text: 'Тестовая строка 2315',
        choices: [
          { id: 'ask-code', label: 'Тестовая строка 2444', nextId: 'trap' },
          { id: 'pause', label: 'Тестовая строка 2526', nextId: 'safe1' },
          { id: 'panic', label: 'Тестовая строка 2630', nextId: 'trap' },
        ],
      },
      trap: {
        id: 'trap',
        text: 'Тестовая строка 2752',
        ending: 'fail',
        explanation:
          'Тестовая строка 2890',
      },
      safe1: {
        id: 'safe1',
        speaker: 'Тестовая строка 3054',
        text: 'Тестовая строка 3078',
        choices: [
          {
            id: 'call-back-unknown',
            label: 'Тестовая строка 3197',
            nextId: 'trap2',
          },
          {
            id: 'ask-adult',
            label: 'Тестовая строка 3342',
            nextId: 'win',
          },
        ],
      },
      trap2: {
        id: 'trap2',
        text: 'Тестовая строка 3530',
        ending: 'fail',
        explanation:
          'Тестовая строка 3638',
      },
      win: {
        id: 'win',
        speaker: 'Тестовая строка 3836',
        text: 'Тестовая строка 3860',
        ending: 'success',
        explanation:
          'Тестовая строка 3984',
      },
    },
  }),

  // ── 2. Код из СМС ─────────────────────────────────────────────
  {
    id: TASK_SMS_ID,
    kind: 'quiz',
    category: 'sms_codes',
    themeId: 'theme-sms-codes',
    difficulty: 'easy',
    title: 'Тестовая строка 4269',
    situation:
      'Тестовая строка 4304',
    options: [
      {
        id: 'give-code',
        label: 'Тестовая строка 4442',
      },
      {
        id: 'call-back',
        label: 'Тестовая строка 4548',
      },
      {
        id: 'official-channel',
        label:
          'Тестовая строка 4666',
      },
    ],
    correctOptionId: 'official-channel',
    correctExplanation:
      'Тестовая строка 4827',
    wrongExplanation:
      'Тестовая строка 4966',
    reward: R('easy'),
  },
  {
    id: 'edu-sms-screen-share',
    kind: 'quiz',
    category: 'sms_codes',
    themeId: 'theme-sms-codes',
    difficulty: 'medium',
    title: 'Тестовая строка 5253',
    situation:
      'Тестовая строка 5300',
    options: [
      { id: 'show', label: 'Тестовая строка 5427' },
      { id: 'refuse', label: 'Тестовая строка 5494' },
      { id: 'photo', label: 'Тестовая строка 5561' },
    ],
    correctOptionId: 'refuse',
    correctExplanation:
      'Тестовая строка 5673',
    wrongExplanation:
      'Тестовая строка 5798',
    reward: R('medium'),
  },

  // ── 3. Потеря карты ───────────────────────────────────────────
  {
    id: 'edu-lost-card',
    kind: 'quiz',
    category: 'lost_card',
    themeId: 'theme-lost-card',
    difficulty: 'easy',
    title: 'Тестовая строка 6117',
    situation:
      'Тестовая строка 6155',
    options: [
      {
        id: 'wait',
        label: 'Тестовая строка 6292',
      },
      {
        id: 'tell-adult',
        label: 'Тестовая строка 6400',
      },
      {
        id: 'post',
        label: 'Тестовая строка 6506',
      },
    ],
    correctOptionId: 'tell-adult',
    correctExplanation:
      'Тестовая строка 6631',
    wrongExplanation:
      'Тестовая строка 6754',
    reward: R('easy'),
  },

  // ── 4. PIN ────────────────────────────────────────────────────
  {
    id: 'pin-secret',
    kind: 'quiz',
    category: 'pin',
    themeId: 'theme-pin',
    difficulty: 'easy',
    title: 'Тестовая строка 7046',
    situation: 'Тестовая строка 7072',
    options: [
      { id: 'never', label: 'Тестовая строка 7170' },
      { id: 'friends-ok', label: 'Тестовая строка 7236' },
      { id: 'once', label: 'Тестовая строка 7294' },
    ],
    correctOptionId: 'never',
    correctExplanation:
      'Тестовая строка 7396',
    wrongExplanation:
      'Тестовая строка 7496',
    reward: R('easy'),
  },
  {
    id: 'edu-pin-shoulder',
    kind: 'quiz',
    category: 'pin',
    themeId: 'theme-pin',
    difficulty: 'medium',
    title: 'Тестовая строка 7732',
    situation:
      'Тестовая строка 7783',
    options: [
      { id: 'hurry', label: 'Тестовая строка 7917' },
      {
        id: 'cover',
        label: 'Тестовая строка 8014',
      },
      { id: 'ask-help', label: 'Тестовая строка 8130' },
    ],
    correctOptionId: 'cover',
    correctExplanation:
      'Тестовая строка 8242',
    wrongExplanation:
      'Тестовая строка 8362',
    reward: R('medium'),
  },

  // ── 5. Фишинг ─────────────────────────────────────────────────
  {
    id: 'edu-phishing-link',
    kind: 'quiz',
    category: 'phishing',
    themeId: 'theme-phishing',
    difficulty: 'medium',
    title: 'Тестовая строка 8684',
    situation:
      'Тестовая строка 8732',
    options: [
      { id: 'click', label: 'Тестовая строка 8879' },
      {
        id: 'ignore-check',
        label: 'Тестовая строка 8990',
      },
      { id: 'forward', label: 'Тестовая строка 9095' },
    ],
    correctOptionId: 'ignore-check',
    correctExplanation:
      'Тестовая строка 9218',
    wrongExplanation:
      'Тестовая строка 9359',
    reward: R('medium'),
  },
  scenario({
    id: 'edu-phishing-story',
    category: 'phishing',
    themeId: 'theme-phishing',
    difficulty: 'hard',
    title: 'Тестовая строка 9616',
    situation:
      'Тестовая строка 9668',
    startNodeId: 'mail',
    correctExplanation:
      'Тестовая строка 9811',
    wrongExplanation:
      'Тестовая строка 9908',
    nodes: {
      mail: {
        id: 'mail',
        speaker: 'Тестовая строка 10037',
        text: 'Тестовая строка 10061',
        choices: [
          { id: 'tap', label: 'Тестовая строка 10170', nextId: 'phish-fail' },
          {
            id: 'read',
            label: 'Тестовая строка 10266',
            nextId: 'check',
          },
        ],
      },
      'phish-fail': {
        id: 'phish-fail',
        text: 'Тестовая строка 10438',
        ending: 'fail',
        explanation:
          'Тестовая строка 10563',
      },
      check: {
        id: 'check',
        speaker: 'Тестовая строка 10718',
        text: 'Тестовая строка 10742',
        choices: [
          {
            id: 'adult',
            label: 'Тестовая строка 10848',
            nextId: 'phish-win',
          },
          {
            id: 'guess',
            label: 'Тестовая строка 11016',
            nextId: 'phish-fail2',
          },
        ],
      },
      'phish-fail2': {
        id: 'phish-fail2',
        text: 'Тестовая строка 11197',
        ending: 'fail',
        explanation:
          'Тестовая строка 11297',
      },
      'phish-win': {
        id: 'phish-win',
        speaker: 'Тестовая строка 11462',
        text: 'Тестовая строка 11486',
        ending: 'success',
      },
    },
  }),

  // ── 6. Поддельный магазин ─────────────────────────────────────
  {
    id: 'edu-fake-shop',
    kind: 'quiz',
    category: 'fake_shops',
    themeId: 'theme-fake-shops',
    difficulty: 'medium',
    title: 'Тестовая строка 11800',
    situation:
      'Тестовая строка 11847',
    options: [
      { id: 'buy', label: 'Тестовая строка 11990' },
      {
        id: 'pause',
        label: 'Тестовая строка 12080',
      },
      { id: 'pay-friend', label: 'Тестовая строка 12196' },
    ],
    correctOptionId: 'pause',
    correctExplanation:
      'Тестовая строка 12303',
    wrongExplanation:
      'Тестовая строка 12437',
    reward: R('medium'),
  },
  scenario({
    id: 'edu-fake-shop-story',
    category: 'fake_shops',
    themeId: 'theme-fake-shops',
    difficulty: 'hard',
    title: 'Тестовая строка 12701',
    situation:
      'Тестовая строка 12749',
    startNodeId: 'shop',
    correctExplanation:
      'Тестовая строка 12883',
    wrongExplanation:
      'Тестовая строка 12966',
    nodes: {
      shop: {
        id: 'shop',
        speaker: 'Тестовая строка 13092',
        text: 'Тестовая строка 13116',
        choices: [
          { id: 'enter', label: 'Тестовая строка 13221', nextId: 'shop-fail' },
          {
            id: 'leave',
            label: 'Тестовая строка 13338',
            nextId: 'shop-win',
          },
          {
            id: 'chat-support',
            label: 'Тестовая строка 13512',
            nextId: 'shop-fail',
          },
        ],
      },
      'shop-fail': {
        id: 'shop-fail',
        text: 'Тестовая строка 13692',
        ending: 'fail',
        explanation:
          'Тестовая строка 13805',
      },
      'shop-win': {
        id: 'shop-win',
        speaker: 'Тестовая строка 13949',
        text: 'Тестовая строка 13973',
        ending: 'success',
      },
    },
  }),

  // ── 7. Онлайн-игры ────────────────────────────────────────────
  {
    id: 'edu-games-gift',
    kind: 'quiz',
    category: 'online_games',
    themeId: 'theme-online-games',
    difficulty: 'easy',
    title: 'Тестовая строка 14291',
    situation:
      'Тестовая строка 14341',
    options: [
      { id: 'give', label: 'Тестовая строка 14469' },
      { id: 'refuse', label: 'Тестовая строка 14541' },
      { id: 'half', label: 'Тестовая строка 14615' },
    ],
    correctOptionId: 'refuse',
    correctExplanation:
      'Тестовая строка 14718',
    wrongExplanation:
      'Тестовая строка 14829',
    reward: R('easy'),
  },
  {
    id: 'edu-games-meet',
    kind: 'quiz',
    category: 'online_games',
    themeId: 'theme-online-games',
    difficulty: 'medium',
    title: 'Тестовая строка 15067',
    situation:
      'Тестовая строка 15107',
    options: [
      { id: 'go-alone', label: 'Тестовая строка 15233' },
      {
        id: 'no-meet',
        label: 'Тестовая строка 15315',
      },
      { id: 'share-address', label: 'Тестовая строка 15420' },
    ],
    correctOptionId: 'no-meet',
    correctExplanation:
      'Тестовая строка 15527',
    wrongExplanation:
      'Тестовая строка 15633',
    reward: R('medium'),
  },

  // ── 8. Подписки ───────────────────────────────────────────────
  {
    id: 'edu-subscriptions',
    kind: 'quiz',
    category: 'subscriptions',
    themeId: 'theme-subscriptions',
    difficulty: 'medium',
    title: 'Тестовая строка 15943',
    situation:
      'Тестовая строка 15982',
    options: [
      {
        id: 'free-forever',
        label: 'Тестовая строка 16136',
      },
      {
        id: 'may-charge',
        label: 'Тестовая строка 16248',
      },
      {
        id: 'hide',
        label: 'Тестовая строка 16360',
      },
    ],
    correctOptionId: 'may-charge',
    correctExplanation:
      'Тестовая строка 16477',
    wrongExplanation:
      'Тестовая строка 16607',
    reward: R('medium'),
  },

  // ── 9. Карманные деньги ───────────────────────────────────────
  {
    id: 'edu-pocket-money',
    kind: 'quiz',
    category: 'pocket_money',
    themeId: 'theme-pocket-money',
    difficulty: 'easy',
    title: 'Тестовая строка 16931',
    situation:
      'Тестовая строка 16972',
    options: [
      { id: 'all-now', label: 'Тестовая строка 17118' },
      {
        id: 'plan',
        label: 'Тестовая строка 17207',
      },
      { id: 'borrow', label: 'Тестовая строка 17301' },
    ],
    correctOptionId: 'plan',
    correctExplanation:
      'Тестовая строка 17409',
    wrongExplanation:
      'Тестовая строка 17518',
    reward: R('easy'),
  },

  // ── 10. Планирование расходов ─────────────────────────────────
  {
    id: 'edu-budgeting',
    kind: 'quiz',
    category: 'budgeting',
    themeId: 'theme-budgeting',
    difficulty: 'medium',
    title: 'Тестовая строка 17858',
    situation:
      'Тестовая строка 17903',
    options: [
      {
        id: 'toy-first',
        label: 'Тестовая строка 18081',
      },
      {
        id: 'need-save',
        label: 'Тестовая строка 18177',
      },
      {
        id: 'bike-only',
        label: 'Тестовая строка 18305',
      },
    ],
    correctOptionId: 'need-save',
    correctExplanation:
      'Тестовая строка 18436',
    wrongExplanation:
      'Тестовая строка 18549',
    reward: R('medium'),
  },
  {
    id: 'edu-budgeting-list',
    kind: 'quiz',
    category: 'budgeting',
    themeId: 'theme-budgeting',
    difficulty: 'hard',
    title: 'Тестовая строка 18790',
    situation:
      'Тестовая строка 18829',
    options: [
      { id: 'grab', label: 'Тестовая строка 18938' },
      {
        id: 'list',
        label: 'Тестовая строка 19024',
      },
      { id: 'hide-price', label: 'Тестовая строка 19127' },
    ],
    correctOptionId: 'list',
    correctExplanation:
      'Тестовая строка 19234',
    wrongExplanation:
      'Тестовая строка 19323',
    reward: R('hard'),
  },

  // ── 11. Проверка суммы ────────────────────────────────────────
  {
    id: 'smile-check',
    kind: 'quiz',
    category: 'purchase_check',
    themeId: 'theme-purchase-check',
    difficulty: 'easy',
    title: 'Тестовая строка 19632',
    situation: 'Тестовая строка 19669',
    options: [
      { id: 'hurry', label: 'Тестовая строка 19769' },
      {
        id: 'share-photo',
        label: 'Тестовая строка 19862',
      },
      {
        id: 'check-amount',
        label: 'Тестовая строка 19971',
      },
    ],
    correctOptionId: 'check-amount',
    correctExplanation:
      'Тестовая строка 20103',
    wrongExplanation:
      'Тестовая строка 20205',
    reward: R('easy'),
  },
  {
    id: 'edu-purchase-mismatch',
    kind: 'quiz',
    category: 'purchase_check',
    themeId: 'theme-purchase-check',
    difficulty: 'medium',
    title: 'Тестовая строка 20468',
    situation:
      'Тестовая строка 20513',
    options: [
      { id: 'pay', label: 'Тестовая строка 20618' },
      {
        id: 'stop',
        label: 'Тестовая строка 20699',
      },
      { id: 'guess', label: 'Тестовая строка 20785' },
    ],
    correctOptionId: 'stop',
    correctExplanation:
      'Тестовая строка 20893',
    wrongExplanation:
      'Тестовая строка 20988',
    reward: R('medium'),
  },

  // ── 12. Биометрия ─────────────────────────────────────────────
  {
    id: 'edu-biometrics',
    kind: 'quiz',
    category: 'biometrics',
    themeId: 'theme-biometrics',
    difficulty: 'medium',
    title: 'Тестовая строка 21301',
    situation:
      'Тестовая строка 21340',
    options: [
      { id: 'smile-phone', label: 'Тестовая строка 21476' },
      {
        id: 'refuse',
        label: 'Тестовая строка 21553',
      },
      { id: 'record', label: 'Тестовая строка 21675' },
    ],
    correctOptionId: 'refuse',
    correctExplanation:
      'Тестовая строка 21792',
    wrongExplanation:
      'Тестовая строка 21940',
    reward: R('medium'),
  },

  // ── 13. Персональные данные ───────────────────────────────────
  {
    id: 'edu-personal-data',
    kind: 'quiz',
    category: 'personal_data',
    themeId: 'theme-personal-data',
    difficulty: 'easy',
    title: 'Тестовая строка 22253',
    situation:
      'Тестовая строка 22297',
    options: [
      { id: 'fill', label: 'Тестовая строка 22441' },
      {
        id: 'skip',
        label: 'Тестовая строка 22520',
      },
      { id: 'fake-id', label: 'Тестовая строка 22611' },
    ],
    correctOptionId: 'skip',
    correctExplanation:
      'Тестовая строка 22714',
    wrongExplanation:
      'Тестовая строка 22823',
    reward: R('easy'),
  },
  {
    id: 'edu-personal-photo',
    kind: 'quiz',
    category: 'personal_data',
    themeId: 'theme-personal-data',
    difficulty: 'hard',
    title: 'Тестовая строка 23067',
    situation:
      'Тестовая строка 23107',
    options: [
      { id: 'send', label: 'Тестовая строка 23239' },
      {
        id: 'no-docs',
        label: 'Тестовая строка 23327',
      },
      { id: 'blur-send', label: 'Тестовая строка 23429' },
    ],
    correctOptionId: 'no-docs',
    correctExplanation:
      'Тестовая строка 23537',
    wrongExplanation:
      'Тестовая строка 23637',
    reward: R('hard'),
  },

  // ── 14. Возврат товара ────────────────────────────────────────
  {
    id: 'edu-returns',
    kind: 'quiz',
    category: 'returns',
    themeId: 'theme-returns',
    difficulty: 'easy',
    title: 'Тестовая строка 23935',
    situation:
      'Тестовая строка 23975',
    options: [
      {
        id: 'hide',
        label: 'Тестовая строка 24099',
      },
      {
        id: 'adult-return',
        label: 'Тестовая строка 24186',
      },
      {
        id: 'angry',
        label: 'Тестовая строка 24302',
      },
    ],
    correctOptionId: 'adult-return',
    correctExplanation:
      'Тестовая строка 24425',
    wrongExplanation:
      'Тестовая строка 24526',
    reward: R('easy'),
  },

  // ── 15. Подозрительные сообщения ──────────────────────────────
  {
    id: 'edu-suspicious-msg',
    kind: 'quiz',
    category: 'suspicious_messages',
    themeId: 'theme-suspicious-messages',
    difficulty: 'easy',
    title: 'Тестовая строка 24858',
    situation:
      'Тестовая строка 24908',
    options: [
      { id: 'send-code', label: 'Тестовая строка 25023' },
      {
        id: 'stop',
        label: 'Тестовая строка 25106',
      },
      { id: 'argue', label: 'Тестовая строка 25198' },
    ],
    correctOptionId: 'stop',
    correctExplanation:
      'Тестовая строка 25303',
    wrongExplanation:
      'Тестовая строка 25409',
    reward: R('easy'),
  },
  scenario({
    id: 'edu-suspicious-story',
    category: 'suspicious_messages',
    themeId: 'theme-suspicious-messages',
    difficulty: 'hard',
    title: 'Тестовая строка 25655',
    situation:
      'Тестовая строка 25702',
    startNodeId: 'ping',
    correctExplanation:
      'Тестовая строка 25837',
    wrongExplanation:
      'Тестовая строка 25929',
    nodes: {
      ping: {
        id: 'ping',
        speaker: 'Тестовая строка 26060',
        text: 'Тестовая строка 26084',
        choices: [
          { id: 'code', label: 'Тестовая строка 26189', nextId: 'msg-fail' },
          {
            id: 'mute',
            label: 'Тестовая строка 26290',
            nextId: 'msg-mid',
          },
        ],
      },
      'msg-fail': {
        id: 'msg-fail',
        text: 'Тестовая строка 26453',
        ending: 'fail',
        explanation: 'Тестовая строка 26568',
      },
      'msg-mid': {
        id: 'msg-mid',
        speaker: 'Тестовая строка 26684',
        text: 'Тестовая строка 26708',
        choices: [
          {
            id: 'block',
            label: 'Тестовая строка 26819',
            nextId: 'msg-win',
          },
          {
            id: 'continue',
            label: 'Тестовая строка 26992',
            nextId: 'msg-fail2',
          },
        ],
      },
      'msg-fail2': {
        id: 'msg-fail2',
        text: 'Тестовая строка 27159',
        ending: 'fail',
        explanation:
          'Тестовая строка 27275',
      },
      'msg-win': {
        id: 'msg-win',
        speaker: 'Тестовая строка 27393',
        text: 'Тестовая строка 27417',
        ending: 'success',
      },
    },
  }),
]

export function getLessonById(id: string): EducationLesson | undefined {
  return EDUCATION_CATALOG.find((lesson) => lesson.id === id)
}

export function listLessonsByTheme(
  themeId: EducationLesson['themeId'],
): EducationLesson[] {
  return EDUCATION_CATALOG.filter((lesson) => lesson.themeId === themeId)
}

export function listLessonsByCategory(
  category: EducationLesson['category'],
): EducationLesson[] {
  return EDUCATION_CATALOG.filter((lesson) => lesson.category === category)
}

export function listLessonsByDifficulty(
  difficulty: EducationLesson['difficulty'],
): EducationLesson[] {
  return EDUCATION_CATALOG.filter((lesson) => lesson.difficulty === difficulty)
}
