// Build from the page path so incoming filters and analytics parameters stay private.
export default function ShareLink({ route, title, label, children }) {
  const share = new URL(window.location.href)
  share.search = ""
  share.hash = route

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
        <input type="text" readOnly value={share.href} onFocus={selectLink} onClick={selectLink} />
      </label>
      {children}
    </details>
  )
}
