import { useEffect, useRef, useState, type RefObject } from 'react'

type ResourceChipProps = {
  value: number
  onPlus?: () => void
  plusRef?: RefObject<HTMLButtonElement | null>
}

/** Бонусы изменились → число подпрыгивает, молния искрит (только при росте/трате, не при первом показе). */
function useBump(value: number): number {
  const prev = useRef(value)
  const [bump, setBump] = useState(0)
  useEffect(() => {
    if (prev.current !== value) {
      prev.current = value
      setBump((n) => n + 1)
    }
  }, [value])
  return bump
}

export function ResourceChip({ value, onPlus, plusRef }: ResourceChipProps) {
  const bump = useBump(value)
  const animated = bump > 0
  return (
    <div
      className="resource-chip resource-chip--bonuses"
      title="Бонусы — виртуальная валюта"
    >
      <span
        key={`bolt-${bump}`}
        className={animated ? 'resource-chip__bolt resource-chip__bolt--zap' : 'resource-chip__bolt'}
        aria-hidden="true"
      >
        ⚡
      </span>
      <span
        key={`value-${bump}`}
        className={animated ? 'resource-chip__value resource-chip__value--pop' : 'resource-chip__value'}
        aria-label={`Бонусы: ${value}`}
      >
        {value}
      </span>
      <span className="resource-chip__caption" aria-hidden="true">
        бонусов
      </span>
      <button
        ref={plusRef}
        type="button"
        className="resource-chip__tasks"
        aria-label="Открыть задания"
        onClick={onPlus}
      >
        Задания <span aria-hidden="true">+</span>
      </button>
    </div>
  )
}
