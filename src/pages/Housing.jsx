import { useLayoutEffect, useRef } from "react"
import ShareLink from "../components/ShareLink"
import { housingLink, readSelection, withSelection } from "../utils/comparison"
import { amenitiesOf } from "../utils/amenities"
import { Link, Navigate, useLocation, useNavigationType, useParams, useSearchParams } from "react-router-dom"
import logements from "../data/logements.json"
import Slideshow from "../components/Slideshow"
import Tags from "../components/Tags"
import Host from "../components/Host"
import Rating from "../components/Rating"
import Collapse from "../components/Collapse"
import { parseLocation } from "../utils/location"

export default function Housing({ photos, onPhoto }) {
  const { id } = useParams()
  const { state } = useLocation()
  const navigation = useNavigationType()
  const [params, setParams] = useSearchParams()
  const logement = logements.find((item) => item.id === id)

  const photo = Number(params.get("photo"))
  const linkedIndex = Number.isInteger(photo) && photo >= 1 && photo <= logement?.pictures.length ? photo - 1 : 0

  const index = photos[id] ?? linkedIndex
  const pending = useRef()
  const lastWrite = useRef(-Infinity)

  // A direct link or history traversal takes priority over a pending photo.
  useLayoutEffect(() => {
    if (navigation === "POP" && logement) {
      clearTimeout(pending.current)
      onPhoto(id, linkedIndex)
    }
  }, [navigation, logement, id, linkedIndex, onPhoto])
  useLayoutEffect(() => () => clearTimeout(pending.current), [id])

  if (!logement) {
    return <Navigate to="/404" replace />
  }

  const { label: locationLabel, area: locationTag } = parseLocation(logement.location)
  const housingTags = locationTag
    ? [...new Set([...logement.tags, locationTag])]
    : logement.tags
  const equipments = [...amenitiesOf(logement)]
  const filters = new URLSearchParams(state?.catalogueSearch)
  const selection = readSelection(filters)
  const included = selection.includes(logement)
  const full = selection.length === 3 && !included
  const destination = included || full ? selection : [...selection, logement]

  const photoLink = housingLink(id, index)

  function selectPhoto(nextIndex) {
    if (nextIndex === index) return
    // Keep the image, catalogue and share link immediate. Holding an arrow
    // can otherwise exhaust WebKit’s limit on history writes.
    onPhoto(id, nextIndex)
    function writePhoto() {
      const next = new URLSearchParams(params)
      if (nextIndex === 0) next.delete("photo")
      else next.set("photo", String(nextIndex + 1))
      lastWrite.current = performance.now()
      setParams(next, { replace: true, state, preventScrollReset: true })
    }
    clearTimeout(pending.current)
    const wait = 160 - (performance.now() - lastWrite.current)
    if (wait > 0) pending.current = setTimeout(writePhoto, wait)
    else writePhoto()
  }

  return (
    <main className="housing" key={id}>
      <Link to={{ pathname: "/", search: state?.catalogueSearch ?? "" }} state={{ originId: state?.originId }} className="detail-crumb">
        <span>← Retour aux annonces</span>
        {locationTag ? <span className="detail-crumb__route">{locationTag}</span> : null}
      </Link>

      <Slideshow index={index} onSelect={selectPhoto} pictures={logement.pictures} title={logement.title} />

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
            state={{ originId: full ? "comparison-title" : `selection-${id}` }}
          >
            {included ? "Voir dans le comparatif" : full
              ? "Comparatif complet · Gérer mes 3 choix"
              : "Ajouter au comparatif"}
          </Link>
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
      {included && selection.length > 1 && (
        <nav className="selection-nav" aria-label="Autres logements du comparatif">
          <h2>Dans votre comparatif</h2>
          {selection.map((item, position) => item.id === id ? null : (
            <Link
              key={item.id}
              to={housingLink(item.id, photos[item.id])}
              state={{ catalogueSearch: state.catalogueSearch, originId: `selection-${item.id}` }}
            >
              <span className="comparison__number">{position + 1}</span>
              <span>{item.title}</span>
              <span aria-hidden="true">→</span>
            </Link>
          ))}
        </nav>
      )}
    </main>
  )
}
