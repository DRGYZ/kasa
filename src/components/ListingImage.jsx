import { useState } from "react"
import placeholder from "../assets/photo-unavailable.svg"

export default function ListingImage({ src, alt, ...props }) {
  const [failedSource, setFailedSource] = useState(null)
  const unavailable = failedSource === src

  return (
    <img
      {...props}
      src={unavailable ? placeholder : src}
      alt={unavailable && alt ? `${alt} · Photo indisponible` : alt}
      onError={unavailable ? undefined : () => setFailedSource(src)}
    />
  )
}
