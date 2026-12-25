// @vitest-environment jsdom
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import logements from "../data/logements.json"
import AppRouter from "./AppRouter"

let root
let container

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  container = document.createElement("div")
  document.body.append(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  window.history.replaceState(null, "", "/")
  vi.unstubAllGlobals()
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

async function visit(path) {
  window.history.replaceState(null, "", `/#${path}`)
  await act(async () => root.render(<AppRouter />))
}

function galleryButton(label) {
  return container.querySelector(`button[aria-label="${label}"]`)
}

function findButtonByText(selector, label) {
  return [...container.querySelectorAll(selector)].find((btn) =>
    btn.textContent.includes(label),
  )
}

describe("Page d'accueil et comparaison", () => {
  it("observe les cartes éloignées ensemble et libère celles qui quittent la recherche", async () => {
    const observers = []
    vi.stubGlobal("IntersectionObserver", class {
      pending = new Set()
      constructor(callback) {
        this.notify = target => callback([{ target, isIntersecting: true }])
        observers.push(this)
      }
      observe(node) { this.pending.add(node) }
      unobserve(node) { this.pending.delete(node) }
      disconnect() { this.pending.clear() }
    })
    await visit("/")
    expect(observers).toHaveLength(2)
    const extras = observers.find(item => item.pending.size === logements.length)
    const covers = observers.find(item => item !== extras)
    expect(covers.pending.size).toBe(logements.length - 1)
    expect(container.querySelectorAll(".card__img")).toHaveLength(1)
    const [revealed, removed] = covers.pending
    expect(revealed.querySelector("img")).toBeNull()
    act(() => covers.notify(revealed))
    expect(revealed.querySelectorAll("img")).toHaveLength(1)
    expect(revealed.querySelector(".host-initials")).toBeTruthy()
    expect(covers.pending.has(revealed)).toBe(false)
    expect(extras.pending.has(revealed)).toBe(true)
    act(() => extras.notify(revealed))
    expect(revealed.querySelectorAll(".triptych__thumb img")).toHaveLength(2)
    expect(revealed.querySelector(".host-mini img")).toBeTruthy()
    expect(extras.pending.has(revealed)).toBe(false)
    act(() => findButtonByText(".filter-pill", "Hors Paris").click())
    for (const observer of observers) {
      expect(observer.pending.has(removed)).toBe(false)
      act(() => observer.notify(removed))
    }
    expect(removed.querySelector("img")).toBeNull()
    expect(observers).toHaveLength(2)
  })

  it("attend que les cartes approchent avant de charger les photos sous un comparatif partagé", async () => {
    let notify
    vi.stubGlobal("IntersectionObserver", class {
      constructor(callback) { notify = callback }
      observe() {}
      unobserve() {}
      disconnect() {}
    })
    await visit("/?comparer=c67ab8a7&comparer=b9123946")
    expect(container.querySelector(".comparison table")).toBeTruthy()
    expect(container.querySelectorAll(".dir-a-card img")).toHaveLength(0)
    const first = container.querySelector(".dir-a-card")
    act(() => notify([{ target: first, isIntersecting: true }]))
    expect(first.querySelector("img")).toBeTruthy()
    expect(container.querySelectorAll(".card__img")).toHaveLength(1)
  })

  it("respecte le lieu exact et revient au secteur sans perdre la comparaison", async () => {
    await visit("/?secteur=la-defense&comparer=c67ab8a7")
    const select = container.querySelector(".area-select")
    expect(select.value).toBe("la-defense")
    expect(container.querySelectorAll(".dir-a-card")).toHaveLength(1)
    expect(container.querySelector(".dir-a-card__title").textContent).toBe("Loft à La Défense")
    act(() => findButtonByText(".filter-pill", "Paris Rive Droite").click())
    expect(select.value).toBe("all")
    expect(location.hash).toContain("secteur=rive-droite")
    expect(location.hash).toContain("comparer=c67ab8a7")
  })

  it("restaure les équipements du lien et combine les deux orthographes du Wi-Fi", async () => {
    await visit("/?equipement=wifi")
    const wifi = logements.filter(({ equipments }) =>
      equipments.some((name) => ["WIFI", "Wi-fi"].includes(name)),
    )
    expect(container.querySelectorAll(".dir-a-card")).toHaveLength(wifi.length)
    act(() => container.querySelectorAll(".amenities input")[1].click())
    expect(location.hash).toContain("equipement=parking")
    expect(container.querySelectorAll(".dir-a-card")).toHaveLength(
      wifi.filter(({ equipments }) => equipments.includes("Parking")).length,
    )
    act(() => findButtonByText(".amenities > .filter-pill", "Réinitialiser").click())
    expect(container.querySelectorAll(".dir-a-card")).toHaveLength(logements.length)
  })

  it("compte les logements compatibles avec chaque équipement dans le secteur et la note", async () => {
    await visit("/?secteur=rive-gauche&note=5")
    const counts = container.querySelectorAll(".amenities .filter-pill__count")
    expect(counts[3].textContent).toBe("0")
    act(() => container.querySelector(".rating-filter").click())
    const count = counts[3].textContent
    act(() => container.querySelectorAll(".amenities input")[3].click())
    expect(container.querySelectorAll(".dir-a-card")).toHaveLength(Number(count))
  })

  it("explique les suggestions par mots-clés sans les présenter comme des voisins", async () => {
    await visit("/housing/5323c29b")
    const suggestions = container.querySelectorAll(".nearby a")
    expect(suggestions).toHaveLength(3)
    expect(suggestions[0].getAttribute("href")).toContain("2cf259e1")
    expect(suggestions[0].querySelector("small").textContent).toBe("Paris 11e · Marais · Studio")
    expect(container.querySelector("#nearby-title").textContent).toContain("mots-clés")
  })

  it("privilégie les annonces du même arrondissement avant les mots-clés", async () => {
    await visit("/housing/7af00cd6")
    expect(container.querySelectorAll(".nearby a")).toHaveLength(2)
    expect(container.querySelector(".nearby small")).toBeNull()
    expect(container.querySelector("#nearby-title").textContent).toContain("Paris 11e")
  })

  it("affiche les mêmes libellés dans les filtres et sur la fiche", async () => {
    const listing = logements.find(item => item.equipments.includes("WIFI"))
    await visit(`/housing/${listing.id}`)
    expect(container.querySelector(".amenity-list").textContent).toContain("Wi-Fi")
  })

  it("remplace une photo inaccessible puis charge la suivante", async () => {
    await visit("/")
    const listing = logements.find(({ pictures }) => pictures.length > 1)
    const thumbnail = galleryButton(`Photo suivante · 2 sur ${listing.pictures.length} · ${listing.title}`)
    const lead = thumbnail.closest(".dir-a-card").querySelector(".triptych__lead img")
    act(() => lead.dispatchEvent(new Event("error")))
    expect(lead.alt).toContain("Photo indisponible")
    expect(lead.nextElementSibling.textContent).toContain("Salon avec canapé gris")
    act(() => thumbnail.click())
    expect(lead.getAttribute("src")).toBe(listing.pictures[1])
    expect(lead.alt).toContain("chaussons")
    expect(lead.closest("a").querySelector(".listing-image-caption")).toBeNull()
    expect(lead.closest("a").getAttribute("aria-description")).toBe(lead.alt)
  })

  it("ajoute depuis la fiche et place le focus sur le nouveau choix sans perdre le secteur", async () => {
    await visit("/?secteur=paris-11e&comparer=unknown&comparer=c67ab8a7")
    const id = container.querySelector(".compare-toggle").id.slice("compare-".length)
    await act(async () => container.querySelector(".card-cta").click())
    await act(async () => container.querySelector(".detail-comparison").click())
    expect(location.hash).toContain("secteur=paris-11e")
    expect(location.hash).not.toContain("unknown")
    expect(document.activeElement.id).toBe(`selection-${id}`)
    expect(container.querySelectorAll(".comparison article")).toHaveLength(2)
  })

  it("explique les écarts avec les filtres sans retirer les annonces", async () => {
    await visit("/?secteur=paris-17e&note=5&equipement=wifi&comparer=c67ab8a7&comparer=b9123946")
    const matches = () => [...container.querySelectorAll(".comparison__match")].map(el => el.textContent)
    expect(matches()).toEqual(["Correspond à vos filtres", "Hors résultats · autre secteur · note inférieure à 5/5"])
    act(() => container.querySelectorAll(".amenities input")[1].click())
    expect(matches()[0]).toBe("Hors résultats · sans mention de Parking")
    act(() => container.querySelector(".amenities > .filter-pill").click())
    expect(matches()).toEqual([])
    expect(container.querySelectorAll(".comparison article")).toHaveLength(2)
  })

  it("place les différences recherchées en tête et garde les équipements communs à part", async () => {
    await visit("/?equipement=wifi&equipement=parking&comparer=c67ab8a7&comparer=b9123946")
    const first = () => container.querySelector(".comparison tbody th").textContent
    expect(first()).toBe("ParkingVotre filtre")
    expect(container.querySelectorAll(".comparison__priority")).toHaveLength(1)
    act(() => container.querySelectorAll(".amenities input")[1].click())
    expect(first()).toBe("Cuisine équipée")
    expect(container.querySelector(".comparison__priority")).toBeNull()
  })

  it("réintègre le comparatif en gardant les critères communs et les deux choix", async () => {
    await visit("/?secteur=paris-17e&note=5&equipement=wifi&equipement=parking&comparer=c67ab8a7&comparer=b9123946")
    const recovery = container.querySelector(".comparison__recovery")
    expect(recovery.textContent).toContain("Paris Rive Droite")
    expect(recovery.textContent).toContain("Parking, note 5/5")
    act(() => recovery.querySelector("button").click())
    expect(location.hash).toContain("equipement=wifi")
    expect(location.hash).toContain("secteur=rive-droite")
    expect(location.hash).not.toMatch(/parking|note=/)
    expect(container.querySelectorAll(".comparison article")).toHaveLength(2)
    expect(container.querySelector(".comparison__recovery")).toBeNull()
    expect(container.querySelector("#listing-c67ab8a7")).toBeTruthy()
    expect(container.querySelector("#listing-b9123946")).toBeTruthy()
    expect(document.activeElement.classList.contains("filter-meta")).toBe(true)
  })

  it("répare le lien en gardant les critères et les annonces valides", async () => {
    await visit("/?secteur=paris-11e&equipement=wifi&equipement=unknown&comparer=unknown&comparer=c67ab8a7")
    expect(container.querySelectorAll(".catalogue-notice p")).toHaveLength(2)
    act(() => container.querySelector(".catalogue-notice button").click())
    expect(container.querySelector(".catalogue-notice")).toBeNull()
    expect(location.hash).not.toContain("unknown")
    expect(location.hash).toContain("comparer=c67ab8a7")
    expect(location.hash).toContain("secteur=paris-11e")
    expect(location.hash).toContain("equipement=wifi")
    expect(document.activeElement.classList.contains("filter-meta")).toBe(true)
  })

  it("ne compte que les logements encore disponibles pour compléter le comparatif", async () => {
    await visit("/?secteur=ecouen&comparer=af6d2d48&comparer=7cbb378e")
    const nearby = findButtonByText(".no-matches button", "Hors Paris » · +3 autres logements")
    expect(findButtonByText(".no-matches button", "Tous les secteurs · +18 autres logements")).toBeTruthy()
    act(() => nearby.click())
    expect(container.querySelectorAll(".dir-a-card")).toHaveLength(5)
    expect(container.querySelectorAll(".comparison article")).toHaveLength(2)
    expect(container.querySelector(".no-matches")).toBeNull()
  })

  it("évite de proposer uniquement un logement déjà retenu quand la recherche est vide", async () => {
    await visit("/?secteur=paris-14e&note=5&comparer=cb2f9222")
    expect(container.querySelector(".no-matches").textContent).toContain("Aucun logement")
    expect(findButtonByText(".no-matches button", "Retirer note")).toBeUndefined()
    expect(findButtonByText(".comparison__recovery button", "Inclure ce logement")).toBeTruthy()
    act(() => findButtonByText(".no-matches button", "Paris Rive Gauche » · +1 autre logement").click())
    expect(container.querySelectorAll('.dir-a-card .compare-toggle[aria-pressed="false"]')).toHaveLength(1)
    expect(container.querySelector(".no-matches")).toBeNull()
    expect(location.hash).toContain("note=5")
    expect(location.hash).toContain("comparer=cb2f9222")
  })

  it("élargit Écouen aux communes hors Paris sans perdre le Wi-Fi ni le comparatif", async () => {
    await visit("/?secteur=ecouen&equipement=wifi&comparer=c67ab8a7")
    const wider = findButtonByText(".no-matches button", "Élargir à « Hors Paris » · +4 autres logements")
    act(() => wider.click())
    expect(container.querySelectorAll(".dir-a-card")).toHaveLength(4)
    expect(location.hash).toContain("secteur=grand-paris")
    expect(location.hash).toContain("equipement=wifi")
    expect(location.hash).toContain("comparer=c67ab8a7")
    expect(document.activeElement.classList.contains("filter-meta")).toBe(true)
  })

  it("compare trois logements distincts indépendamment des filtres", async () => {
    const ids = logements.slice(0, 4).map(({ id }) => id)
    await visit("/?comparer=unknown&comparer=" + [ids[0], ...ids].join("&comparer="))
    expect(container.querySelectorAll(".comparison article")).toHaveLength(3)
    expect(container.querySelectorAll(".comparison thead th")).toHaveLength(4)
    expect(container.querySelectorAll(".compare-toggle")).toHaveLength(3)
    expect(container.querySelectorAll('.compare-toggle[aria-pressed="true"]')).toHaveLength(3)
    expect(container.querySelectorAll(".view-comparison")).toHaveLength(logements.length)
    act(() => findButtonByText(".filter-pill", "Paris Rive Gauche").click())
    expect(container.querySelectorAll(".comparison article")).toHaveLength(3)
    act(() => container.querySelector(".comparison button").click())
    expect(container.querySelectorAll(".comparison article")).toHaveLength(2)
    expect(location.hash).not.toContain(ids[0])
    expect(document.activeElement.id).toBe(`selection-${ids[1]}`)
    expect(container.querySelectorAll(".compare-toggle")).toHaveLength(
      container.querySelectorAll(".dir-a-card").length,
    )
  })

  it("combine la note et le secteur, y compris depuis un ancien lien", async () => {
    await visit("/?secteur=top-rated")
    expect(container.querySelectorAll(".dir-a-card")).toHaveLength(5)
    act(() => findButtonByText(".filter-pill", "Paris Rive Gauche").click())
    expect(container.querySelectorAll(".dir-a-card")).toHaveLength(1)
    expect(location.hash).toContain("note=5")
    expect(location.hash).toContain("secteur=rive-gauche")
    act(() => container.querySelector(".rating-filter").click())
    expect(container.querySelectorAll(".dir-a-card")).toHaveLength(4)
  })

  it("retire uniquement le critère choisi après un résultat vide", async () => {
    await visit("/?secteur=rive-gauche&note=5&equipement=desk")
    expect(container.querySelectorAll(".dir-a-card")).toHaveLength(0)
    act(() => findButtonByText(".no-matches button", "Retirer Bureau · 1 logement").click())
    expect(container.querySelectorAll(".dir-a-card")).toHaveLength(1)
    expect(location.hash).not.toContain("desk")
  })

  it("retrouve le catalogue après une visite de la page À propos depuis une photo", async () => {
    const query = "?secteur=paris-11e&comparer=c67ab8a7"
    await visit("/" + query)
    act(() => container.querySelector(".triptych__thumb").click())
    await act(async () => container.querySelector(".card-cta").click())
    expect(location.hash).toContain("photo=2")
    await act(async () => container.querySelector('.header__nav a[href="#/about"]').click())
    expect(location.hash).toBe("#/about")
    expect(container.querySelector("h1").textContent).toBe("À propos de Kasa")
    await act(async () => container.querySelector(".header__brand").click())
    expect(location.hash).toBe("#/" + query)
    expect(container.querySelector(".card-cta").hash).toContain("?photo=2")
    expect(container.querySelectorAll(".comparison article")).toHaveLength(1)
    expect(container.querySelectorAll(".dir-a-card")).toHaveLength(3)
  })

  it("filtre les annonces par secteur", async () => {
    await visit("/")
    expect(container.querySelectorAll(".dir-a-card")).toHaveLength(20)

    act(() => findButtonByText(".filter-pill", "Paris Rive Gauche").click())
    expect(container.querySelectorAll(".dir-a-card")).toHaveLength(4)

    act(() => findButtonByText(".filter-pill", "Tous").click())
    expect(container.querySelectorAll(".dir-a-card")).toHaveLength(20)
  })

  it("conserve le focus sur le bouton après avoir changé la photo principale", async () => {
    await visit("/")

    const listing = logements.find(({ pictures }) => pictures.length > 1)
    const thumbnail = galleryButton(`Photo suivante · 2 sur ${listing.pictures.length} · ${listing.title}`)
    const lead = thumbnail.closest(".dir-a-card").querySelector(".triptych__lead img")
    expect(lead.getAttribute("src")).toBe(listing.pictures[0])

    thumbnail.focus()
    act(() => thumbnail.click())

    expect(lead.getAttribute("src")).toBe(listing.pictures[1])
    expect(thumbnail.matches(":focus")).toBe(true)
    for (let i = 2; i <= listing.pictures.length; i++) {
      act(() => thumbnail.click())
      expect(lead.getAttribute("src")).toBe(listing.pictures[i % listing.pictures.length])
      expect(document.activeElement).toBe(thumbnail)
    }
    const previous = thumbnail.nextElementSibling
    act(() => previous.click())
    expect(lead.getAttribute("src")).toBe(listing.pictures.at(-1))
  })
})

describe("Fiche logement", () => {
  it("partage uniquement la photo affichée, même après un lien mal formé", async () => {
    const path = `/housing/${logements[0].id}`
    await visit(path + "?photo=999&source=extra")
    const share = container.querySelector(".share-link input")
    expect(new URL(share.value).hash).toBe("#" + path)
    act(() => container.querySelectorAll(".stage-a__thumb")[1].click())
    expect(new URL(share.value).hash).toBe("#" + path + "?photo=2")
  })

  it("réessaie uniquement la photo indisponible sans changer la sélection", async () => {
    const listing = logements.find(item => item.pictures.length >= 2)
    const address = `/housing/${listing.id}?photo=2`
    await visit(address)
    const photo = container.querySelector(".slideshow__img")
    const thumbnail = container.querySelector(".stage-a__thumb.is-active")
    const otherPhoto = container.querySelector(".stage-a__thumb:not(.is-active) img")
    act(() => thumbnail.querySelector("img").dispatchEvent(new Event("error")))
    expect(thumbnail.querySelector("img").getAttribute("src")).not.toBe(listing.pictures[1])
    act(() => photo.dispatchEvent(new Event("error")))
    expect(photo.alt).toContain("Photo indisponible")
    act(() => container.querySelector(".gallery-retry").click())
    expect(photo.getAttribute("src")).toBe(listing.pictures[1])
    // A second failed request must not retry all of its previews.
    expect(thumbnail.querySelector("img").getAttribute("src")).not.toBe(listing.pictures[1])
    act(() => photo.dispatchEvent(new Event("error")))
    expect(thumbnail.querySelector("img").getAttribute("src")).not.toBe(listing.pictures[1])
    act(() => container.querySelector(".gallery-retry").click())
    act(() => photo.dispatchEvent(new Event("load")))
    expect(thumbnail.querySelector("img").getAttribute("src")).toBe(listing.pictures[1])
    expect(container.querySelector(".stage-a__thumb:not(.is-active) img")).toBe(otherPhoto)
    expect(document.activeElement).toBe(photo)
    expect(container.querySelector(".gallery-retry")).toBeNull()
    expect(location.hash).toBe("#" + address)
  })

  it("retire les panneaux repliés de la navigation", async () => {
    await visit(`/housing/${logements[0].id}`)
    const button = container.querySelector(".collapse__header")
    const panel = document.getElementById(button.getAttribute("aria-controls"))
    for (let i = 0; i < 2; i++) {
      expect(panel.hasAttribute("inert")).toBe(button.getAttribute("aria-expanded") === "false")
      act(() => button.click())
    }
  })

  it("échange une annonce depuis la grille et garde les filtres et le focus", async () => {
    const [a, b, c] = logements
    const query = [a, b, c].map(item => "comparer=" + item.id).join("&")
    await visit("/?secteur=rive-droite&" + query)
    const panel = container.querySelector(".dir-a-card .swap-choice")
    const card = panel.closest("article")
    const title = card.querySelector("h2").textContent
    await act(async () => panel.querySelector("summary").click())
    await act(async () => panel.querySelectorAll("button")[1].click())
    const links = [...container.querySelectorAll(".comparison article a")]
    expect(links.map(link => link.textContent)).toEqual([a.title, title, c.title])
    expect(document.activeElement).toBe(card.querySelector(".compare-toggle"))
    expect(location.hash).toContain("secteur=rive-droite")
  })

  it("remplace uniquement le choix désigné et conserve la photo et le filtre", async () => {
    const [a, b, c] = logements
    const query = [a, b, c].map(item => "comparer=" + item.id).join("&")
    await visit("/?secteur=rive-droite&" + query)
    await act(async () => container.querySelector(".room-views__toggle").click())
    const room = container.querySelector(".room-views__choices [aria-pressed=true]").textContent
    const card = [...container.querySelectorAll(".dir-a-card")].find(el => !el.querySelector(".compare-toggle"))
    const title = card.querySelector("h2").textContent
    await act(async () => card.querySelector(".card-cta").click())
    act(() => galleryButton("Image suivante").click())
    const choices = container.querySelectorAll(".swap-choice a")
    expect(choices).toHaveLength(3)
    expect(choices[1].textContent).toContain(b.title)
    await act(async () => choices[1].click())
    const links = [...container.querySelectorAll(".comparison article a")]
    expect(links.map(link => link.textContent)).toEqual([a.title, title, c.title])
    expect(links[1].hash).toContain("?photo=2")
    expect(container.querySelector(".room-views__choices [aria-pressed=true]").textContent.split(" ")[0]).toBe(room.split(" ")[0])
    expect(document.activeElement).toBe(links[1])
    expect(location.hash).toContain("secteur=rive-droite")
  })

  it("ouvre la photo choisie et conserve le comparatif au retour", async () => {
    const listing = logements.find(({ pictures }) => pictures.length > 2)
    const query = `?comparer=${listing.id}`
    await visit("/" + query)
    const thumb = galleryButton(`Photo suivante · 2 sur ${listing.pictures.length} · ${listing.title}`)
    act(() => thumb.click())
    await act(async () => thumb.closest(".dir-a-card").querySelector(".card-cta").click())
    expect(location.hash).toContain("?photo=2")
    expect(container.querySelector(".slideshow img").getAttribute("src")).toBe(listing.pictures[1])
    act(() => galleryButton("Image suivante").click())
    expect(location.hash).toContain("?photo=3")
    await act(async () => container.querySelector(".detail-crumb").click())
    expect(location.hash).toBe("#/" + query)
    expect(container.querySelector(".card__img").getAttribute("src")).toBe(listing.pictures[2])
    expect(container.querySelector(".comparison article a").hash).toContain("?photo=3")
    expect(container.querySelectorAll(".comparison article")).toHaveLength(1)
  })

  it.each([
    ["frigo", "0979876d", "Frigo américain"],
    ["lit", "bc6f7112", "Lit king size"],
  ])("repère le filtre %s même si seul le modèle précis est annoncé", async (filter, id, label) => {
    await visit(`/?equipement=${filter}&comparer=${id}&comparer=b9123946`)
    const row = container.querySelector(".comparison tbody tr")
    expect(row.querySelector("th").textContent).toBe(label + "Votre filtre")
    expect([...row.querySelectorAll("td")].map(cell => cell.getAttribute("aria-label"))).toEqual(["Oui", "Non indiqué"])
    expect(container.querySelectorAll(".comparison__priority")).toHaveLength(1)
  })

  it("rapproche les frigos annoncés sans masquer la précision du modèle", async () => {
    await visit("/?equipement=frigo&comparer=0979876d&comparer=c67ab8a7")
    const matches = [...container.querySelectorAll(".comparison__match")]
    expect(matches.map(el => el.textContent)).toEqual(["Correspond à vos filtres", "Correspond à vos filtres"])
    expect(container.querySelector(".comparison > p").textContent).toContain("Frigo")
    const rows = [...container.querySelectorAll(".comparison tbody th")].map(el => el.textContent)
    expect(rows.filter(name => name.startsWith("Frigo"))).toEqual(["Frigo américain"])
  })

  it("ouvre les critères du nouveau lien sans réutiliser l’annulation du catalogue précédent", async () => {
    await visit("/?comparer=c67ab8a7&comparer=b9123946")
    await act(async () => container.querySelector(".compact-toggle").click())
    await act(async () => container.querySelector(".comparison article button").click())
    expect(container.querySelector(".selection-undo")).toBeTruthy()
    await act(async () => {
      history.pushState(null, "", "/#/?comparer=b9123946&equipement=lift")
      window.dispatchEvent(new PopStateEvent("popstate"))
    })
    expect(container.querySelector(".equipment-toggle").getAttribute("aria-expanded")).toBe("true")
    expect(container.querySelector(".selection-undo")).toBeNull()
    expect(container.querySelector(".compact-toggle").getAttribute("aria-pressed")).toBe("true")
    await act(async () => container.querySelector(".equipment-toggle").click())
    await act(async () => container.querySelector(".rating-filter").click())
    expect(container.querySelector(".equipment-toggle").getAttribute("aria-expanded")).toBe("false")
  })

  it("partage les filtres valides seuls sans la pièce ni les choix privés", async () => {
    await visit("/?secteur=rive-gauche&note=5&equipement=wifi&equipement=wifi&equipement=inconnu&comparer=c67ab8a7&comparer=b9123946&piece=cuisine&source=extra")
    const field = () => container.querySelector(".home > .share-link input")
    expect(new URL(field().value).hash).toBe("#/?note=5&secteur=rive-gauche&equipement=wifi")
    await act(async () => container.querySelector(".rating-filter").click())
    expect(new URL(field().value).hash).toBe("#/?secteur=rive-gauche&equipement=wifi")
    expect(location.hash).toContain("piece=cuisine")
    expect(container.querySelectorAll(".comparison article")).toHaveLength(2)
  })

  it("rétablit le dernier logement retiré sans revenir aux anciens filtres", async () => {
    await visit("/?comparer=c67ab8a7")
    await act(async () => container.querySelector(".comparison article button").click())
    expect(container.querySelector(".comparison")).toBeNull()
    await act(async () => container.querySelector(".rating-filter").click())
    await act(async () => container.querySelector(".selection-undo button").click())
    expect(location.hash).toContain("note=5")
    expect(location.hash).toContain("comparer=c67ab8a7")
    expect(document.activeElement.id).toBe("selection-c67ab8a7")
    expect(container.querySelector(".selection-undo")).toBeNull()
  })

  it("respecte la fermeture des photos après le retrait du seul logement avec cuisine", async () => {
    await visit("/?comparer=c67ab8a7&comparer=b9123946&comparer=f72a452f&piece=cuisine")
    const toggle = () => container.querySelector(".room-views__toggle")
    expect(toggle().getAttribute("aria-expanded")).toBe("true")
    await act(async () => container.querySelector(".comparison article button").click())
    expect(location.hash).not.toContain("piece=")
    expect(toggle().getAttribute("aria-expanded")).toBe("false")
    await act(async () => toggle().click())
    await act(async () => toggle().click())
    await act(async () => container.querySelector(".rating-filter").click())
    await act(async () => container.querySelector(".selection-undo button").click())
    expect(location.hash).toContain("comparer=c67ab8a7")
    expect(location.hash).not.toContain("piece=")
    expect(toggle().getAttribute("aria-expanded")).toBe("false")
  })

  it("ne rétablit pas un ancien retrait après un nouvel ajout", async () => {
    await visit("/?comparer=c67ab8a7&comparer=b9123946")
    await act(async () => container.querySelector(".comparison article button").click())
    expect(container.querySelector(".selection-undo")).toBeTruthy()
    await act(async () => container.querySelector("#compare-bc6f7112").click())
    expect(container.querySelector(".selection-undo")).toBeNull()
    expect(location.hash).not.toContain("c67ab8a7")
  })

  it("place le logement en tête dans le tableau et les photos sans perdre les critères", async () => {
    await visit("/?secteur=paris-11e&comparer=c67ab8a7&comparer=46d188c5&comparer=bc6f7112&piece=cuisine")
    await act(async () => container.querySelectorAll(".comparison__first")[1].click())
    const params = new URLSearchParams(location.hash.split("?")[1])
    const order = ["bc6f7112", "c67ab8a7", "46d188c5"]
    expect(params.getAll("comparer")).toEqual(order)
    expect(params.get("secteur")).toBe("paris-11e")
    expect(params.get("piece")).toBe("cuisine")
    expect(document.activeElement.id).toBe("selection-bc6f7112")
    expect(document.activeElement.getAttribute("aria-label")).toMatch(/Logement 1 sur 3$/)
    expect([...container.querySelectorAll(".room-views__grid a")].map(link => link.id)).toEqual(order.map(id => "room-" + id))
    const columns = [...container.querySelectorAll(".comparison thead th[aria-label]")]
    expect(columns.map(th => th.getAttribute("aria-label"))).toEqual(order.map(id => logements.find(item => item.id === id).title))
  })

  it("suit la cuisine entre annonces sans ajouter le comparatif au lien de la fiche", async () => {
    await visit("/?comparer=c67ab8a7&comparer=46d188c5&comparer=bc6f7112&piece=cuisine")
    await act(async () => container.querySelector("#room-c67ab8a7").click())
    const links = container.querySelectorAll(".room-tour a")
    expect(links[0].hash).toBe("#/housing/46d188c5?photo=3")
    expect(links[1].hash).toBe("#/housing/bc6f7112?photo=4")
    await act(async () => links[1].click())
    expect(location.hash).toBe("#/housing/bc6f7112?photo=4")
    await act(async () => container.querySelector(".stage-a__thumb").click())
    await act(async () => container.querySelector(".room-tour__return").click())
    expect(location.hash).toBe("#/housing/bc6f7112?photo=4")
    expect(document.activeElement.getAttribute("aria-pressed")).toBe("true")
    expect(container.querySelector(".room-tour a").hash).toBe("#/housing/c67ab8a7?photo=3")
    await act(async () => container.querySelector(".detail-crumb").click())
    expect(document.activeElement.id).toBe("room-bc6f7112")
  })

  it("conserve la photo d’un lien direct lors de l’ajout au comparatif", async () => {
    const listing = logements.find(item => item.pictures.length >= 3)
    const address = `/housing/${listing.id}?photo=3`
    await visit(address)
    await act(async () => container.querySelector(".detail-comparison").click())
    expect(container.querySelector(".comparison article a").hash).toBe("#" + address)
    expect(container.querySelector(".card__img").getAttribute("src")).toBe(listing.pictures[2])
    expect(location.hash).not.toContain("photo=")
  })

  it.each(["999", "2e0", "0x2", "2&photo=3", ""])("signale un lien photo invalide (%s)", async value => {
    const listing = logements[0]
    await visit(`/housing/${listing.id}?photo=${value}`)
    expect(container.querySelector(".photo-notice")).not.toBeNull()
    expect(container.querySelector(".slideshow img").getAttribute("src")).toBe(listing.pictures[0])
    act(() => galleryButton("Image suivante").click())
    expect(container.querySelector(".photo-notice")).toBeNull()
    expect(location.hash).toBe(`#/housing/${listing.id}?photo=2`)
  })

  it("regroupe les changements rapides sans retarder la photo ni le lien partagé", async () => {
    const listing = logements.find(item => item.pictures.length >= 4)
    const path = `/housing/${listing.id}`
    await visit(path)
    vi.useFakeTimers()
    try {
      const next = galleryButton("Image suivante")
      const count = listing.pictures.length
      const changes = count * 5 + 3
      for (let i = 0; i < changes; i++) act(() => next.click())
      expect(container.querySelector(".slideshow__img").getAttribute("src")).toBe(listing.pictures[3])
      expect(container.querySelector(".share-link input").value).toContain("?photo=4")
      act(() => vi.advanceTimersByTime(500))
      expect(location.hash).toBe("#" + path + "?photo=4")
      act(() => next.click())
      act(() => window.dispatchEvent(new Event("pagehide")))
      expect(location.hash).toBe("#" + path + (count === 4 ? "" : "?photo=5"))
      act(() => next.click())
      act(() => container.querySelector(".detail-crumb").click())
      act(() => vi.advanceTimersByTime(5000))
      expect(location.hash).toBe("#/")
    } finally {
      vi.useRealTimers()
    }
  })

  it("ignore une erreur tardive sur la photo précédente", async () => {
    const listing = logements.find(({ pictures }) => pictures.length > 1)
    await visit(`/housing/${listing.id}`)
    const previous = container.querySelector(".slideshow__img")
    act(() => galleryButton("Image suivante").click())
    act(() => previous.dispatchEvent(new Event("error")))
    const active = container.querySelector(".slideshow__img")
    expect(active.getAttribute("src")).toBe(listing.pictures[1])
    expect(container.querySelector(".gallery-loading")).not.toBeNull()
    expect(container.querySelector(".gallery-retry")).toBeNull()
    act(() => active.dispatchEvent(new Event("load")))
    expect(container.querySelector(".gallery-loading")).toBeNull()
  })

  it("revient à la dernière photo puis à la première", async () => {
    const listing = logements.find(({ pictures }) => pictures.length > 1)
    await visit(`/housing/${listing.id}`)
    const photo = () => container.querySelector(".slideshow__img")
    expect(photo().getAttribute("src")).toBe(listing.pictures[0])

    act(() => galleryButton("Image précédente").click())
    expect(photo().getAttribute("src")).toBe(listing.pictures.at(-1))
    expect(container.querySelector('p[role="status"]').textContent).toBe(
      `Image ${listing.pictures.length} sur ${listing.pictures.length} · ${photo().alt}`,
    )

    act(() => galleryButton("Image suivante").click())
    expect(photo().getAttribute("src")).toBe(listing.pictures[0])
  })

  it("saute à une miniature et replie/déplie Description", async () => {
    const listing = logements.find(({ pictures }) => pictures.length > 2)
    await visit(`/housing/${listing.id}`)
    const photo = () => container.querySelector(".slideshow__img")

    act(() => galleryButton(`Afficher la photo 2 sur ${listing.pictures.length}`).click())
    expect(photo().getAttribute("src")).toBe(listing.pictures[1])
    expect(container.querySelector('p[role="status"]').textContent).toBe(
      `Image 2 sur ${listing.pictures.length} · ${photo().alt}`,
    )

    const descToggle = findButtonByText(".collapse__header", "Description")
    expect(descToggle.getAttribute("aria-expanded")).toBe("true")
    act(() => descToggle.click())
    expect(descToggle.getAttribute("aria-expanded")).toBe("false")
  })

  it("masque la navigation pour une seule photo", async () => {
    const listing = logements.find(({ pictures }) => pictures.length === 1)
    await visit(`/housing/${listing.id}`)
    expect(container.querySelector(".slideshow img").getAttribute("src")).toBe(listing.pictures[0])
    expect(galleryButton("Image suivante")).toBeNull()
    expect(galleryButton("Image précédente")).toBeNull()
  })

  it("redirige un identifiant inconnu vers la page 404", async () => {
    await visit("/housing/logement-inexistant")
    expect(window.location.hash).toBe("#/404")
    expect(container.querySelector("main h1").textContent).toBe("404")
    expect(container.querySelector("main a").getAttribute("href")).toBe("#/")
  })
})
