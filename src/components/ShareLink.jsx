import { shareAddress } from "../utils/shareAddress"

export default function ShareLink({ route, title, label, children }) {
  function selectLink(event) {
    const field = event.currentTarget
    requestAnimationFrame(() => {
      if (document.activeElement === field) field.select()
    })
  }

  return (
    <details className="share-link">
      <summary>{title}</summary>
      <label>
        {label}
        <input type="text" readOnly value={shareAddress(route)} onFocus={selectLink} onClick={selectLink} />
      </label>
      {children}
    </details>
  )
}
