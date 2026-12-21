import { Link, useLocation, useSearchParams } from "react-router-dom"
import { roomIndex, roomViews } from "../utils/roomViews"
import { housingLink } from "../utils/comparison"
import { photoCaption } from "../utils/photoCaption"
import ListingImage from "./ListingImage"

export default function RoomComparison({ listings }) {
  const { search, state } = useLocation()
  const [params, setParams] = useSearchParams()
  const options = roomViews.map(room => {
    const indices = listings.map(item => roomIndex(item, room))
    return { room, indices, count: indices.filter(index => index >= 0).length }
  }).filter(option => option.count)
  if (!options.length) return null
  const active = options.find(option => option.room.label === state?.room)
  const best = options.reduce((best, option) => option.count > best.count ? option : best)

  // Keep the open room in this visit only. Back can focus the exact
  // photo without changing the address or downloading photos on arrival.
  function show(room) {
    setParams(params, { replace: true, preventScrollReset: true, state: { ...state, room } })
  }

  return (
    <div className="room-views">
      <button className="room-views__toggle" type="button" aria-expanded={Boolean(active)}
        onClick={() => show(active ? null : best.room.label)}>
        Comparer les photos par pièce <span aria-hidden="true">{active ? "−" : "+"}</span>
      </button>
      {active && <>
        <div className="room-views__choices" role="group" aria-label="Pièce à comparer">
          {options.map(({ room, count }) => (
            <button type="button" key={room.label}
              aria-pressed={room === active.room} onClick={() => show(room.label)}>
              {room.label} <span>{count}/{listings.length}</span>
            </button>
          ))}
        </div>
        <p role="status">{active.room.label} · {active.count} annonce{active.count > 1 ? "s" : ""} avec photo.
          {" "}Une pièce peut exister sans être photographiée.</p>
        <div className="room-views__grid">
          {listings.map((item, position) => {
            const index = active.indices[position]
            const src = item.pictures[index]
            return (
              <div key={item.id}>
                <span className="comparison__number">{position + 1}</span>
                <strong>{item.title}</strong>
                {src ? (
                  <Link className="room-views__link" id={"room-" + item.id} to={housingLink(item.id, index)}
                    state={{ catalogueSearch: search, originId: "room-" + item.id, room: active.room.label }}>
                    <span className="room-views__photo">
                      <ListingImage key={src} src={src} alt={photoCaption(src)} showCaptionOnError />
                    </span>
                    <span className="visually-hidden">{item.title} · </span>
                    <span className="room-views__action">Voir la photo {index + 1} <span aria-hidden="true">→</span></span>
                  </Link>
                ) : <p>Aucune vue de cette pièce.</p>}
              </div>
            )
          })}
        </div>
      </>}
    </div>
  )
}
