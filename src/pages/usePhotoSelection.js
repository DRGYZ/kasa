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
  const index = photos[id] ?? linkedIndex
  const pending = useRef()
  const lastWrite = useRef(-Infinity)

  // A direct link or history traversal takes priority over a pending photo.
  useLayoutEffect(() => {
    if (navigation === "POP" && listing) {
      clearTimeout(pending.current)
      onPhoto(id, linkedIndex)
    }
  }, [navigation, key, listing, id, linkedIndex, onPhoto])
  useLayoutEffect(() => () => clearTimeout(pending.current), [id])

  function selectPhoto(nextIndex) {
    if (nextIndex === index && !invalid) return
    // Keep the image, catalogue and share link immediate. Holding an arrow
    // can otherwise exhaust WebKit’s limit on history writes.
    onPhoto(id, nextIndex)
    function writePhoto() {
      const next = new URLSearchParams(params)
      if (nextIndex === 0) next.delete("photo")
      else next.set("photo", String(nextIndex + 1))
      lastWrite.current = performance.now()
      setParams(next, { replace: true, state, preventScrollReset: true })
    }
    clearTimeout(pending.current)
    const wait = 160 - (performance.now() - lastWrite.current)
    if (wait > 0) pending.current = setTimeout(writePhoto, wait)
    else writePhoto()
  }

  return { index, invalid, selectPhoto }
}
