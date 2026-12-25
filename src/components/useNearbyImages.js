import { useEffect, useRef, useState } from "react"

// Share one observer per distance across the catalogue. Images stay mounted
// after their first visit, even when expanding a comparison moves the grid.
function watchCards(rootMargin) {
  const pending = new Map()
  let observer
  return (node, show) => {
    observer ??= new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting && target.isConnected) pending.get(target)?.(true)
      }
    }, { rootMargin })
    pending.set(node, show)
    observer.observe(node)
    return () => {
      observer.unobserve(node)
      pending.delete(node)
      if (!pending.size) {
        observer.disconnect()
        observer = undefined
      }
    }
  }
}

// A row can include nine full-size photos. Start its covers just before
// they appear, then fetch secondary pictures as the row enters the screen.
const approach = watchCards("48px 0px")
const enter = watchCards("0px 0px -16px")

export function useNearbyImages(eager, saveData, compact) {
  const card = useRef(null)
  const [near, setNear] = useState(eager)
  const [entered, setEntered] = useState(false)
  const fallback = typeof IntersectionObserver === "undefined"
  const cover = eager || near || fallback
  const extras = !saveData && (entered || fallback)

  useEffect(() => {
    if (!compact && !cover) return approach(card.current, setNear)
  }, [cover, compact])
  useEffect(() => {
    if (!compact && !extras && !saveData) return enter(card.current, setEntered)
  }, [extras, saveData, compact])

  return [card, cover || extras, extras]
}
