import { useCatalogueContext } from "../router/useCatalogueContext"
import { useState } from "react"
import RoomComparison from "./RoomComparison"
import ShareLink from "./ShareLink"
import { housingLink, withSelection } from "../utils/comparison"
import { amenitiesOf, amenityCategory, matchingAmenities } from "../utils/amenities"
import { Link } from "react-router-dom"
import { parseLocation } from "../utils/location"
import { filterGaps, includeSelection } from "../utils/alternatives"

function SearchMatch({ item, sector, selected, topRated }) {
  if (sector === "all" && !selected.length && !topRated) return null
  const { removed, keepSector, keepRating } = filterGaps(item, sector, selected, topRated)
  const reasons = []
  if (!keepSector) reasons.push("autre secteur")
  if (!keepRating) reasons.push("note inférieure à 5/5")
  if (removed.length) reasons.push("sans mention de " + removed.map(option => option.label).join(", "))
  return (
    <p className="comparison__match">
      {reasons.length ? <>Hors résultats · {reasons.join(" · ")}</> : "Correspond à vos filtres"}
    </p>
  )
}

export default function Comparison({ hasChoices, listings, onRemove, onMoveFirst, onRoomChange, onInclude, photos, sector, selected, topRated }) {
  const context = useCatalogueContext()
  const [markedId, setMarkedId] = useState(null)
  const marked = listings.find(item => item.id === markedId)
  if (!listings.length) return null
  const recovery = includeSelection(listings, sector, selected, topRated)
  // Show only labels mentioned by a host. A specific appliance can
  // satisfy a common category without adding a duplicate equipment row.
  const labels = [...new Set(listings.flatMap(item => [...amenitiesOf(item)]))]
  const equipment = listings.map(matchingAmenities)
  const common = labels.filter(name => equipment.every(items => items.has(name)))
  const priorities = new Set(selected.map(option => option.label))
  // If only a specific model is mentioned, its row also carries the
  // broader filter. Keep the distinction when both labels are present.
  for (const label of labels) {
    const category = amenityCategory(label)
    if (priorities.has(category) && !labels.includes(category)) priorities.add(label)
  }
  const differences = labels
    .filter((name) => !common.includes(name))
    .sort((a, b) => Number(priorities.has(b)) - Number(priorities.has(a)) || a.localeCompare(b, "fr"))

  return (
    <section id="comparison" className="comparison" aria-label="Comparateur de logements">
      <h2 id="comparison-title" tabIndex={-1} aria-live="polite" aria-atomic="true">Comparatif · {listings.length}/3</h2>
      {hasChoices && listings.length === 1 && <p>Choisissez un autre logement pour comparer les équipements.</p>}
      <div className="comparison__list">
        {listings.map((item, index) => (
          <article key={item.id}>
            <span className="comparison__number" aria-hidden="true">{index + 1}</span>
            <Link id={`selection-${item.id}`} to={housingLink(item.id, photos[item.id])}
              aria-label={`${item.title} · Logement ${index + 1} sur ${listings.length}`}
              state={{ ...context, originId: `selection-${item.id}` }}>{item.title}</Link>
            <p>{parseLocation(item.location).area ?? item.location} · {item.rating}/5</p>
            <SearchMatch item={item} sector={sector} selected={selected} topRated={topRated} />
            {index > 0 && (
              <button type="button" className="comparison__first" onClick={() => onMoveFirst(item)}
                aria-label={`Placer en tête · ${item.title}`}>Placer en tête ↑</button>
            )}
            <button type="button" aria-label={`Retirer ${item.title}`} onClick={() => onRemove(item)}>Retirer</button>
          </article>
        ))}
      </div>
      {recovery && (
        <div className="comparison__recovery">
          {recovery.widerLabel && <p>Élargir à « {recovery.widerLabel} »</p>}
          {recovery.label && <p>Filtres à retirer · {recovery.label}</p>}
          <button type="button" onClick={() => onInclude(recovery)}>
            Inclure {listings.length === 1 ? "ce logement" : "ces " + listings.length + " logements"} dans les résultats
          </button>
        </div>
      )}
      {listings.length > 1 && (
        <>
          <RoomComparison listings={listings} onRoomChange={onRoomChange} />
          <p><strong>En commun</strong> · {common.join(", ") || "Aucun équipement commun indiqué"}</p>
          <p className="comparison__short">✓ = indiqué · — = non indiqué</p>
          <div className="comparison__scroll" role="region" aria-label="Différences entre logements" tabIndex={0}>
            <table aria-label="Équipements qui varient entre les logements">
              <thead>
                <tr>
                  <th scope="col">Équipement</th>
                  {listings.map((item, index) => (
                    <th key={item.id} scope="col" aria-label={item.title}>
                      <span className="comparison__number">{index + 1}</span>
                      <button type="button" className="comparison__mark"
                        aria-label={`Repérer le logement ${index + 1} · ${item.title}`}
                        aria-pressed={item === marked}
                        onClick={() => setMarkedId(item === marked ? null : item.id)}>
                        {index + 1}
                      </button>
                      <span className="comparison__long">{item.title}</span>
                    </th>
                  ))}
                </tr>
                <tr className="comparison__key">
                  <td colSpan={listings.length + 1} aria-live="polite">
                    {marked ? `${listings.indexOf(marked) + 1} · ${marked.title}` : "Choisissez un numéro pour repérer son logement."}
                  </td>
                </tr>
              </thead>
              <tbody>
                {differences.map((name) => (
                  <tr key={name}>
                    <th scope="row">
                      {name}
                      {priorities.has(name) && <small className="comparison__priority">Votre filtre</small>}
                    </th>
                    {listings.map((item, index) => {
                      const included = equipment[index].has(name)
                      const value = included ? "Oui" : "Non indiqué"
                      return (
                        <td key={item.id} aria-label={value} data-marked={item === marked || undefined}>
                          <span className="comparison__long">{value}</span>
                          <span className="comparison__short" aria-hidden="true">{included ? "✓" : "—"}</span>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ShareLink
            route={"/?" + withSelection(new URLSearchParams(), listings)}
            title="Partager uniquement ces logements"
            label="Lien du comparatif sans les filtres de recherche"
          >
            <p>Pour inclure aussi vos filtres, copiez l’adresse de la page.</p>
          </ShareLink>
          <button type="button" className="comparison__print" onClick={() => window.print()}>
            Imprimer le comparatif
          </button>
        </>
      )}
    </section>
  )
}
