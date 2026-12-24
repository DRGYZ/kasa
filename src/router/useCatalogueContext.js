import { useLocation } from "react-router-dom"

// Keep visit-only choices in router state. Only the catalogue query goes
// into the address. A detail page's photo parameter is never a filter.
export function useCatalogueContext() {
  const { pathname, search, state } = useLocation()
  return {
    catalogueSearch: pathname === "/" ? search : state?.catalogueSearch ?? "",
    previousFilters: state?.previousFilters,
    room: state?.room,
  }
}
