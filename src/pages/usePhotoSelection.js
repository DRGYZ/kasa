import { useContext, useLayoutEffect } from "react"
import { CatalogueRoute } from "../router/useCatalogueContext"

export function usePhotoSelection(listing, onPhoto) {
  const { params, state, replace } = useContext(CatalogueRoute)
  const id = listing?.id
  const values = params.getAll("photo")
  const number = Number(values[0])
  const invalid = values.length > 0 && (
    values.length !== 1 || !/^[1-9]\d*$/.test(values[0]) || number > listing?.pictures.length
  )
  const index = values.length && !invalid ? number - 1 : 0

  // The route includes pending edits. A direct room link or Back can
  // therefore override a remembered thumbnail without waiting for a URL write.
  useLayoutEffect(() => {
    if (listing) onPhoto(id, index)
  }, [listing, id, index, onPhoto])

  function selectPhoto(nextIndex) {
    if (nextIndex === index && !invalid) return
    const next = new URLSearchParams(params)
    if (nextIndex === 0) next.delete("photo")
    else next.set("photo", String(nextIndex + 1))
    replace(next, state)
  }

  return { index, invalid, selectPhoto }
}
