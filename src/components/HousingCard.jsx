import { housingLink } from "../utils/comparison"
import ListingImage from "./ListingImage"
import { useEffect, useRef, useState } from "react"
import { Link, useLocation } from "react-router-dom"
import { parseLocation } from "../utils/location"

export default function HousingCard({
  id,
  title,
  cover,
  compared,
  comparisonCount,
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
  const { search } = useLocation()
  const card = useRef(null)
  const [approached, setApproached] = useState(false)
  const loadImages = loading === "eager" || approached || typeof IntersectionObserver === "undefined"

  // The catalogue uses full-size remote photos even for small previews.
  // Limit preloading to nearby cards, then keep their images mounted.
  useEffect(() => {
    if (loadImages) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setApproached(true)
    }, { rootMargin: "400px 0px" })
    observer.observe(card.current)
    return () => observer.disconnect()
  }, [loadImages])

  const pics = pictures && pictures.length > 0 ? pictures : [cover]
  const safeIdx = activePhotoIndex >= pics.length ? 0 : activePhotoIndex
  const details = housingLink(id, safeIdx)
  const returnState = { catalogueSearch: search, originId: `listing-${id}` }
  // The same two buttons let keyboard and touch users reach the whole gallery.
  const secondaryIndices = pics.length > 2
    ? [(safeIdx + 1) % pics.length, (safeIdx + pics.length - 1) % pics.length]
    : [1 - safeIdx]
  const isSingle = pics.length <= 1
  const { area, label } = parseLocation(location)
  const areaLabel = area || label
  const full = comparisonCount === 3 && !compared

  return (
    <article className="card dir-a-card" ref={card}>
      <div className={`triptych ${isSingle ? "triptych--single" : ""}`.trim()}>
        <Link
          to={details} state={returnState}
          className="triptych__lead"
          aria-label={`Ouvrir ${title} · photo ${safeIdx + 1} sur ${pics.length}`}
        >
          {loadImages && <ListingImage
            className="card__img"
            src={pics[safeIdx]}
            alt={title}
            loading={loading}
            decoding="async"
          />}
          <span className="triptych__badge">
            Photo {safeIdx + 1} / {pics.length}
          </span>
        </Link>

        {!isSingle ? (
          <div className="triptych__side" data-count={secondaryIndices.length}>
            {/* Keep the button slots mounted when their photos change. */}
            {secondaryIndices.map((picIdx, slotIndex) => (
              <button
                key={slotIndex}
                type="button"
                className="triptych__thumb"
                onClick={() => onPhoto(id, picIdx)}
                aria-label={`${slotIndex === 0 ? "Photo suivante" : "Photo précédente"} · ${picIdx + 1} sur ${pics.length} · ${title}`}
              >
                {loadImages && <ListingImage src={pics[picIdx]} alt="" loading={loading} decoding="async" />}
                <span aria-hidden="true">{slotIndex === 0 ? "→" : "←"}</span>
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="dir-a-card__body">
        <div className="dir-a-card__meta">
          {areaLabel ? <span className="arr-chip">{areaLabel}</span> : <span />}
          {!full && <button type="button" className="compare-toggle" id={`compare-${id}`}
            aria-label={`Comparer ${title}`}
            aria-pressed={compared}
            onClick={onCompare}>
            {compared ? "✓ Comparer" : "+ Comparer"}
          </button>}
          {(compared || full) && (
            <button type="button" className="view-comparison" aria-controls="comparison"
              onClick={onViewComparison}>
              Voir le comparatif ({comparisonCount}/3)
            </button>
          )}
          <span className="rating-inline" aria-label={`Note ${rating} sur 5`}>
            <span className="rating-inline__star" aria-hidden="true">★</span>
            <span>{rating}/5</span>
          </span>
        </div>

        <h2 className="card__title dir-a-card__title">
          <Link id={returnState.originId} to={details} state={returnState}>{title}</Link>
        </h2>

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
            {loadImages && host?.picture ? (
              <ListingImage
                className="host-mini__avatar"
                src={host.picture}
                alt=""
                loading="lazy"
                decoding="async"
              />
            ) : null}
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
