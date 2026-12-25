import { useCatalogueContext } from "../router/useCatalogueContext"
import { NavLink, Link } from "react-router-dom"
import { assetPath } from "../utils/assetPath"

export default function Header() {
  const context = useCatalogueContext()
  const catalogue = { pathname: "/", search: context.catalogueSearch }

  return (
    <header className="header">
      <div className="header__inner">
        <Link to={catalogue} state={context} className="header__brand" aria-label="Accueil Kasa">
          <img className="header__logo" src={assetPath("images/logo.png")} alt="Kasa" />
          <span className="header__tag">Paris &amp; Île-de-France</span>
        </Link>

        <nav className="header__nav" aria-label="Navigation principale">
          <NavLink to={catalogue} state={context} end className={({ isActive }) => (isActive ? "active" : "")}>
            Accueil
          </NavLink>
          <NavLink to="/about" state={context} className={({ isActive }) => (isActive ? "active" : "")}>
            À propos
          </NavLink>
        </nav>
      </div>
    </header>
  )
}
