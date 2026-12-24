import PhotoViewer from "./PhotoViewer"
import { useGalleryControls } from "./useGalleryControls"
import { saveData } from "../utils/saveData"
import { photoCaption } from "../utils/photoCaption"
import ListingImage from "./ListingImage"
import { useLayoutEffect, useRef, useState } from "react"

export default function Slideshow({ pictures = [], title = "", index, onSelect }) {
  const [expanded, setExpanded] = useState(false)
  const stripRef = useRef(null)
  const total = pictures.length
  // The thumbnail can have its own failed request for the same URL.
  // Refresh only that image on retry, preserving the button and focus.
  const [retries, setRetries] = useState({})
  function retryThumbnail(src) {
    setRetries(counts => ({ ...counts, [src]: (counts[src] ?? 0) + 1 }))
  }

  const currentIndex = index >= total ? 0 : index
  const showControls = total > 1
  const caption = photoCaption(pictures[currentIndex])

  // Centre a linked photo in its own strip without moving the whole page.
  useLayoutEffect(() => {
    const strip = stripRef.current
    const thumb = strip?.children[currentIndex]
    if (!thumb) return
    function center() {
      if (strip.scrollWidth <= strip.clientWidth) return
      strip.scrollLeft += thumb.getBoundingClientRect().left - strip.getBoundingClientRect().left
        - (strip.clientWidth - thumb.offsetWidth) / 2
    }
    center()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(center)
    observer.observe(strip)
    return () => observer.disconnect()
  }, [currentIndex])

  const controls = useGalleryControls(currentIndex, total, onSelect, stripRef)
  const { navigate, goPrev, goNext, touch } = controls

  const formatThumbNumber = (idx) => String(idx + 1).padStart(2, "0")

  if (total === 0) return null

  const photo = (
    <ListingImage
      key={pictures[currentIndex]}
      className="slideshow__img"
      retryable
      onRetry={retryThumbnail}
      src={pictures[currentIndex]}
      alt={caption ?? title}
    />
  )

  return (
    <section
      className={`slideshow stage-a ${!showControls ? "stage-a--single" : ""}`.trim()}
      aria-label="Galerie du logement"
    >
      <div className="stage-a__frame">
        <div className="stage-a__main" {...(!expanded && touch)}>
          {!expanded && photo}
          <PhotoViewer trigger="Agrandir" className="gallery-expand" title={title}
            controls={controls} total={total} currentIndex={currentIndex}
            caption={caption ?? title} onExpanded={setExpanded}>
            {expanded && photo}
          </PhotoViewer>
        </div>
        {showControls ? (
          <div className="stage-a__overlay-nav">
            <span className="slideshow__count stage-a__counter" aria-hidden="true">
              {currentIndex + 1} / {total}
            </span>
            <div className="thumb-nav-group">
              <button
                className="gallery-btn"
                type="button"
                onClick={goPrev}
                aria-label="Image précédente"
              >
                ‹
              </button>
              <button
                className="gallery-btn"
                type="button"
                onClick={goNext}
                aria-label="Image suivante"
              >
                ›
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {showControls ? (
        <div className="stage-a__grid" data-numbered={saveData || undefined} ref={stripRef} role="group" aria-label="Photos, utilisez les flèches gauche et droite">
          {pictures.map((pic, idx) => (
            <button
              key={pic}
              type="button"
              className={`stage-a__thumb ${idx === currentIndex ? "is-active" : ""}`.trim()}
              tabIndex={idx === currentIndex ? 0 : -1}
              onKeyDown={navigate}
              onClick={() => onSelect(idx)}
              aria-label={`Afficher la photo ${idx + 1} sur ${total}`}
              aria-description={photoCaption(pic)}
              aria-pressed={idx === currentIndex}
            >
              {!saveData && (
                <ListingImage
                  key={retries[pic] ?? 0}
                  src={pic}
                  alt=""
                  loading={idx < 4 ? "eager" : "lazy"}
                  decoding="async"
                />
              )}
              <span className="stage-a__thumb-num">{formatThumbNumber(idx)}</span>
              {saveData && <span className="stage-a__description">{photoCaption(pic)}</span>}
            </button>
          ))}
        </div>
      ) : null}
      <p className="stage-a__caption" role="status" aria-atomic="true">
        <span className="visually-hidden">Image {currentIndex + 1} sur {total} · </span>
        {caption ?? title}
      </p>
    </section>
  )
}
