import { Link } from "react-router-dom"
import { useCatalogueContext } from "../router/useCatalogueContext"
import { retainedRoom } from "../utils/roomViews"
import { withSelection } from "../utils/comparison"

export default function SwapChoice({ selection, listing, photos, onSwap }) {
  const context = useCatalogueContext()
  function dismiss(event) {
    if (event.key !== "Escape" || !event.currentTarget.open) return
    event.currentTarget.open = false
    event.currentTarget.querySelector("summary").focus()
  }

  return (
    <details className="swap-choice" onKeyDown={dismiss}>
      <summary>Remplacer un choix{onSwap
        ? <span className="visually-hidden"> par {listing.title}</span>
        : " par ce logement"}</summary>
      <p>Choisissez l’annonce à retirer. Les deux autres gardent leur place.</p>
      {selection.map((item, index) => {
        const updated = selection.map(choice => choice === item ? listing : choice)
        const label = `Remplacer le n° ${index + 1} · ${item.title}`
        if (onSwap) return (
          <button key={item.id} type="button" onClick={() => onSwap(updated)}>{label}</button>
        )
        return (
          <Link key={item.id}
            to={{ pathname: "/", search: withSelection(new URLSearchParams(context.catalogueSearch), updated).toString() }}
            state={{
              previousFilters: context.previousFilters, photoPositions: photos,
              originId: `selection-${listing.id}`, room: retainedRoom(updated, context.room),
            }}>
            {label}
          </Link>
        )
      })}
    </details>
  )
}
