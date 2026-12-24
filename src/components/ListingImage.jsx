import { useEffect, useRef, useState } from "react"
import placeholder from "../assets/photo-unavailable.svg"

// A room preview, catalogue card and gallery may all show the same file.
// Only failed previews listen, and only a successful gallery load can
// revive them. No retry loop, retained URLs or changes to button focus.
const galleryLoads = new EventTarget()

export default function ListingImage({ src, alt, showCaptionOnError = false, retryable = false, ...props }) {
  const [failedSource, setFailedSource] = useState(null)
  const unavailable = failedSource === src
  const image = useRef(null)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (!unavailable || retryable) return
    const refresh = () => setFailedSource(null)
    galleryLoads.addEventListener(src, refresh)
    return () => galleryLoads.removeEventListener(src, refresh)
  }, [src, unavailable, retryable])

  function ready() {
    setLoaded(true)
    galleryLoads.dispatchEvent(new Event(src))
  }

  function retry() {
    image.current.focus({ preventScroll: true })
    setLoaded(false)
    setFailedSource(null)
  }

  return (
    <>
      <img
        {...props}
        ref={image}
        tabIndex={retryable ? -1 : undefined}
        src={unavailable ? placeholder : src}
        alt={unavailable && alt ? `${alt} · Photo indisponible` : alt}
        onLoad={retryable && !unavailable ? ready : undefined}
        onError={unavailable ? undefined : () => setFailedSource(src)}
      />
      {showCaptionOnError && unavailable && (
        <span className="listing-image-caption" aria-hidden="true">{alt}</span>
      )}
      {retryable && !loaded && !unavailable && (
        <span className="gallery-loading" role="status">Chargement de la photo…</span>
      )}
      {retryable && unavailable && (
        <button type="button" className="gallery-retry" onClick={retry}>
          Recharger la photo
        </button>
      )}
    </>
  )
}
