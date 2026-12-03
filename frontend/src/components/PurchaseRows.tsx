import {
  formatRub,
  purchaseWhenLabel,
  sortedPurchases,
  type PurchaseRecord,
} from '../profile/purchases'
import './PurchaseRows.css'

type PurchaseRowsProps = {
  items: PurchaseRecord[]
  emptyLabel?: string
  onSelect?: (item: PurchaseRecord) => void
  showAmount?: boolean
}

export function PurchaseRows({
  items,
  emptyLabel = 'Покупок пока нет',
  onSelect,
  showAmount = false,
}: PurchaseRowsProps) {
  const ordered = sortedPurchases(items)

  if (ordered.length === 0) {
    return <p className="profile-empty">{emptyLabel}</p>
  }

  return (
    <ul className="purchase-list">
      {ordered.map((item) => {
        const amount =
          showAmount && typeof item.amountKopecks === 'number'
            ? `−${formatRub(item.amountKopecks)}`
            : null
        const when = purchaseWhenLabel(item)
        const body = (
          <>
            <span className="purchase-row__icon" aria-hidden="true">
              {item.icon}
            </span>
            <div className="purchase-row__body">
              <div className="purchase-row__top">
                <p className="purchase-row__title">
                  {item.placeTitle ?? item.title}
                </p>
              </div>
              <p className="purchase-row__meta">
                <span className="purchase-row__date">
                  {when}
                  {/улыб/i.test(item.method) ? ' • улыбкой' : ''}
                </span>
              </p>
            </div>
            <p className="purchase-row__reward">
              {amount ?? item.rewardLabel}
            </p>
          </>
        )

        return (
          <li key={item.id} className="purchase-row">
            {onSelect ? (
              <button
                type="button"
                className="purchase-row__btn"
                onClick={() => onSelect(item)}
              >
                {body}
              </button>
            ) : (
              body
            )}
          </li>
        )
      })}
    </ul>
  )
}
