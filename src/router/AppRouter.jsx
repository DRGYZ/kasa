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

  useLayoutEffect(() => {
    const from = previous.current
    if (from?.pathname === pathname) return
    const main = document.querySelector("main")
    const title = main?.querySelector("h1")?.textContent
    document.title = pathname === "/" ? "Kasa · Catalogue de démonstration" : `${title || "Logement"} · Kasa`
    if (main) main.tabIndex = -1
    previous.current = { pathname, state }
    if (!from) {
      // A shared shortlist contains just the chosen IDs. Leave mixed links
      // at the top so filter choices and recovery notices remain visible.
      const params = new URLSearchParams(search)
      const title = document.getElementById("comparison-title")
      if (title && !state && [...params.keys()].every(key => key === "comparer")
          && params.getAll("comparer").length === document.querySelectorAll("#comparison article").length) {
        title.focus({ preventScroll: true })
        title.scrollIntoView?.({ block: "start" })
      }
      return
    }

    const returnId = action === "POP" ? from.state?.originId : state?.originId
    const target = pathname === "/" && returnId && document.getElementById(returnId)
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

export default function AppRouter() {
  // Retain explicit photo choices while cards are filtered out or unmounted.
  // Shared catalogue URLs still contain only filters and the comparison.
  const [photos, setPhotos] = useState({})
  const rememberPhoto = useCallback((id, index) => {
    setPhotos(previous => (previous[id] ?? 0) === index ? previous : { ...previous, [id]: index })
  }, [])

  return (
    <HashRouter>
      <RouteFocus />
      <button className="skip-link" type="button" onClick={() => document.querySelector("main")?.focus()}>
        Aller au contenu
      </button>
      <Header />

      <Routes>
        <Route path="/" element={<Home photos={photos} onPhoto={rememberPhoto} />} />
        <Route path="/about" element={<About />} />
        <Route path="/housing/:id" element={<Housing photos={photos} onPhoto={rememberPhoto} />} />
        <Route path="/404" element={<Error />} />
        <Route path="*" element={<Error />} />
      </Routes>

      <Footer />
    </HashRouter>
  )
}
