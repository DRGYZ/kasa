import ShareLink from "../components/ShareLink"
import SwapChoice from "../components/SwapChoice"
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { retainedRoom, sharedRoom } from "../utils/roomViews"
import { readSelection, withSelection } from "../utils/comparison"
import SearchSuggestions from "../components/SearchSuggestions"
import EquipmentFilters from "../components/EquipmentFilters"
import Comparison from "../components/Comparison"
import { useLocation, useSearchParams } from "react-router-dom"
import Banner from "../components/Banner"
import HousingCard from "../components/HousingCard"
import logements from "../data/logements.json"
import { matchesSectorFilter } from "../utils/location"
import { areas, catalogueResults, filterParams, FILTER_DEFS } from "../utils/catalogue"

export default function Home({ photos, onPhoto, compact, setCompact }) {
  const [params, setParams] = useSearchParams()
  const comparison = readSelection(params)
  const [lastChange, setLastChange] = useState(null)
  const canUndo = lastChange && lastChange.after.length === comparison.length &&
    lastChange.after.every((entry, index) => entry === comparison[index])

  const { state, pathname, search } = useLocation()

  // Filters already replace this history entry. Commit the photo positions
  // with them instead of spending a second history write on each change.
  function updateCatalogue(next, previousFilters = state?.previousFilters, roomLabel = state?.room) {
    const room = retainedRoom(readSelection(next), roomLabel)
    setParams(next, { replace: true, preventScrollReset: true, state: { photoPositions: photos, room, previousFilters } })
  }

  // Group rapid thumbnail presses. A subsequent filter change saves the
  // latest choices immediately and cancels this pending write.
  const lastWrite = useRef(-Infinity)
  useEffect(() => {
    if (!Object.keys(photos).length || JSON.stringify(state?.photoPositions) === JSON.stringify(photos)) return
    function save() {
      // The address changes before a filter transition commits. The next
      // render will save against that new address, never replay the old one.
      if ((window.location.hash.slice(1) || "/") !== pathname + search) return
      lastWrite.current = performance.now()
      setParams(params, {
        replace: true, preventScrollReset: true, state: { ...state, photoPositions: photos },
      })
    }
    const wait = 350 - (performance.now() - lastWrite.current)
    if (wait <= 0) return save()
    const timer = setTimeout(save, wait)
    return () => clearTimeout(timer)
  }, [params, photos, state, setParams, pathname, search])

  // Adding a second listing inserts the full table above the cards. Keep
  // the pressed button in place without moving visitors using the table.
  const results = useRef(null)
  const anchor = useRef(null)
  useLayoutEffect(() => {
    const saved = anchor.current
    anchor.current = null
    // Wait for the new controls to mount before returning focus after a swap or removal.
    if (saved?.focusId) {
      document.getElementById(saved.focusId)?.focus()
      return
    }
    if (saved?.target) {
      saved.target.focus()
      return
    }
    if (!saved?.button?.isConnected) return
    const delta = saved.button.getBoundingClientRect().top - saved.top
    if (delta) window.scrollBy({ top: delta, behavior: "instant" })
  }, [params])

  // Only keep the last edit while the catalogue is mounted. A new search
  // is independent of the shortlist, so undo never rewinds filters or photos.
  function changeSelection(updated, card) {
    const removed = comparison.find(item => !updated.includes(item))
    const shared = sharedRoom(params, comparison)
    const lostRoom = !retainedRoom(updated, shared?.label ?? state?.room)
    setLastChange(removed ? {
      removed, before: comparison, after: updated, card,
      piece: lostRoom ? shared?.slug : null,
      room: lostRoom ? state?.room : null,
    } : null)
    updateCatalogue(withSelection(params, updated))
  }

  function changeRoom(room) {
    // Once the visitor chooses or closes another view, undo should only
    // restore the listing, even when the new view has since been closed.
    setLastChange(change => change && { ...change, piece: null, room: null })
    const next = new URLSearchParams(params)
    next.delete("piece")
    updateCatalogue(next, state?.previousFilters, room)
  }

  function undoSelection() {
    const next = withSelection(params, lastChange.before)
    if (!next.has("piece") && !state?.room && lastChange.piece) next.set("piece", lastChange.piece)
    anchor.current = { focusId: `selection-${lastChange.removed.id}` }
    setLastChange(null)
    updateCatalogue(next, state?.previousFilters, state?.room ?? lastChange.room)
  }

  function toggleListing(listing, button) {
    if (button) anchor.current = { button, top: button.getBoundingClientRect().top }
    const updated = comparison.includes(listing)
      ? comparison.filter(item => item !== listing)
      : [...comparison, listing]
    changeSelection(updated, button ? listing : null)
  }

  function viewComparison() {
    const heading = document.querySelector("#comparison h2")
    heading.focus({ preventScroll: true })
    heading.scrollIntoView?.({ block: "start" })
  }

  function moveFirst(item) {
    // The move button disappears. Keep focus on the same listing's link.
    anchor.current = { target: document.getElementById(`selection-${item.id}`) }
    const ordered = [item, ...comparison.filter(other => other !== item)]
    changeSelection(ordered)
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

  const { activeFilter, wider, topRated, selected, matching, ratedCount, countsWithout, filteredListings, invalidFilters } = catalogueResults(params)
  const filtered = topRated || selected.length > 0 || activeFilter !== "all"
  const exhausted = filteredListings.length > 0 && comparison.length < 3 &&
    filteredListings.every(item => comparison.includes(item))
  const suggest = exhausted || !filteredListings.length
  const requested = params.getAll("comparer").length
  const partial = requested !== comparison.length
  const invalidRoom = params.has("piece") && !sharedRoom(params, comparison)

  function recoverFilters(sector, amenities, rating = topRated) {
    // Keep only the criteria, so undo never replaces a newer shortlist.
    const previous = filterParams(new URLSearchParams(), activeFilter, selected, topRated)
    updateCatalogue(filterParams(params, sector, amenities, rating), previous.toString())
    document.querySelector(".filter-meta").focus()
  }

  function changeFilters(sector, amenities, rating = topRated, base = params) {
    updateCatalogue(filterParams(base, sector, amenities, rating), null)
  }

  function restoreFilters() {
    const previous = catalogueResults(new URLSearchParams(state.previousFilters))
    changeFilters(previous.activeFilter, previous.selected, previous.topRated)
    document.querySelector(".filter-meta").focus()
  }

  // Keep the action beside the edited card. If filters hide that card,
  // the same action stays available above the comparison.
  const undoCard = canUndo && filteredListings.includes(lastChange.card) ? lastChange.card : null
  const undoControl = canUndo && (
    <div className="selection-undo">
      <span role="status">Retiré du comparatif · {lastChange.removed.title}</span>
      <button type="button" className="filter-pill filter-undo" onClick={undoSelection}>
        {lastChange.after.length === lastChange.before.length ? "Annuler le remplacement" : "Annuler le retrait"}
      </button>
    </div>
  )

  return (
    <main className="home">
      <Banner
        className="banner--home"
        eyebrow={`${logements.length} annonces fictives`}
        title="Chez vous, partout et ailleurs"
        subtitle="Jusqu’à 3 logements à comparer."
      />

      {(invalidFilters || partial || invalidRoom) && (
        <div className="catalogue-notice">
          <div role="status">
            {invalidFilters && <p>Certains filtres du lien sont inconnus ou répétés. Vérifiez les critères affichés.</p>}
            {invalidRoom && <p>La vue demandée est indisponible pour cette sélection.</p>}
            {partial && <p>{comparison.length
              ? `Comparatif partiel. ${comparison.length} annonce${comparison.length > 1 ? "s" : ""} sur ${requested} retenue${comparison.length > 1 ? "s" : ""} (3 annonces distinctes maximum).`
              : "Aucune annonce du comparatif partagé n’est disponible."}</p>}
          </div>
          <button type="button" className="filter-pill" onClick={() => {
            const valid = withSelection(params, comparison)
            if (invalidRoom) valid.delete("piece")
            changeFilters(activeFilter, selected, topRated, valid)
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
          Note 5/5
          {topRated && <span className="visually-hidden">Résultats sans ce filtre</span>}
          <span className="filter-pill__count">{topRated && <span aria-hidden="true">→ </span>}{ratedCount}</span>
        </button>
        <div className="catalogue-view">
          <p className="filter-meta" role="status" tabIndex={-1}>
            {filteredListings.length} logement{filteredListings.length > 1 ? "s" : ""} affiché{filteredListings.length > 1 ? "s" : ""}
          </p>
          <button type="button" className="filter-pill compact-toggle" aria-pressed={compact}
            onClick={() => setCompact(!compact)}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M1 3h2m2 0h10M1 8h2m2 0h10M1 13h2m2 0h10" stroke="currentColor" strokeWidth="2" />
            </svg>
            Liste compacte
          </button>
        </div>
        {state?.previousFilters && (
          <button type="button" className="filter-pill filter-undo" onClick={restoreFilters}>
            Rétablir mes filtres
          </button>
        )}
      </div>

      <EquipmentFilters selected={selected} countsWithout={countsWithout} listings={filteredListings}
        onChange={options => changeFilters(activeFilter, options)}
        filtered={filtered}
        onReset={() => recoverFilters("all", [], false)} />
      {(topRated || selected.length > 0) && (
        <small className="filter-hint">→ Nombre de logements si vous retirez ce filtre</small>
      )}

      {filtered && (
        <ShareLink
          route={"/?" + filterParams(new URLSearchParams(), activeFilter, selected, topRated)}
          title="Partager uniquement mes filtres"
          label="Lien de recherche sans les logements sélectionnés"
        />
      )}
      {comparison.length > 0 && (
        <button type="button" className="jump-results" onClick={() => {
          results.current.focus({ preventScroll: true })
          results.current.scrollIntoView({ block: "start" })
        }}>
          {exhausted ? "Trouver un autre logement" : filteredListings.length ? "Passer le comparatif et voir les annonces" : "Voir les recherches proches"}
          <span aria-hidden="true"> ↓</span>
        </button>
      )}

      {!undoCard && undoControl}
      <Comparison hasChoices={!suggest} photos={photos} listings={comparison} onRemove={removeListing} onMoveFirst={moveFirst} onRoomChange={changeRoom}
        sector={activeFilter} selected={selected} topRated={topRated}
        onInclude={option => recoverFilters(option.sector, option.amenities, option.topRated)} />

      {suggest && (
        <SearchSuggestions target={results} sector={activeFilter} amenities={selected} topRated={topRated}
          wider={wider} matching={matching} excluded={exhausted ? comparison : []} onChoose={recoverFilters} />
      )}
      <section className="home__grid" data-compact={compact || undefined} aria-label="Annonces Kasa" tabIndex={-1}
        ref={suggest ? null : results}>
        {filteredListings.map((item, index) => (
          <HousingCard
            key={item.id}
            compact={compact}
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
            loading={!comparison.length && index === 0 ? "eager" : "lazy"}
          >
            {undoCard === item && undoControl}
            {comparison.length === 3 && !comparison.includes(item) && (
              <SwapChoice selection={comparison} listing={item} onSwap={updated => {
                anchor.current = { focusId: `compare-${item.id}` }
                changeSelection(updated, item)
              }} />
            )}
          </HousingCard>
        ))}
      </section>
    </main>
  )
}
