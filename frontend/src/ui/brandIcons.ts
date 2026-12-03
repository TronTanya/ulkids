/** 3D icon set from the «Улыбка» Figma library (src/assets/brand/icons). */
import bag from '../assets/brand/icons/bag.png'
import bell from '../assets/brand/icons/bell.png'
import bolt from '../assets/brand/icons/bolt.png'
import book from '../assets/brand/icons/book.png'
import burger from '../assets/brand/icons/burger.png'
import calendar from '../assets/brand/icons/calendar.png'
import check from '../assets/brand/icons/check.png'
import cinema from '../assets/brand/icons/cinema.png'
import clock from '../assets/brand/icons/clock.png'
import coffee from '../assets/brand/icons/coffee.png'
import coin from '../assets/brand/icons/coin.png'
import crown from '../assets/brand/icons/crown.png'
import edit from '../assets/brand/icons/edit.png'
import family from '../assets/brand/icons/family.png'
import food from '../assets/brand/icons/food.png'
import game from '../assets/brand/icons/game.png'
import gear from '../assets/brand/icons/gear.png'
import gift from '../assets/brand/icons/gift.png'
import heart from '../assets/brand/icons/heart.png'
import info from '../assets/brand/icons/info.png'
import lamp from '../assets/brand/icons/lamp.png'
import location from '../assets/brand/icons/location.png'
import lock from '../assets/brand/icons/lock.png'
import map from '../assets/brand/icons/map.png'
import moon from '../assets/brand/icons/moon.png'
import museum from '../assets/brand/icons/museum.png'
import paw from '../assets/brand/icons/paw.png'
import piggy from '../assets/brand/icons/piggy.png'
import plus from '../assets/brand/icons/plus.png'
import profile from '../assets/brand/icons/profile.png'
import quiz from '../assets/brand/icons/quiz.png'
import sad from '../assets/brand/icons/sad.png'
import school from '../assets/brand/icons/school.png'
import shield from '../assets/brand/icons/shield.png'
import shop from '../assets/brand/icons/shop.png'
import smile from '../assets/brand/icons/smile.png'
import star from '../assets/brand/icons/star.png'
import stats from '../assets/brand/icons/stats.png'
import ticket from '../assets/brand/icons/ticket.png'
import tree from '../assets/brand/icons/tree.png'
import trophy from '../assets/brand/icons/trophy.png'
import warning from '../assets/brand/icons/warning.png'
import wifiOff from '../assets/brand/icons/wifi-off.png'
import yarn from '../assets/brand/icons/yarn.png'

export const BRAND_ICONS = {
  bag,
  bell,
  bolt,
  book,
  burger,
  calendar,
  check,
  cinema,
  clock,
  coffee,
  coin,
  crown,
  edit,
  family,
  food,
  game,
  gear,
  gift,
  heart,
  info,
  lamp,
  location,
  lock,
  map,
  moon,
  museum,
  paw,
  piggy,
  plus,
  profile,
  quiz,
  sad,
  school,
  shield,
  shop,
  smile,
  star,
  stats,
  ticket,
  tree,
  trophy,
  warning,
  wifiOff,
  yarn,
} as const

export type BrandIconId = keyof typeof BRAND_ICONS
