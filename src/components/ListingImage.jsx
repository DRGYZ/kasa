import { useRef, useState } from "react"
import placeholder from "../assets/photo-unavailable.svg"

export default function ListingImage({ src, alt, retryable = false, ...props }) {
  const [failedSource, setFailedSource] = useState(null)
  const unavailable = failedSource === src
  const image = useRef(null)

  function retry() {
    image.current.focus({ preventScroll: true })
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
        onError={unavailable ? undefined : () => setFailedSource(src)}
      />
      {retryable && unavailable && (
        <button type="button" className="gallery-retry" onClick={retry}>
          Recharger la photo
        </button>
      )}
    </>
  )
}
