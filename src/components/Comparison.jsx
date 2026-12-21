import { housingLink, withSelection } from "../utils/comparison"
import { amenitiesOf } from "../utils/amenities"
import { Link, useLocation } from "react-router-dom"
import { parseLocation } from "../utils/location"

export default function Comparison({ listings, onRemove, photos }) {
  const { search } = useLocation()
  if (!listings.length) return null
  const share = new URL(window.location.href)
  share.search = ""
  share.hash = "/?" + withSelection(new URLSearchParams(), listings)
  function selectLink(event) {
    const field = event.currentTarget
    requestAnimationFrame(() => {
      if (document.activeElement === field) field.select()
    })
  }
  const equipment = listings.map(amenitiesOf)
  const common = [...(equipment[0] ?? [])].filter((name) =>
    equipment.every((items) => items.has(name)),
  )
  const differences = [...new Set(equipment.flatMap((items) => [...items]))]
    .filter((name) => !common.includes(name))
    .sort((a, b) => a.localeCompare(b, "fr"))

  return (
    <section id="comparison" className="comparison" aria-label="Comparateur de logements">
      <h2 id="comparison-title" tabIndex={-1} aria-live="polite" aria-atomic="true">Comparatif · {listings.length}/3</h2>
      {listings.length === 1 && <p>Choisissez un autre logement pour comparer les équipements.</p>}
      <div className="comparison__list">
        {listings.map((item, index) => (
          <article key={item.id}>
            <span className="comparison__number">{index + 1}</span>
            <Link id={`selection-${item.id}`} to={housingLink(item.id, photos[item.id])}
              state={{ catalogueSearch: search, originId: `selection-${item.id}` }}>{item.title}</Link>
            <p>{parseLocation(item.location).area ?? item.location} · {item.rating}/5</p>
            <button type="button" aria-label={`Retirer ${item.title}`} onClick={() => onRemove(item)}>Retirer</button>
          </article>
        ))}
      </div>
      {listings.length > 1 && (
        <>
          <p><strong>En commun</strong> · {common.join(", ") || "Aucun équipement commun indiqué"}</p>
          <p className="comparison__short">— = équipement non indiqué</p>
          <div className="comparison__scroll" role="region" aria-label="Différences entre logements" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th scope="col">Équipement</th>
                  {listings.map((item, index) => (
                    <th key={item.id} scope="col" aria-label={item.title}>
                      <span className="comparison__number">{index + 1}</span>
                      <span className="comparison__long">{item.title}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {differences.map((name) => (
                  <tr key={name}>
                    <th scope="row">{name}</th>
                    {listings.map((item, index) => (
                      <td key={item.id}>
                        <span className="comparison__long">{equipment[index].has(name) ? "Oui" : "Non indiqué"}</span>
                        <span className="comparison__short">
                          {equipment[index].has(name) ? "Oui" : "—"}
                        </span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <details className="comparison__share">
            <summary>Partager uniquement ces logements</summary>
            <label>
              Lien du comparatif sans les filtres de recherche
              <input type="text" readOnly value={share.href} onFocus={selectLink} onClick={selectLink} />
            </label>
            <p>Pour inclure aussi vos filtres, copiez l’adresse de la page.</p>
          </details>
          <button type="button" className="comparison__print" onClick={() => window.print()}>
            Imprimer le comparatif
          </button>
        </>
      )}
    </section>
  )
}
