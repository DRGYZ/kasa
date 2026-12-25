import { saveData } from "../utils/saveData"
import { useState } from "react"

export default function HostAvatar({ name, picture, className }) {
  const [failed, setFailed] = useState(null)
  if (saveData || !picture || failed === picture) {
    const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("")
    return <span className={`${className} host-initials`} aria-hidden="true">{initials}</span>
  }

  return (
    <img
      className={className}
      src={picture}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setFailed(picture)}
    />
  )
}
