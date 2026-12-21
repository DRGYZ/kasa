import { NavLink, Link, useLocation } from "react-router-dom"
import { assetPath } from "../utils/assetPath"

export default function Header() {
  const { pathname, search, state } = useLocation()
  // Keep the catalogue query on this history entry. A gallery's photo
  // parameter belongs to the detail page and must never become a filter.
  const catalogueSearch = pathname === "/" ? search : state?.catalogueSearch ?? ""
  const catalogue = { pathname: "/", search: catalogueSearch }

  return (
    <header className="header">
      <div className="header__inner">
        <Link to={catalogue} className="header__brand" aria-label="Accueil Kasa">
          <img className="header__logo" src={assetPath("images/logo.png")} alt="Kasa" />
          <span className="header__tag">Paris &amp; Île-de-France</span>
        </Link>

        <nav className="header__nav" aria-label="Navigation principale">
          <NavLink to={catalogue} end className={({ isActive }) => (isActive ? "active" : "")}>
            Accueil
          </NavLink>
          <NavLink to="/about" state={{ catalogueSearch }} className={({ isActive }) => (isActive ? "active" : "")}>
            À propos
          </NavLink>
        </nav>
      </div>
    </header>
  )
}
