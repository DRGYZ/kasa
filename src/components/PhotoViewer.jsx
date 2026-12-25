import { useRef } from "react"
import { createPortal } from "react-dom"

export default function PhotoViewer({ title, trigger, className, controls, currentIndex, total, caption, children, onExpanded }) {
  const viewer = useRef(null)
  const opener = useRef(null)
  const { navigate, goPrev, goNext, touch } = controls
  return (
    <>
      <button type="button" className={className} aria-haspopup="dialog" ref={opener}
        onClick={() => {
          onExpanded?.(true)
          viewer.current.showModal()
        }}>
        {trigger}
      </button>
      {createPortal(
        <dialog className="photo-viewer" ref={viewer} aria-label={title} onKeyDown={navigate}
          onClose={() => {
            if (viewer.current?.open) return
            onExpanded?.(false)
            opener.current?.focus({ preventScroll: true })
          }}>
          <div className="photo-viewer__toolbar">
            <button type="button" className="gallery-close" onClick={() => viewer.current.close()}>Fermer</button>
            <span aria-hidden="true">{currentIndex + 1} / {total}</span>
            {total > 1 && <>
              <button type="button" className="gallery-btn" onClick={goPrev} aria-label="Photo précédente">‹</button>
              <button type="button" className="gallery-btn" onClick={goNext} aria-label="Photo suivante">›</button>
            </>}
          </div>
          <div className="photo-viewer__image" {...touch}>
            {children}
          </div>
          <p className="photo-viewer__caption" role="status" aria-atomic="true">
            <span className="visually-hidden">Image {currentIndex + 1} sur {total} · </span>
            {caption}
          </p>
        </dialog>,
        document.body,
      )}
    </>
  )
}
