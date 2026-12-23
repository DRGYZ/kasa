import { useRef, useState } from "react"
import placeholder from "../assets/photo-unavailable.svg"

export default function ListingImage({ src, alt, showCaptionOnError = false, retryable = false, onRetry, ...props }) {
  const [failedSource, setFailedSource] = useState(null)
  const unavailable = failedSource === src
  const image = useRef(null)
  const [loaded, setLoaded] = useState(false)

  function retry() {
    image.current.focus({ preventScroll: true })
    setLoaded(false)
    setFailedSource(null)
    onRetry?.(src)
  }

  return (
    <>
      <img
        {...props}
        ref={image}
        tabIndex={retryable ? -1 : undefined}
        src={unavailable ? placeholder : src}
        alt={unavailable && alt ? `${alt} · Photo indisponible` : alt}
        onLoad={retryable && !unavailable ? () => setLoaded(true) : undefined}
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
