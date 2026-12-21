import { useLayoutEffect, useRef, useState } from "react"
import { readSelection, withSelection } from "../utils/comparison"
import { alternatives } from "../utils/alternatives"
import { amenityOptions } from "../utils/amenities"
import Comparison from "../components/Comparison"
import { useSearchParams } from "react-router-dom"
import Banner from "../components/Banner"
import HousingCard from "../components/HousingCard"
import logements from "../data/logements.json"
import { matchesSectorFilter } from "../utils/location"
import { areas, catalogueResults, equipmentByListing, FILTER_DEFS } from "../utils/catalogue"

export default function Home({ photos, onPhoto }) {
  const [params, setParams] = useSearchParams()
  const comparison = readSelection(params)

  // Adding a second listing inserts the full table above the cards. Keep
  // the pressed button in place without moving visitors using the table.
  const results = useRef(null)
  const anchor = useRef(null)
  useLayoutEffect(() => {
    const saved = anchor.current
    anchor.current = null
    // After removal, wait for the remaining cards to settle before scrolling.
    if (saved?.target) {
      saved.target.focus()
      return
    }
    if (!saved?.button?.isConnected) return
    const delta = saved.button.getBoundingClientRect().top - saved.top
    if (delta) window.scrollBy({ top: delta, behavior: "instant" })
  }, [params])

  function toggleListing(listing, button) {
    if (button) anchor.current = { button, top: button.getBoundingClientRect().top }
    const updated = comparison.includes(listing)
      ? comparison.filter(item => item !== listing)
      : [...comparison, listing]
    setParams(withSelection(params, updated), { replace: true, preventScrollReset: true })
  }

  function viewComparison() {
    const heading = document.querySelector("#comparison h2")
    heading.focus({ preventScroll: true })
    heading.scrollIntoView?.({ block: "start" })
  }

  function removeListing(item) {
    const index = comparison.indexOf(item)
    const neighbor = comparison[index + 1] ?? comparison[index - 1]
    const target = neighbor
      ? document.getElementById(`selection-${neighbor.id}`)
      : document.getElementById(`compare-${item.id}`) ?? document.querySelector(".filter-pill[aria-pressed=true]") ?? document.querySelector(".area-select")
    anchor.current = { target }
    toggleListing(item)
  }

  const { activeFilter, topRated, selected, matching, ratedCount, filteredListings, invalidFilters } = catalogueResults(params)
  const requested = params.getAll("comparer").length
  const partial = requested !== comparison.length
  const [showEquipment, setShowEquipment] = useState(selected.length > 0)

  function recoverFilters(sector, amenities, rating = topRated) {
    changeFilters(sector, amenities, rating)
    document.querySelector(".filter-meta").focus()
  }

  function changeFilters(sector, amenities, rating = topRated, next = new URLSearchParams(params)) {
    next.delete("secteur")
    next.delete("note")
    if (rating) next.set("note", "5")
    next.delete("equipement")
    if (sector !== "all") next.set("secteur", sector)
    amenities.forEach(({ id }) => next.append("equipement", id))
    setParams(next, { replace: true })
  }

  return (
    <main className="home">
      <Banner
        className="banner--home"
        eyebrow={`Île-de-France · ${logements.length} annonces`}
        title="Chez vous, partout et ailleurs"
        subtitle="Comparez trois logements fictifs."
      />

      {(invalidFilters || partial) && (
        <div className="catalogue-notice">
          <div role="status">
            {invalidFilters && <p>Certains filtres du lien sont inconnus ou répétés. Vérifiez les critères affichés.</p>}
            {partial && <p>{comparison.length
              ? `Comparatif partiel. ${comparison.length} annonce${comparison.length > 1 ? "s" : ""} sur ${requested} retenue${comparison.length > 1 ? "s" : ""} (3 annonces distinctes maximum).`
              : "Aucune annonce du comparatif partagé n’est disponible."}</p>}
          </div>
          <button type="button" className="filter-pill" onClick={() => {
            changeFilters(activeFilter, selected, topRated, withSelection(params, comparison))
            document.querySelector(".filter-meta").focus()
          }}>Garder uniquement les choix valides</button>
        </div>
      )}
      <div className="filter-bar">
        <div className="filter-pills" role="group" aria-label="Filtrer par secteur">
          {FILTER_DEFS.map((filter) => (
            <button
              key={filter.id}
              type="button"
              className="filter-pill"
              aria-pressed={activeFilter === filter.id}
              onClick={() => changeFilters(filter.id, selected)}
            >
              <span>{filter.label}</span>
              <span className="filter-pill__count">{matching.filter((item) => matchesSectorFilter(item, filter.id)).length}</span>
            </button>
          ))}
        </div>

        <select
          className="area-select"
          aria-label="Arrondissement ou commune"
          value={areas.some(area => area.id === activeFilter) ? activeFilter : "all"}
          onChange={event => changeFilters(event.target.value, selected)}
        >
          <option value="all">Arrondissement ou commune</option>
          {areas.map(({ id, label }) => (
            <option key={id} value={id}>
              {label} ({matching.filter(item => matchesSectorFilter(item, id)).length})
            </option>
          ))}
        </select>
        <button type="button" className="filter-pill rating-filter" aria-pressed={topRated}
          onClick={() => changeFilters(activeFilter, selected, !topRated)}>
          Note 5/5 <span className="filter-pill__count">{ratedCount}</span>
        </button>
        <p className="filter-meta" role="status" tabIndex={-1}>
          {filteredListings.length} logement{filteredListings.length > 1 ? "s" : ""} affiché{filteredListings.length > 1 ? "s" : ""}
        </p>
      </div>

      <div className="amenities" role="group" aria-label="Équipements indispensables">
        <button type="button" className="equipment-toggle" aria-expanded={showEquipment}
          aria-controls="equipment-options" onClick={() => setShowEquipment(open => !open)}>
          <span>
            Équipements{selected.length > 0 && ` (${selected.length})`}
            {!showEquipment && selected.length > 0 && (
              <small>{selected.map(option => option.label).join(" · ")}</small>
            )}
          </span>
          <span aria-hidden="true">{showEquipment ? "−" : "+"}</span>
        </button>
        <strong>Équipements</strong>
        <div id="equipment-options">
          {amenityOptions.map((option) => (
            <label key={option.id}>
              <input
                type="checkbox"
                checked={selected.includes(option)}
                onChange={(event) => changeFilters(activeFilter, event.target.checked
                  ? [...selected, option]
                  : selected.filter((item) => item !== option))}
              />
              {option.label}
              <span className="filter-pill__count">
                {filteredListings.filter(item => equipmentByListing.get(item).has(option.label)).length}
              </span>
            </label>
          ))}
        </div>
        <button type="button" className="filter-pill" disabled={!topRated && !selected.length && activeFilter === "all"}
          onClick={() => recoverFilters("all", [], false)}>Réinitialiser</button>
      </div>

      {comparison.length > 0 && (
        <button type="button" className="jump-results" onClick={() => {
          results.current.focus({ preventScroll: true })
          results.current.scrollIntoView({ block: "start" })
        }}>
          {filteredListings.length ? "Passer le comparatif et voir les annonces" : "Voir les recherches proches"}
          <span aria-hidden="true"> ↓</span>
        </button>
      )}

      <Comparison photos={photos} listings={comparison} onRemove={removeListing}
        sector={activeFilter} selected={selected} topRated={topRated} />

      {!filteredListings.length && (
        <div className="no-matches" role="region" aria-label="Recherches proches" ref={results} tabIndex={-1}>
          <p>Aucun logement ne réunit ces critères. Essayez une recherche proche.</p>
          {alternatives(logements, activeFilter, selected, topRated).map(option => (
            <button key={option.label} className="filter-pill" type="button"
              onClick={() => recoverFilters(option.sector, option.amenities, option.topRated)}>
              Retirer {option.label} · {option.count} logement{option.count > 1 ? "s" : ""}
            </button>
          ))}
        </div>
      )}
      <section className="home__grid" aria-label="Annonces Kasa" tabIndex={-1}
        ref={filteredListings.length ? results : null}>
        {filteredListings.map((item, index) => (
          <HousingCard
            key={item.id}
            id={item.id}
            title={item.title}
            compared={comparison.includes(item)}
            comparisonCount={comparison.length}
            onViewComparison={viewComparison}
            onCompare={event => toggleListing(item, event.currentTarget)}
            cover={item.cover}
            pictures={item.pictures}
            activePhotoIndex={photos[item.id]}
            onPhoto={onPhoto}
            location={item.location}
            rating={item.rating}
            tags={item.tags}
            host={item.host}
            loading={!comparison.length && index < 2 ? "eager" : "lazy"}
          />
        ))}
      </section>
    </main>
  )
}
