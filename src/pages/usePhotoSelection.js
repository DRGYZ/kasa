import { useLayoutEffect, useRef } from "react"
import { useLocation, useNavigationType, useSearchParams } from "react-router-dom"

export function usePhotoSelection(listing, photos, onPhoto) {
  const { state, key } = useLocation()
  const id = listing?.id
  const navigation = useNavigationType()
  const [params, setParams] = useSearchParams()
  const values = params.getAll("photo")
  const number = Number(values[0])
  const invalid = values.length > 0 && (
    values.length !== 1 || !/^[1-9]\d*$/.test(values[0]) || number > listing?.pictures.length
  )
  const linkedIndex = values.length && !invalid ? number - 1 : 0
  // Room links can deliberately point to a different photo than the card.
  // Only in-place gallery changes can be ahead of the throttled URL.
  const index = navigation === "REPLACE" ? photos[id] ?? linkedIndex : linkedIndex
  const cancelPending = useRef()
  const lastWrite = useRef(-Infinity)

  // A direct link or history traversal takes priority over a pending photo.
  useLayoutEffect(() => {
    if (navigation !== "REPLACE" && listing) {
      cancelPending.current?.()
      lastWrite.current = -Infinity
      onPhoto(id, linkedIndex)
    }
  }, [navigation, key, listing, id, linkedIndex, onPhoto])
  useLayoutEffect(() => () => cancelPending.current?.(), [id])

  function selectPhoto(nextIndex) {
    if (nextIndex === index && !invalid) return
    // Keep the image, catalogue and share link immediate. Holding an arrow
    // can otherwise exhaust WebKit’s limit on history writes.
    onPhoto(id, nextIndex)
    function writePhoto() {
      cancelPending.current?.()
      const next = new URLSearchParams(params)
      if (nextIndex === 0) next.delete("photo")
      else next.set("photo", String(nextIndex + 1))
      lastWrite.current = performance.now()
      setParams(next, { replace: true, state, preventScrollReset: true })
    }
    cancelPending.current?.()
    const wait = 160 - (performance.now() - lastWrite.current)
    if (wait <= 0) return writePhoto()

    // A link may leave the detail page during the throttle window. Update
    // this entry before the router pushes another so Back keeps the photo.
    function beforeLink(event) {
      if (event.target.closest?.("a[href]")) writePhoto()
    }
    const timer = setTimeout(writePhoto, wait)
    document.addEventListener("click", beforeLink, true)
    cancelPending.current = () => {
      clearTimeout(timer)
      document.removeEventListener("click", beforeLink, true)
      cancelPending.current = undefined
    }
  }

  return { index, invalid, selectPhoto }
}
