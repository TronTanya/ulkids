import { useEffect, useState, type RefObject } from 'react'
import { TOY_COST_BONUSES } from '../game/ids'
import { ownsToy } from '../game/shop'
import { IDLE_ACTIVITY } from '../game/petActivity'
import { resolveMigSrc } from '../game/migMascot'
import type { GameState } from '../game/types'
import { rewardNote, type RewardActionResult } from '../map/rewards'
import {
  accessoryLabel,
  clothingLabel,
  isItemEquipped,
  listWardrobeBySlot,
  resolveIdleLook,
} from '../map/wardrobe'
import { Modal } from './Modal'
import yarnImg from '../assets/yarn.png'

export type ShopTabId = 'goods' | 'wardrobe'

type ShopDialogProps = {
  open: boolean
  state: GameState
  initialTab?: ShopTabId
  onClose: () => void
  onPurchase: () => { ok: boolean; message: string }
  onWear: (itemId: string) => RewardActionResult
  onClearOutfit: () => void
  returnFocusRef?: RefObject<HTMLElement | null>
}

export function ShopDialog({
  open,
  state,
  initialTab = 'goods',
  onClose,
  onPurchase,
  onWear,
  onClearOutfit,
  returnFocusRef,
}: ShopDialogProps) {
  const [tab, setTab] = useState<ShopTabId>(initialTab)
  const [confirming, setConfirming] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const owned = ownsToy(state)
  const clothingItems = listWardrobeBySlot(state, 'clothing')
  const accessoryItems = listWardrobeBySlot(state, 'accessory')
  const idleLook = resolveIdleLook(state)
  const hasAnyLook = clothingItems.length + accessoryItems.length > 0
  const onDefaultSkin =
    !state.equippedClothingId && !state.equippedAccessoryId

  useEffect(() => {
    if (!open) return
    setTab(initialTab)
    setConfirming(false)
    setMessage(null)
  }, [open, initialTab])

  const handleClose = () => {
    setConfirming(false)
    setMessage(null)
    onClose()
  }

  return (
    <Modal
      open={open}
      title="Магазин"
      onClose={handleClose}
      returnFocusRef={returnFocusRef}
      placement="center"
    >
      <div className="shop-tabs" role="tablist" aria-label="Разделы магазина">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'goods'}
          className={tab === 'goods' ? 'is-active' : ''}
          onClick={() => setTab('goods')}
        >
          Товары
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'wardrobe'}
          className={tab === 'wardrobe' ? 'is-active' : ''}
          onClick={() => setTab('wardrobe')}
        >
          Гардероб
        </button>
      </div>

      {tab === 'goods' ? (
        <>
          <article className="shop-item">
            <div className="shop-item__icon" aria-hidden="true">
              <img src={yarnImg} alt="" draggable={false} />
            </div>
            <div className="shop-item__body">
              <h3 className="shop-item__title">Игрушка</h3>
              <p className="shop-item__desc">Клубок для игр с Мигом</p>
              <p className="shop-item__meta">{TOY_COST_BONUSES} ⚡</p>
              {owned ? (
                <p className="dialog-note">Уже куплена</p>
              ) : confirming ? (
                <div className="shop-item__confirm">
                  <p>Купить игрушку за {TOY_COST_BONUSES} ⚡?</p>
                  <div className="dialog-actions">
                    <button
                      type="button"
                      className="dialog-btn dialog-btn--primary"
                      onClick={() => {
                        const result = onPurchase()
                        setMessage(result.message)
                        setConfirming(false)
                      }}
                    >
                      Подтвердить
                    </button>
                    <button
                      type="button"
                      className="dialog-btn"
                      onClick={() => setConfirming(false)}
                    >
                      Отмена
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="dialog-btn dialog-btn--primary"
                  onClick={() => {
                    setMessage(null)
                    setConfirming(true)
                  }}
                >
                  Купить
                </button>
              )}
            </div>
          </article>
          {message ? (
            <p className="dialog-feedback" role="status">
              {message}
            </p>
          ) : null}
          <p className="shop-note">
            Новые образы для Мига открываются на карте — в Кио, кофейне и
            парке. Бонусы — только за задания и самостоятельность.
          </p>
        </>
      ) : (
        <div className="shop-wardrobe">
          <div className="shop-wardrobe__preview-row">
            <img
              className="shop-wardrobe__preview"
              src={resolveMigSrc({
                outfit: idleLook.outfit,
                activity: IDLE_ACTIVITY,
              })}
              alt=""
              draggable={false}
              aria-hidden="true"
            />
            <p className="shop-wardrobe__hint">
              Образ: {clothingLabel(state)}
              <br />
              Аксессуар: {accessoryLabel(state)}
            </p>
          </div>

          {!hasAnyLook ? (
            <p className="shop-wardrobe__empty">
              Пока пусто. Открой образ на карте — в Кио, кофейне или парке.
            </p>
          ) : (
            <>
              <ul className="shop-wardrobe__list">
                <li>
                  <div>
                    <strong>Зелёный худи</strong>
                    <p>Исходный скин котёнка.</p>
                  </div>
                  <button
                    type="button"
                    className={onDefaultSkin ? 'is-on' : ''}
                    disabled={onDefaultSkin}
                    onClick={() => {
                      onClearOutfit()
                      setMessage('Зелёный худи снова на котёнке')
                    }}
                  >
                    {onDefaultSkin ? 'Надето' : 'Снять'}
                  </button>
                </li>
              </ul>

              <h3 className="shop-wardrobe__slot-title">Одежда</h3>
              <ul className="shop-wardrobe__list">
                {clothingItems.map((item) => {
                  const on = isItemEquipped(state, item.id)
                  return (
                    <li key={item.id}>
                      <div>
                        <strong>{item.title}</strong>
                        <p>{item.description}</p>
                      </div>
                      <button
                        type="button"
                        className={on ? 'is-on' : ''}
                        onClick={() => {
                          const result = onWear(item.id)
                          setMessage(rewardNote(result))
                        }}
                      >
                        {on ? 'Снять' : 'Надеть'}
                      </button>
                    </li>
                  )
                })}
              </ul>

              <h3 className="shop-wardrobe__slot-title">Аксессуар</h3>
              <ul className="shop-wardrobe__list">
                {accessoryItems.length === 0 ? (
                  <li>
                    <div>
                      <strong>Пока нет</strong>
                      <p>Аксессуары появятся с наборами с карты.</p>
                    </div>
                  </li>
                ) : (
                  accessoryItems.map((item) => {
                    const on = isItemEquipped(state, item.id)
                    return (
                      <li key={item.id}>
                        <div>
                          <strong>{item.title}</strong>
                          <p>{item.description}</p>
                        </div>
                        <button
                          type="button"
                          className={on ? 'is-on' : ''}
                          onClick={() => {
                            const result = onWear(item.id)
                            setMessage(rewardNote(result))
                          }}
                        >
                          {on ? 'Снять' : 'Надеть'}
                        </button>
                      </li>
                    )
                  })
                )}
              </ul>
            </>
          )}

          {message ? (
            <p className="dialog-feedback" role="status">
              {message}
            </p>
          ) : null}
        </div>
      )}
    </Modal>
  )
}
