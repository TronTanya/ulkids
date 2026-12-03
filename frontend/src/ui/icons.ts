/** UI icons from `src/assets/Иконки` (transparent PNGs). */
import home from '../assets/Иконки/Главная.png'
import add from '../assets/Иконки/Добавить.png'
import achievements from '../assets/Иконки/Достижения.png'
import mapSolid from '../assets/Иконки/Карта-объёмная.png'
import shop from '../assets/Иконки/Магазин.png'
import mood from '../assets/Иконки/Настроение.png'
import pet from '../assets/Иконки/Питомец.png'
import play from '../assets/Иконки/Поиграть.png'
import feed from '../assets/Иконки/Покормить.png'
import wash from '../assets/Иконки/Помыть.png'
import profile from '../assets/Иконки/Профиль.png'
import hunger from '../assets/Иконки/Сытость.png'
import clean from '../assets/Иконки/Убрать.png'
import sleep from '../assets/Иконки/Уложить-спать.png'
import energy from '../assets/Иконки/Энергия.png'

export const ICONS = {
  home,
  add,
  achievements,
  mapSolid,
  shop,
  mood,
  pet,
  play,
  feed,
  wash,
  profile,
  hunger,
  clean,
  sleep,
  energy,
} as const

export type IconId = keyof typeof ICONS
