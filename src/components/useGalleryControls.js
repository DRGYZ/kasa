import { useRef } from "react"

export function useGalleryControls(currentIndex, total, onSelect, strip) {
  const touchStart = useRef(null)

  function navigate(event) {
    if (event.shiftKey || event.altKey || event.metaKey || event.ctrlKey) return
    let next = {
      ArrowLeft: (currentIndex + total - 1) % total,
      ArrowRight: (currentIndex + 1) % total,
      Home: 0,
      End: total - 1,
    }[event.key]
    // Read the rendered column count only for vertical navigation.
    // The numbered grid reflows with text size and the regular mobile
    // strip needs to leave Up and Down available for page scrolling.
    if (strip && !event.currentTarget.matches("dialog") && ["ArrowUp", "ArrowDown"].includes(event.key)) {
      const buttons = Array.from(strip.current.children)
      const columns = buttons.findIndex(button => button.offsetTop !== buttons[0].offsetTop)
      if (columns < 1) return
      const row = Math.floor(currentIndex / columns) + (event.key === "ArrowUp" ? -1 : 1)
      if (row < 0 || row * columns >= total) return
      next = Math.min(row * columns + currentIndex % columns, total - 1)
    }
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
      // A horizontal swipe on the catalogue cover must not also open its link.
      if (event.cancelable) event.preventDefault()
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
