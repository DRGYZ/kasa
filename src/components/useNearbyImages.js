import { useEffect, useRef, useState } from "react"

// All catalogue cards share the same viewport and prefetch distance.
// A detached card must not receive notifications from an earlier search.
const pending = new Map()
let observer

function reveal(entries) {
  for (const { target, isIntersecting } of entries) {
    if (isIntersecting && target.isConnected) pending.get(target)?.(true)
  }
}

export function useNearbyImages(eager) {
  const card = useRef(null)
  const [approached, setApproached] = useState(eager)
  const visible = eager || approached || typeof IntersectionObserver === "undefined"

  useEffect(() => {
    if (visible) return
    const node = card.current
    // A card can fetch three full photos and an avatar. Start near the
    // fold without automatically fetching another entire row.
    observer ??= new IntersectionObserver(reveal, { rootMargin: "144px 0px" })
    pending.set(node, setApproached)
    observer.observe(node)
    return () => {
      observer.unobserve(node)
      pending.delete(node)
      if (!pending.size) {
        observer.disconnect()
        observer = undefined
      }
    }
  }, [visible])

  return [card, visible]
}
