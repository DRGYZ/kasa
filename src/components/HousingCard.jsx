import { useCatalogueContext } from "../router/useCatalogueContext"
import { saveData } from "../utils/saveData"
import HostAvatar from "./HostAvatar"
import { photoCaption, photoLabel } from "../utils/photoCaption"
import { housingLink } from "../utils/comparison"
import ListingImage from "./ListingImage"
import { useGalleryControls } from "./useGalleryControls"
import { useNearbyImages } from "./useNearbyImages"
import { Link } from "react-router-dom"
import { parseLocation } from "../utils/location"

export default function HousingCard({
  id,
  title,
  cover,
  compared,
  comparisonCount,
  compact,
  children,
  onViewComparison,
  onCompare,
  pictures = [],
  activePhotoIndex = 0,
  onPhoto,
  location = "",
  rating = "0",
  tags = [],
  host = null,
  loading = "lazy",
}) {
  const context = useCatalogueContext()
  const [card, loadCover, loadExtras] = useNearbyImages(loading === "eager", saveData, compact)

  const pics = pictures && pictures.length > 0 ? pictures : [cover]
  const safeIdx = activePhotoIndex >= pics.length ? 0 : activePhotoIndex
  const { touch, navigate } = useGalleryControls(safeIdx, pics.length, index => onPhoto(id, index))
  const details = housingLink(id, safeIdx)
  const returnState = { ...context, originId: `listing-${id}` }
  // The same two buttons let keyboard and touch users reach the whole gallery.
  const secondaryIndices = pics.length > 2
    ? [(safeIdx + 1) % pics.length, (safeIdx + pics.length - 1) % pics.length]
    : [1 - safeIdx]
  const isSingle = pics.length <= 1
  const { area, label } = parseLocation(location)
  const areaLabel = area || label
  const full = comparisonCount === 3 && !compared

  const heading = (
    <h2 className="card__title dir-a-card__title">
      <Link id={returnState.originId} to={details} state={returnState}>{title}</Link>
    </h2>
  )
  const stars = (
    <span className="rating-inline" aria-label={`Note ${rating} sur 5`}>
      <span className="rating-inline__star" aria-hidden="true">★</span>
      <span>{rating}/5</span>
    </span>
  )
  const controls = (
    <>
      {!full && <button type="button" className="compare-toggle" id={`compare-${id}`}
        aria-label={`Comparer ${title}`}
        aria-pressed={compared}
        onClick={onCompare}>
        {compared ? "✓ Comparer" : "+ Comparer"}
      </button>}
      {(compared || (full && !compact)) && (
        <button type="button" className="view-comparison" aria-controls="comparison"
          onClick={onViewComparison}>
          Voir le comparatif ({comparisonCount}/3)
        </button>
      )}
    </>
  )

  if (compact) return (
    <article className="listing-row">
      {heading}
      <span className="arr-chip">{areaLabel}</span>
      {stars}
      <div className="listing-row__actions">
        {controls}
        {children}
      </div>
    </article>
  )

  return (
    <article className="card dir-a-card" ref={card}>
      <div className={`triptych ${isSingle || saveData ? "triptych--single" : ""}`.trim()}>
        <Link
          to={details} state={returnState}
          className="triptych__lead"
          {...(!isSingle && touch)}
          onKeyDown={isSingle ? undefined : navigate}
          aria-keyshortcuts={isSingle ? undefined : "ArrowLeft ArrowRight Home End"}
          aria-description={photoCaption(pics[safeIdx])}
          aria-label={`Ouvrir ${title} · photo ${safeIdx + 1} sur ${pics.length}`}
        >
          {loadCover && <ListingImage
            className="card__img"
            showCaptionOnError
            src={pics[safeIdx]}
            alt={photoCaption(pics[safeIdx]) ?? title}
            loading={loading}
            decoding="async"
          />}
          <span className="triptych__badge">
            Photo {safeIdx + 1} / {pics.length}
          </span>
        </Link>

        {!isSingle && saveData && (
          <details className="card-views">
            <summary aria-description={title}>Choisir la vue · {photoLabel(pics[safeIdx]) ?? safeIdx + 1}</summary>
            <div role="group" aria-label={title}>
              {pics.map((pic, index) => (
                <button key={pic} type="button" aria-pressed={index === safeIdx}
                  aria-description={photoCaption(pic)} onClick={() => onPhoto(id, index)}>
                  <b>{index + 1}</b> {photoLabel(pic) ?? "Photo"}
                </button>
              ))}
            </div>
          </details>
        )}
        {!isSingle && !saveData ? (
          <div className="triptych__side" data-count={secondaryIndices.length}>
            {/* Keep the button slots mounted when their photos change. */}
            {secondaryIndices.map((picIdx, slotIndex) => (
              <button
                key={slotIndex}
                type="button"
                className="triptych__thumb"
                aria-description={photoCaption(pics[picIdx])}
                onClick={() => onPhoto(id, picIdx)}
                aria-label={`${slotIndex === 0 ? "Photo suivante" : "Photo précédente"} · ${picIdx + 1} sur ${pics.length} · ${title}`}
              >
                {loadExtras && <ListingImage src={pics[picIdx]} alt="" loading={loading} fetchPriority="low" decoding="async" />}
                <span aria-hidden="true">{slotIndex === 0 ? "→" : "←"}</span>
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="dir-a-card__body">
        <div className="dir-a-card__meta">
          {areaLabel ? <span className="arr-chip">{areaLabel}</span> : <span />}
          {controls}
          {stars}
        </div>

        {heading}

        {children}

        {tags.length > 0 ? (
          <ul className="card-tags">
            {tags.slice(0, 3).map((tag) => (
              <li key={tag} className="card-tags__item">
                {tag}
              </li>
            ))}
          </ul>
        ) : null}

        <div className="dir-a-card__footer">
          <div className="host-mini">
            {host?.name && (
              <HostAvatar className="host-mini__avatar" name={host.name} picture={loadExtras ? host.picture : null} />
            )}
            <span className="host-mini__name">Hôte : {host?.name || ""}</span>
          </div>
          <Link to={details} state={returnState} className="card-cta" aria-label={`Voir le logement · ${title}`}>
            Voir le logement →
          </Link>
        </div>
      </div>
    </article>
  )
}
