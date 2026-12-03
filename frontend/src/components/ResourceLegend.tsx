/** Visual key for XP / bonuses / pet energy — not interactive. */
export function ResourceLegend() {
  return (
    <div className="resource-legend" aria-label="Обозначения ресурсов">
      <span className="resource-legend__item">
        <span
          className="resource-legend__swatch resource-legend__swatch--xp"
          aria-hidden="true"
        />
        XP — опыт
      </span>
      <span className="resource-legend__item">
        <span
          className="resource-legend__swatch resource-legend__swatch--bonuses"
          aria-hidden="true"
        />
        Бонусы ⚡
      </span>
      <span className="resource-legend__item">
        <span
          className="resource-legend__swatch resource-legend__swatch--energy"
          aria-hidden="true"
        />
        Энергия питомца
      </span>
    </div>
  )
}
