import logements from "../data/logements.json"
import { alternatives } from "../utils/alternatives"
import { widerSector } from "../utils/catalogue"

// A suggestion must offer a new home when there is a slot to fill.
// The comparison has its own action to include already selected homes.
export default function SearchSuggestions({ target, sector, amenities, topRated, matching, wider, exhausted, excluded, onChoose }) {
  const adding = excluded.length > 0
  const available = item => !excluded.includes(item)
  const nearby = adding ? widerSector(sector, matching.filter(available)) : wider
  const options = alternatives(logements.filter(available), sector, amenities, topRated)
  const count = n => adding
    ? `+${n} autre${n > 1 ? "s" : ""} logement${n > 1 ? "s" : ""}`
    : `${n} logement${n > 1 ? "s" : ""}`

  return (
    <div className="no-matches" role="region" aria-label="Recherches proches" ref={target} tabIndex={-1}>
      <p>{exhausted
        ? "Tous les résultats sont déjà dans le comparatif."
        : "Aucun logement ne réunit ces critères."} {adding
          ? "Élargissez la recherche pour ajouter un autre logement."
          : "Essayez une recherche proche."}</p>
      {nearby && (
        <button type="button" className="filter-pill" onClick={() => onChoose(nearby.id, amenities)}>
          Élargir à « {nearby.label} » · {count(nearby.count)}
        </button>
      )}
      {options.map(option => (
        <button key={option.label} className="filter-pill" type="button"
          onClick={() => onChoose(option.sector, option.amenities, option.topRated)}>
          {option.cost === 1 && option.sector !== sector ? "Tous les secteurs" : `Retirer ${option.label}`} · {count(option.count)}
        </button>
      ))}
    </div>
  )
}
