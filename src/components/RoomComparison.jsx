import { useState } from "react"
import PhotoViewer from "./PhotoViewer"
import { useGalleryControls } from "./useGalleryControls"
import { useCatalogueContext } from "../router/useCatalogueContext"
import { Link, useLocation, useSearchParams } from "react-router-dom"
import { roomIndex, roomViews, sharedRoom } from "../utils/roomViews"
import ShareLink from "./ShareLink"
import { housingLink, withSelection } from "../utils/comparison"
import { photoCaption } from "../utils/photoCaption"
import ListingImage from "./ListingImage"

function roomDestination(context, room, item, index) {
  return {
    to: housingLink(item.id, index),
    state: { ...context, originId: "room-" + item.id, roomTour: true, room: room.label },
  }
}

function RoomViewer({ listings, active, context }) {
  const [index, setIndex] = useState(0)
  const [expanded, setExpanded] = useState(false)
  const controls = useGalleryControls(index, active.count, setIndex)
  // Skip missing views without renumbering homes from the comparison.
  const position = active.indices.flatMap((photo, i) => photo < 0 ? [] : [i])[index]
  const item = listings[position]
  const src = item.pictures[active.indices[position]]
  return (
    <PhotoViewer trigger="Comparer en grand" className="room-views__expand"
      title={`Comparatif · ${active.room.label}`} controls={controls} total={active.count}
      currentIndex={index} onExpanded={setExpanded}
      caption={<>
        <strong>
          <Link {...roomDestination(context, active.room, item, active.indices[position])}>
            <span>Logement {position + 1} · {item.title}<span aria-hidden="true">&nbsp;→</span></span>
          </Link>
        </strong>
        {photoCaption(src)}
      </>}>
      {expanded && <ListingImage key={src} src={src} alt={photoCaption(src)} retryable />}
    </PhotoViewer>
  )
}

export default function RoomComparison({ listings }) {
  const { state } = useLocation()
  const context = useCatalogueContext()
  const [params, setParams] = useSearchParams()
  const options = roomViews.map(room => {
    const indices = listings.map(item => roomIndex(item, room))
    return { room, indices, count: indices.filter(index => index >= 0).length }
  }).filter(option => option.count)
  if (!options.length) return null
  const selected = params.has("piece") ? sharedRoom(params, listings)?.label : state?.room
  const active = options.find(option => option.room.label === selected)
  const link = withSelection(new URLSearchParams(), listings)
  if (active) link.set("piece", active.room.slug)
  const best = options.reduce((best, option) => option.count > best.count ? option : best)

  // Only an explicit room link opens photos on arrival. After a local
  // change, keep the choice in this visit so Back restores the right photo.
  function show(room) {
    const next = new URLSearchParams(params)
    next.delete("piece")
    setParams(next, { replace: true, preventScrollReset: true, state: { ...state, room } })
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
        {active.count > 1 && (
          <RoomViewer key={link.toString()} listings={listings} active={active} context={context} />
        )}
        <div className="room-views__grid">
          {listings.map((item, position) => {
            const index = active.indices[position]
            const src = item.pictures[index]
            return (
              <div key={item.id}>
                <span className="comparison__number">{position + 1}</span>
                <strong>{item.title}</strong>
                {src ? (
                  <Link className="room-views__link" id={"room-" + item.id}
                    {...roomDestination(context, active.room, item, index)}>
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
        <ShareLink
          route={"/?" + link}
          title={`Partager cette vue · ${active.room.label}`}
          label="Lien vers les logements et la pièce, sans les filtres de recherche"
        />
      </>}
    </div>
  )
}
