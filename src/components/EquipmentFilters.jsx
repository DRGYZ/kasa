import { useState } from "react"
import { amenityOptions } from "../utils/amenities"
import { equipmentByListing, moreAmenities } from "../utils/catalogue"

export default function EquipmentFilters({ selected, countsWithout, listings, onChange, filtered, onReset }) {
  const [expanded, setExpanded] = useState(selected.length > 0)
  const extra = selected.filter(option => moreAmenities.includes(option))
  const names = options => options.map(option => option.label).join(" · ")

  function checkbox(option) {
    const checked = selected.includes(option)
    return (
      <label key={option.id}>
        <input type="checkbox" checked={checked}
          onChange={event => onChange(event.target.checked
            ? [...selected, option]
            : selected.filter(item => item !== option))}
        />
        <span className="amenity-label">
          {option.label}
          {checked && <span className="visually-hidden">Résultats sans cet équipement</span>}
          <span className="filter-pill__count">
            {checked && <span aria-hidden="true">→ </span>}
            {countsWithout.get(option) ?? listings.filter(item => equipmentByListing.get(item).has(option.label)).length}
          </span>
        </span>
      </label>
    )
  }

  return (
    <div className="amenities" role="group" aria-label="Équipements indispensables">
      <button type="button" className="equipment-toggle" aria-expanded={expanded}
        aria-controls="equipment-options" onClick={() => setExpanded(open => !open)}>
        <span>
          Équipements{selected.length > 0 && ` (${selected.length})`}
          {!expanded && selected.length > 0 && <small>{names(selected)}</small>}
        </span>
        <span aria-hidden="true">{expanded ? "−" : "+"}</span>
      </button>
      <strong>Équipements</strong>
      <div id="equipment-options">
        {amenityOptions.map(checkbox)}
        <details className="more-amenities">
          <summary>
            Autres équipements
            {extra.length > 0 && <small>{names(extra)}</small>}
          </summary>
          <div>{moreAmenities.map(checkbox)}</div>
          <button type="button" className="filter-pill" onClick={event => {
            const panel = event.currentTarget.closest("details")
            panel.open = false
            panel.querySelector("summary").focus()
          }}>
            Replier la liste · {listings.length} logement{listings.length > 1 ? "s" : ""}
          </button>
        </details>
      </div>
      <button type="button" className="filter-pill" disabled={!filtered} onClick={onReset}>
        Réinitialiser
      </button>
    </div>
  )
}
