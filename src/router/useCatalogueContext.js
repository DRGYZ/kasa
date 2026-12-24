import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState } from "react"
import { flushSync } from "react-dom"
import { useLocation, useSearchParams } from "react-router-dom"

export const CatalogueRoute = createContext(null)
const interval = 450
const burst = 16

// A long run of key repeats can exhaust WebKit's history budget. Offer a
// burst of immediate replacements, then coalesce edits while every control,
// comparison and outgoing link continues to use the latest selection.
export function useCatalogueRoute() {
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const nextWrite = useRef(0)
  const [draft, setDraft] = useState(null)
  const pending = draft?.base === location ? draft : null
  if (draft && !pending) setDraft(null)

  const commit = useCallback(({ params, state }) => {
    nextWrite.current = Math.max(performance.now(), nextWrite.current) + interval
    setParams(params, { replace: true, preventScrollReset: true, state })
  }, [setParams])

  const replace = useCallback((params, state) => {
    const edit = { base: location, params, state }
    const due = nextWrite.current - burst * interval
    if (due <= performance.now()) commit(edit)
    else setDraft({ ...edit, due })
  }, [location, commit])

  useLayoutEffect(() => {
    if (!pending) return
    // Save before following a link so Back returns to this exact search.
    // A pasted hash or a Back navigation owns its own address.
    function flush() {
      if ((window.location.hash.slice(1) || "/") === location.pathname + location.search) commit(pending)
    }
    function follow(event) {
      if (event.target.closest("a[href]")) flush()
    }
    // Finish the timed route update before another press can create a
    // draft against the old location and lose it on the next render.
    const timer = setTimeout(() => flushSync(flush), pending.due - performance.now())
    document.addEventListener("click", follow, true)
    window.addEventListener("pagehide", flush)
    return () => {
      clearTimeout(timer)
      document.removeEventListener("click", follow, true)
      window.removeEventListener("pagehide", flush)
    }
  }, [pending, location, commit])

  // Keep visit-only choices in router state. A detail page's photo
  // parameter is never a catalogue filter.
  const state = pending?.state ?? location.state
  const query = pending?.params.toString()
  const search = pending ? (query ? "?" + query : "") : location.search
  const context = {
    catalogueSearch: location.pathname === "/" ? search : state?.catalogueSearch ?? "",
    previousFilters: state?.previousFilters,
    room: state?.room,
  }
  return { params: pending?.params ?? params, state, replace, location, context }
}

export function useCatalogueContext() {
  return useContext(CatalogueRoute).context
}
