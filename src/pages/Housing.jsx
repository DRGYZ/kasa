import SwapChoice from "../components/SwapChoice"
import { retainedRoom, roomIndex, roomViews } from "../utils/roomViews"
import { useCatalogueContext } from "../router/useCatalogueContext"
import { usePhotoSelection } from "./usePhotoSelection"
import { photoCaption } from "../utils/photoCaption"
import { shareAddress } from "../utils/shareAddress"
import ShareLink from "../components/ShareLink"
import { housingLink, readSelection, withSelection } from "../utils/comparison"
import { amenitiesOf } from "../utils/amenities"
import { Link, Navigate, useLocation, useParams } from "react-router-dom"
import logements from "../data/logements.json"
import Slideshow from "../components/Slideshow"
import Tags from "../components/Tags"
import Host from "../components/Host"
import Rating from "../components/Rating"
import Collapse from "../components/Collapse"
import { catalogueResults } from "../utils/catalogue"
import { parseLocation } from "../utils/location"

export default function Housing({ photos, onPhoto }) {
  const { id } = useParams()
  const { state } = useLocation()
  const context = useCatalogueContext()
  const logement = logements.find((item) => item.id === id)
  const { index, invalid, selectPhoto } = usePhotoSelection(logement, onPhoto)

  if (!logement) {
    return <Navigate to="/404" replace />
  }

  const { label: locationLabel, area: locationTag } = parseLocation(logement.location)
  const housingTags = locationTag
    ? [...new Set([...logement.tags, locationTag])]
    : logement.tags
  const equipments = [...amenitiesOf(logement)]
  const filters = new URLSearchParams(context.catalogueSearch)
  const selection = readSelection(filters)
  const included = selection.includes(logement)
  const full = selection.length === 3 && !included
  const destination = included || full ? selection : [...selection, logement]

  const alternatives = catalogueResults(filters).filteredListings.filter(item =>
    item !== logement && !(included && selection.includes(item)),
  )
  const nearby = alternatives.filter(item => locationTag && parseLocation(item.location).area === locationTag)
  // Tags describe a common theme, never evidence of geographic proximity.
  const suggestions = nearby.length ? nearby.map(item => ({ item })) : alternatives
    .map(item => ({ item, shared: item.tags.filter(tag => logement.tags.includes(tag)) }))
    .filter(({ shared }) => shared.length)
    .sort((a, b) => b.shared.length - a.shared.length)
    .slice(0, 3)
  const photoLink = housingLink(id, index)
  // Follow the same room only when the visitor came through its photo.
  // Normal shortlist navigation keeps each listing's last viewed image.
  const tour = state?.roomTour && roomViews.find(room => room.label === context.room)
  const tourPhoto = tour ? roomIndex(logement, tour) : -1
  const neighbors = included && selection.length > 1 && (
    <nav className={tour ? "selection-nav room-tour" : "selection-nav"} aria-label="Autres logements du comparatif">
      <h2>{tour ? `Comparatif · ${tour.label} · ${logement.title}` : "Dans votre comparatif"}</h2>
      {tour && tourPhoto < 0 && (
        <p className="room-tour__note">Aucune vue de cette pièce dans cette annonce. La galerie montre les autres photos du logement.</p>
      )}
      {tour && tourPhoto >= 0 && tourPhoto !== index && (
        <button type="button" className="room-tour__return" onClick={() => {
          selectPhoto(tourPhoto)
          const thumb = document.getElementById(`photo-choice-${tourPhoto}`)
          // The thumbnail can already be visible while the full photo
          // is above the viewport. Bring both back together.
          thumb.closest("section").scrollIntoView?.({ block: "center", behavior: "instant" })
          thumb.focus()
        }}>
          Revoir la vue comparée · photo {tourPhoto + 1}
        </button>
      )}
      {selection.map((item, position) => {
        if (item.id === id) return null
        const photo = tour ? roomIndex(item, tour) : -1
        const originId = photo >= 0 ? `room-${item.id}` : `selection-${item.id}`
        const detailOrigin = `selection-${id}-${item.id}`
        return (
          <Link key={item.id} id={detailOrigin}
            to={housingLink(item.id, photo >= 0 ? photo : photos[item.id])}
            state={{ ...context, originId, detailOrigin, roomTour: Boolean(tour) }}>
            <span className="comparison__number">{position + 1}</span>
            <span>{item.title}
              {tour && <small>{photo >= 0 ? `${tour.label} · photo ${photo + 1}` : "Voir la fiche · aucune vue de cette pièce"}</small>}
            </span>
            <span aria-hidden="true">→</span>
          </Link>
        )
      })}
    </nav>
  )

  return (
    <main className="housing" key={id}>
      <Link
        to={{ pathname: "/", search: context.catalogueSearch }}
        state={{ previousFilters: context.previousFilters, photoPositions: photos, originId: state?.originId, room: state?.room }}
        className="detail-crumb"
      >
        <span>← Retour aux annonces</span>
        {locationTag ? <span className="detail-crumb__route">{locationTag}</span> : null}
      </Link>

      {invalid && <p className="photo-notice" role="status">
        Cette photo ne figure pas dans l’annonce. La galerie s’ouvre sur la première photo.
      </p>}
      <Slideshow index={index} onSelect={selectPhoto} pictures={logement.pictures} title={logement.title} />

      {tour && neighbors}
      <ShareLink
        title="Partager cette vue"
        label={`Lien du logement · photo ${index + 1} sur ${logement.pictures.length}`}
        route={photoLink.pathname + photoLink.search}
      />

      <section className="housing__top detail-a__header">
        <div className="housing__left detail-a__main-meta">
          <h1 className="housing__title">{logement.title}</h1>
          <p className="housing__location">
            {locationLabel}
            {locationTag ? ` · ${locationTag}` : ""}
          </p>
          <Tags tags={housingTags} />
          <Link
            className="detail-comparison"
            to={{ pathname: "/", search: withSelection(filters, destination).toString() }}
            state={{
              previousFilters: context.previousFilters, photoPositions: photos,
              originId: full ? "comparison-title" : `selection-${id}`,
              room: retainedRoom(destination, context.room),
            }}
          >
            {included ? "Voir dans le comparatif" : full
              ? "Comparatif complet · Gérer mes 3 choix"
              : "Ajouter au comparatif"}
          </Link>
          <button type="button" className="print-listing" onClick={() => window.print()}>
            Imprimer la fiche
          </button>
          {full && <SwapChoice selection={selection} listing={logement} photos={photos} />}
        </div>

        <div className="housing__right detail-a__host-box">
          <Host name={logement.host?.name} picture={logement.host?.picture} />
          <Rating value={logement.rating} />
        </div>
      </section>

      <section className="housing__bottom detail-a__panels">
        <Collapse title="Description" badge="Logement" defaultOpen={true}>
          <p>{logement.description}</p>
        </Collapse>

        <Collapse
          title="Équipements"
          badge={`${equipments.length} inclus`}
          defaultOpen={true}
        >
          <ul className="amenity-list">
            {equipments.map((equipment) => (
              <li key={equipment} className="amenity-list__item">
                <span className="amenity-list__check" aria-hidden="true">✓</span>
                <span>{equipment}</span>
              </li>
            ))}
          </ul>
        </Collapse>
      </section>
      <section className="photo-index">
        <h2>Vues du logement · photo {index + 1} sélectionnée</h2>
        <ol>
          {logement.pictures.map((picture, position) => {
            const route = housingLink(id, position)
            return (
              <li key={picture}>
                <a aria-current={position === index ? "true" : undefined}
                  href={shareAddress(route.pathname + route.search)}>
                  {photoCaption(picture) ?? logement.title}
                </a>
              </li>
            )
          })}
        </ol>
      </section>
      {!tour && neighbors}
      {suggestions.length > 0 && (
        <nav className="selection-nav nearby" aria-labelledby="nearby-title">
          <h2 id="nearby-title">{nearby.length ? `À découvrir aussi · ${locationTag}` : "Annonces avec des mots-clés en commun"}</h2>
          {suggestions.map(({ item, shared }) => (
            <Link
              key={item.id}
              to={housingLink(item.id, photos[item.id])}
              id={`listing-${id}-${item.id}`}
              state={{ ...context, originId: `listing-${item.id}`, detailOrigin: `listing-${id}-${item.id}` }}
            >
              <span>{item.rating}/5</span>
              <span>
                {item.title}
                {shared && <small>{parseLocation(item.location).area} · {shared.join(" · ")}</small>}
              </span>
              <span aria-hidden="true">→</span>
            </Link>
          ))}
        </nav>
      )}
    </main>
  )
}
