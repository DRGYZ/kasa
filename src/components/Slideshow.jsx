import { saveData } from "../utils/saveData"
import { photoCaption } from "../utils/photoCaption"
import ListingImage from "./ListingImage"
import { useLayoutEffect, useRef, useState } from "react"

export default function Slideshow({ pictures = [], title = "", index, onSelect }) {
  const viewer = useRef(null)
  const opener = useRef(null)
  const closeButton = useRef(null)
  const [expanded, setExpanded] = useState(false)
  const touchStart = useRef(null)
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

  const goTo = (nextIdx) => onSelect(nextIdx)

  function navigate(event) {
    if (event.shiftKey || event.altKey || event.metaKey || event.ctrlKey) return
    const next = {
      ArrowLeft: (currentIndex + total - 1) % total,
      ArrowRight: (currentIndex + 1) % total,
      Home: 0,
      End: total - 1,
    }[event.key]
    if (!Number.isInteger(next)) return
    event.preventDefault()
    // A replacement photo unmounts its retry button. Keep arrow keys
    // inside the viewer even when the next photo also fails.
    if (!expanded) stripRef.current.children[next].focus()
    else if (event.target.closest(".photo-viewer__image")) closeButton.current.focus()
    if (next !== currentIndex) goTo(next)
  }

  const goPrev = () => goTo(currentIndex === 0 ? total - 1 : currentIndex - 1)
  const goNext = () => goTo(currentIndex === total - 1 ? 0 : currentIndex + 1)

  const handleTouchStart = (event) => {
    touchStart.current = event.touches.length === 1 ? event.touches[0] : null
  }

  const handleTouchEnd = (event) => {
    const start = touchStart.current
    touchStart.current = null
    const end = event.changedTouches[0]
    if (!showControls || !start || !end || end.identifier !== start.identifier) return
    const dx = end.clientX - start.clientX
    const dy = end.clientY - start.clientY
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) goNext()
      else goPrev()
    }
  }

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
        <div
          className="stage-a__main"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={() => { touchStart.current = null }}
        >
          {!expanded && photo}
          <button type="button" className="gallery-expand" aria-haspopup="dialog" ref={opener}
            onClick={() => {
              setExpanded(true)
              viewer.current.showModal()
            }}>
            Agrandir
          </button>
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
              onClick={() => goTo(idx)}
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
      <dialog className="photo-viewer" ref={viewer} aria-label={title} onKeyDown={navigate}
        onClose={() => {
          if (viewer.current?.open) return
          setExpanded(false)
          opener.current?.focus({ preventScroll: true })
        }}>
        <div className="photo-viewer__toolbar">
          <button ref={closeButton} type="button" className="gallery-close" onClick={() => viewer.current.close()}>Fermer</button>
          <span aria-hidden="true">{currentIndex + 1} / {total}</span>
          {showControls && <>
            <button type="button" className="gallery-btn" onClick={goPrev} aria-label="Photo précédente">‹</button>
            <button type="button" className="gallery-btn" onClick={goNext} aria-label="Photo suivante">›</button>
          </>}
        </div>
        <div className="photo-viewer__image" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}
          onTouchCancel={() => { touchStart.current = null }}>
          {expanded && photo}
        </div>
        <p className="photo-viewer__caption" role="status" aria-atomic="true">
          <span className="visually-hidden">Image {currentIndex + 1} sur {total} · </span>
          {caption ?? title}
        </p>
      </dialog>
    </section>
  )
}
