import { CatalogueRoute, useCatalogueRoute } from "./useCatalogueContext"
import listings from "../data/logements.json"
import { useCallback, useLayoutEffect, useRef, useState } from "react"
import { HashRouter, Routes, Route, useLocation, useNavigationType } from "react-router-dom"
import Header from "../components/Header"
import Footer from "../components/Footer"

import Home from "../pages/Home"
import About from "../pages/About"
import Housing from "../pages/Housing"
import Error from "../pages/Error"

// Keep search and slide updates in place. Route changes start at the top
// unless the visitor is returning to a specific catalogue entry.
function RouteFocus() {
  const { pathname, state, search } = useLocation()
  const action = useNavigationType()
  const previous = useRef(null)

  // Paper layouts hide the catalogue and can clamp the page offset to zero,
  // even when a native print command was issued from the photo viewer.
  useLayoutEffect(() => {
    let top
    function remember() { top = window.scrollY }
    function restore() {
      if (top !== undefined) window.scrollTo({ top, behavior: "instant" })
      top = undefined
    }
    window.addEventListener("beforeprint", remember)
    window.addEventListener("afterprint", restore)
    return () => {
      window.removeEventListener("beforeprint", remember)
      window.removeEventListener("afterprint", restore)
    }
  }, [pathname])

  useLayoutEffect(() => {
    const from = previous.current
    const samePage = from?.pathname === pathname
    // A pasted shortlist or photo is a new hash entry, even on the same
    // page. Local updates replace the current entry and keep focus.
    // A reload can retain thumbnail positions in history.state, even for
    // a shared URL. Those positions shouldn't suppress the initial focus.
    const shared = (!from || !state) && action === "POP" && (pathname === "/" || pathname.startsWith("/housing/"))
    if (samePage && !shared) return
    const main = document.querySelector("main")
    const title = main?.querySelector("h1")?.textContent
    document.title = pathname === "/" ? "Kasa · Catalogue de démonstration" : `${title || "Logement"} · Kasa`
    if (main) main.tabIndex = -1
    previous.current = { pathname, state }
    // A public comparison can replace a detail route in the same tab.
    // Back to the original search still takes precedence over its deep link.
    const newComparison = shared && pathname === "/" && from?.state?.catalogueSearch !== search
    if (!from || samePage || newComparison) {
      // Jump straight to a shared room or shortlist. Keep mixed links at
      // the top so filter choices and recovery notices remain visible.
      const params = new URLSearchParams(search)
      const destination = params.has("piece")
        ? document.querySelector('.room-views__toggle[aria-expanded="true"]')
        : document.getElementById("comparison-title")
      if (shared && destination && [...params.keys()].every(key => key === "comparer" || key === "piece")
          && params.getAll("comparer").length === document.querySelectorAll("#comparison article").length) {
        // On reload, scroll restoration can run after React has aligned
        // the deep link. Only override it during this initial page load.
        if (!from && document.readyState !== "complete" && window.history.scrollRestoration === "auto") {
          window.history.scrollRestoration = "manual"
          window.addEventListener("pageshow", () => requestAnimationFrame(() => {
            window.history.scrollRestoration = "auto"
          }), { once: true })
        }
        destination.focus({ preventScroll: true })
        destination.scrollIntoView?.({ block: "start" })
      } else if (from && main) {
        // The previous control can be far below new search criteria,
        // a partial-link notice or the requested photo.
        main.focus({ preventScroll: true })
        document.documentElement.scrollTop = 0
      }
      return
    }

    const returnId = action === "POP" ? from.state?.originId : state?.originId
    const detailOrigin = action === "POP" && pathname.startsWith("/housing/") && from.state?.detailOrigin
    const focusId = pathname === "/" ? returnId : detailOrigin
    const target = focusId && document.getElementById(focusId)
    if (target) {
      target.focus({ preventScroll: true })
      target.scrollIntoView?.({ block: "center" })
      return
    }

    if (main) {
      main.focus({ preventScroll: true })
      document.documentElement.scrollTop = 0
    }
  }, [pathname, state, search, action])
  return null
}

// Full-document Back can rebuild the app instead of restoring the DOM.
// Accept only positions in the current catalogue, never image URLs.
function restorePhotos(saved) {
  if (!saved || performance.getEntriesByType?.("navigation")[0]?.type !== "back_forward") return {}
  const photos = {}
  for (const { id, pictures } of listings) {
    const index = saved[id]
    if (Number.isInteger(index) && index > 0 && index < pictures.length) photos[id] = index
  }
  return photos
}

export default function AppRouter() {
  // Filter inputs and quick successive actions read directly from the route.
  // Keep the controlled values in sync with each hash change.
  return <HashRouter unstable_useTransitions={false}><AppRoutes /></HashRouter>
}

function AppRoutes() {
  const catalogue = useCatalogueRoute()
  const { location } = catalogue
  const { state } = location
  const action = useNavigationType()
  // A pasted catalogue hash can replace the view without unmounting Home.
  // Start fresh panels and undo history, but retain local photo and layout
  // preferences. In-page filter changes use REPLACE and keep their controls.
  const [visit, setVisit] = useState({ location, revision: 0 })
  if (location.pathname === "/" && !state && action === "POP" && visit.location !== location) {
    setVisit({ location, revision: visit.revision + 1 })
  }
  // Retain explicit photo choices while cards are filtered out or unmounted.
  // Shared catalogue URLs still contain only filters and the comparison.
  const [compact, setCompact] = useState(false)
  const [photos, setPhotos] = useState(() => restorePhotos(state?.photoPositions))
  const rememberPhoto = useCallback((id, index) => {
    setPhotos(previous => (previous[id] ?? 0) === index ? previous : { ...previous, [id]: index })
  }, [])

  return (
    <CatalogueRoute.Provider value={catalogue}>
      <RouteFocus />
      <button className="skip-link" type="button" onClick={() => document.querySelector("main")?.focus()}>
        Aller au contenu
      </button>
      <Header />

      <Routes>
        <Route path="/" element={<Home key={visit.revision} compact={compact} setCompact={setCompact} photos={photos} onPhoto={rememberPhoto} />} />
        <Route path="/about" element={<About />} />
        <Route path="/housing/:id" element={<Housing photos={photos} onPhoto={rememberPhoto} />} />
        <Route path="/404" element={<Error />} />
        <Route path="*" element={<Error />} />
      </Routes>

      <Footer />
    </CatalogueRoute.Provider>
  )
}
