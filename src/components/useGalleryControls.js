import { useRef } from "react"

export function useGalleryControls(currentIndex, total, onSelect, strip) {
  const touchStart = useRef(null)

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
    if (strip && !event.currentTarget.matches("dialog")) strip.current.children[next].focus()
    else if (event.target.closest(".photo-viewer__image")) event.currentTarget.querySelector(".gallery-close").focus()
    if (next !== currentIndex) onSelect(next)
  }

  const goPrev = () => onSelect(currentIndex === 0 ? total - 1 : currentIndex - 1)
  const goNext = () => onSelect(currentIndex === total - 1 ? 0 : currentIndex + 1)

  const handleTouchStart = (event) => {
    touchStart.current = event.touches.length === 1 ? event.touches[0] : null
  }

  const handleTouchEnd = (event) => {
    const start = touchStart.current
    touchStart.current = null
    const end = event.changedTouches[0]
    if (total < 2 || !start || !end || end.identifier !== start.identifier) return
    const dx = end.clientX - start.clientX
    const dy = end.clientY - start.clientY
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) goNext()
      else goPrev()
    }
  }

  return {
    navigate, goPrev, goNext,
    touch: {
      onTouchStart: handleTouchStart,
      onTouchEnd: handleTouchEnd,
      onTouchCancel: () => { touchStart.current = null },
    },
  }
}
