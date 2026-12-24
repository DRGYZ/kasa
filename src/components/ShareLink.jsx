import { useId, useRef, useState } from "react"
import { shareAddress } from "../utils/shareAddress"

function CopyAction({ address, field }) {
  const attempt = useRef(0)
  const [message, setMessage] = useState("")

  async function copy(event) {
    const button = event.currentTarget
    button.focus({ preventScroll: true })
    const current = ++attempt.current
    setMessage("")
    try {
      await navigator.clipboard.writeText(address)
      if (current === attempt.current && button.isConnected) setMessage("Lien copié.")
    } catch {
      if (current !== attempt.current || !button.isConnected) return
      setMessage("Copie automatique indisponible. Copiez le lien dans le champ.")
      if (document.activeElement === button) {
        field.current.focus()
        field.current.select()
      }
    }
  }

  return (
    <>
      <button type="button" className="share-link__copy" onClick={copy}>Copier le lien</button>
      <span role="status">{message}</span>
    </>
  )
}

export default function ShareLink({ route, title, label, children }) {
  const address = shareAddress(route)
  const id = useId()
  const field = useRef(null)

  function selectLink(event) {
    const field = event.currentTarget
    requestAnimationFrame(() => {
      if (document.activeElement === field) field.select()
    })
  }

  return (
    <details className="share-link">
      <summary>{title}</summary>
      <label htmlFor={id}>{label}</label>
      <div className="share-link__row">
        <input ref={field} id={id} type="text" readOnly value={address} onFocus={selectLink} onClick={selectLink} />
        <CopyAction key={address} address={address} field={field} />
      </div>
      {children}
    </details>
  )
}
