const assert = require('node:assert/strict')
const path = require('node:path')
const engine = process.argv[2] ?? 'chromium'
const motion = process.argv.includes('--motion')
assert(['chromium', 'firefox', 'webkit'].includes(engine), 'Unknown browser engine')
const browserType = require('playwright-core')[engine]

const origin = 'http://localhost'
const root = path.resolve(__dirname, '../dist')

// Chromium emits readable page dictionaries. Check pagination without
// writing files or adding a PDF parser to the project.
async function checkPaper(page, label) {
  if (engine !== 'chromium' || page.viewportSize().width !== 320) return
  await page.evaluate(() => document.fonts.ready)
  for (const format of ['A4', 'Letter']) {
    const pdf = await page.pdf({
      format, margin: { top: '12mm', bottom: '12mm', left: '12mm', right: '12mm' },
    })
    const count = pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length
    assert.equal(count, 1, label + ' on ' + format)
    console.log(format, label, count)
  }
}

async function audit(page, state) {
  if (!process.argv.includes('--axe')) return
  if (!await page.evaluate(() => Boolean(window.axe))) {
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') })
  }
  const issues = await page.evaluate(async () => {
    const { violations } = await window.axe.run()
    return violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => [node.target, node.failureSummary]) }))
  })
  console.log(engine, page.viewportSize().width, state, 'axe', issues.length)
  assert.deepEqual(issues, [])
}

async function check(page, width) {
  await checkStartup(page)
  const last = await checkCatalogue(page, width)
  const { catalogue, comparison } = await checkComparison(page, width)
  const address = origin + '/kasa/#/housing/' + require('../src/data/logements.json')[0].id
  await checkGallery(page, { width, last, catalogue, comparison, address })
  await checkSearchRecovery(page)
  await checkReplacement(page)
  await checkRelatedListings(page)
  await checkRoomTour(page, address)
  await checkDirectPhotos(page, address)
  await checkRapidNavigation(page, width)
}

async function checkStartup(page) {
  await page.route('**/assets/index-*.js', route => route.abort(), { times: 1 })
  const direct = origin + '/kasa/#/?secteur=paris-11e'
  await page.goto(direct)
  await page.getByRole('button', { name: 'Recharger la page' }).click()
  await page.locator('.area-select').waitFor()
  assert.equal(page.url(), direct)
  if (page.viewportSize().width === 320) {
    let resume
    const pendingEntry = new Promise(resolve => { resume = resolve })
    await page.route('**/assets/index-*.js', async route => {
      await pendingEntry
      await route.fallback()
    }, { times: 1 })
    try {
      await page.reload({ waitUntil: 'commit' })
      await page.getByText(/Le chargement prend/).waitFor({ timeout: 7000 })
      assert(await page.locator('#startup-retry').isVisible())
    } finally {
      resume()
    }
    await page.locator('.area-select').waitFor()
    assert.equal(await page.locator('#startup-retry').count(), 0)
    assert.equal(page.url(), direct)
  }
}

async function checkCatalogue(page, width) {
  await page.goto(origin + '/kasa/')
  const skip = page.locator('.skip-link')
  await skip.waitFor({ state: 'attached' })
  await page.keyboard.press('Tab')
  await page.locator('.skip-link:focus').waitFor()
  await page.keyboard.press('Enter')
  await page.locator('main:focus').waitFor()
  if (width === 320) {
    await page.evaluate(() => document.fonts.ready)
    assert(await page.evaluate(() => {
      const center = selector => {
        const rect = document.querySelector(selector).getBoundingClientRect()
        return rect.top + rect.height / 2
      }
      return Math.abs(center('.area-select') - center('.rating-filter')) < 1 &&
        Math.abs(center('.filter-meta') - center('.compact-toggle')) < 1
    }), 'Pair the location and rating filters, then the result count and view switch')
  }
  await page.emulateMedia({ forcedColors: 'active' })
  assert.equal(await page.locator('.filter-pill[aria-pressed=true]').evaluate(el => getComputedStyle(el).textDecorationLine), 'underline')
  await page.emulateMedia({ forcedColors: 'none' })
  const cards = page.locator('.dir-a-card')
  const last = cards.filter({ has: page.locator('.triptych__thumb') }).last()
  await last.waitFor({ state: 'attached' })
  const columns = () => cards.evaluateAll(items => items.filter(el => el.offsetTop === items[0].offsetTop).length)
  assert.equal(await columns(), width === 320 ? 1 : 3)
  await page.setViewportSize({ width: 768, height: 820 })
  assert.equal(await columns(), 2)
  await page.setViewportSize({ width, height: 820 })
  assert.equal(await last.locator('img').count(), 0)
  assert(await last.locator('.host-initials').isVisible())
  // Just below the fold only the lead is needed. Keep both side photos
  // deferred until the visitor reaches this row.
  await last.evaluate(card => window.scrollBy(0, card.getBoundingClientRect().top - innerHeight - 20))
  await last.locator('.triptych__lead img').waitFor({ state: 'attached' })
  assert.equal(await last.locator('.triptych__thumb img').count(), 0)
  await last.scrollIntoViewIfNeeded()
  await last.locator('.triptych__thumb img').first().waitFor()
  await last.locator('.triptych__lead img').waitFor()
  const initials = await last.locator('.host-initials').innerText()
  const host = (await last.locator('.host-mini__name').innerText()).split(' : ')[1]
  assert.equal(initials, host.split(' ').slice(0, 2).map(part => part[0]).join(''))
  if (width === 320) {
    assert(await page.locator('.amenities input').first().isHidden())
    await page.locator('.equipment-toggle').click()
  }
  // Exercise an element that really transitions, then restore the run's preference.
  const transition = () => page.locator('.dir-a-card').first().evaluate(el =>
    getComputedStyle(el).transitionDuration.split(',').some(time => parseFloat(time) > 0))
  assert.equal(await transition(), motion)
  await page.emulateMedia({ reducedMotion: motion ? 'reduce' : 'no-preference' })
  assert.equal(await transition(), !motion)
  await page.emulateMedia({ reducedMotion: motion ? 'no-preference' : 'reduce' })
  return last
}

async function checkComparison(page, width) {
  const searchShare = page.locator('.home > .share-link')
  assert(await searchShare.isHidden())
  await audit(page, 'Équipements')
  const firstOption = page.locator('.amenities input').first()
  const position = await firstOption.evaluate(el => el.offsetTop)
  await firstOption.click()
  await page.waitForSelector('.amenities input:checked')
  assert.equal(await firstOption.evaluate(el => el.offsetTop), position)
  assert.equal(await page.locator('.amenities .filter-pill__count').first().innerText(), '→ 20')
  if (width === 320) {
    const equipment = page.locator('.equipment-toggle')
    await equipment.press('Enter')
    assert.match(await equipment.innerText(), /Wi-Fi/)
    assert(await page.locator('.amenities input').first().isHidden())
    await equipment.press('Enter')
  }
  for (const index of [0, 1, 2]) {
    const toggle = page.locator('.compare-toggle').nth(index)
    await toggle.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
    const before = await toggle.boundingBox()
    // Click at the measured point. Locator.click can itself scroll the page.
    await page.mouse.click(before.x + before.width / 2, before.y + before.height / 2)
    await page.waitForFunction(count => document.querySelectorAll('#comparison article').length === count, index + 1)
    assert.equal(await toggle.innerText(), '✓ Comparer')
    assert((await toggle.getAttribute('aria-label')).startsWith('Comparer '))
    const after = await toggle.boundingBox()
    assert(Math.abs(after.y - before.y) < 4, `card ${index} at ${width}px moved from ${before.y} to ${after.y}`)
    await page.locator('.comparison article').nth(index).waitFor()
  }
  const spacing = await page.addStyleTag({ content:
    'html{font-size:150%!important} *{letter-spacing:.12em!important;line-height:1.5!important;word-spacing:.16em!important}' })
  await page.waitForFunction(() => getComputedStyle(document.documentElement).fontSize === '24px')
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await spacing.evaluate(el => el.remove())
  const largeType = await page.addStyleTag({ content: 'html{font-size:200%!important}' })
  const groups = page.locator('.comparison__scroll:visible')
  await groups.first().waitFor()
  assert(await groups.evaluateAll(nodes => nodes.every(node => node.scrollWidth <= node.clientWidth)))
  await largeType.evaluate(el => el.remove())
  await page.emulateMedia({ media: 'print' })
  assert(await page.locator('.home__grid').isHidden())
  assert(await page.locator('.comparison table').isVisible())
  assert(await page.locator('.comparison__print').isHidden())
  assert.equal(await page.locator('.comparison__match:visible').count(), 0)
  await checkPaper(page, 'comparison')
  await page.emulateMedia({ media: 'screen' })
  const catalogue = page.url()
  await page.reload()
  const comparison = page.locator('.comparison__scroll')
  await comparison.waitFor()
  await page.locator('.jump-results').press('Enter')
  await page.locator('.home__grid:focus').waitFor()
  await page.waitForFunction(() => {
    const rect = document.querySelector('.dir-a-card').getBoundingClientRect()
    return rect.top >= 0 && rect.top < innerHeight / 2
  })
  await page.locator('.dir-a-card .card__img').first().waitFor()
  const equipmentTable = comparison.getByRole('table', { name: 'Équipements qui varient entre les logements' })
  assert(await equipmentTable.getByRole('cell', { name: 'Non indiqué', exact: true }).count() > 0)
  assert(await equipmentTable.getByRole('cell', { name: 'Oui', exact: true }).count() > 0)
  assert.equal(await equipmentTable.getByRole('cell', { name: '—', exact: true }).count(), 0)
  assert.equal(await page.locator('.comparison article').count(), 3)
  if (width <= 375) {
    assert(await comparison.evaluate(el => el.scrollWidth <= el.clientWidth))
    const marker = comparison.locator('.comparison__mark').nth(1)
    const home = await page.locator('.comparison article a').nth(1).innerText()
    await marker.press('Enter')
    assert.equal(await marker.getAttribute('aria-pressed'), 'true')
    await page.emulateMedia({ forcedColors: 'active' })
    assert(await comparison.evaluate(el => {
      const color = selector => getComputedStyle(el.querySelector(selector)).backgroundColor
      return color('tbody td[data-marked]') === color('.comparison__mark[aria-pressed=true]') &&
        color('tbody td[data-marked]') !== color('tbody td:not([data-marked])')
    }))
    await page.emulateMedia({ forcedColors: 'none' })
    assert.equal(await comparison.locator('.comparison__key').innerText(), '2 · ' + home)
    assert.equal(await comparison.locator('tbody td:nth-child(3)[data-marked]').count(),
      await comparison.locator('tbody tr').count())
    await page.emulateMedia({ media: 'print' })
    assert(await marker.isHidden())
    assert(await comparison.locator('.comparison__key').isHidden())
    await page.emulateMedia({ media: 'screen' })
  }
  await page.locator('.comparison .share-link summary').click()
  const link = page.locator('.comparison .share-link input')
  await audit(page, 'Comparatif')
  await link.click()
  const selection = new URL(await link.inputValue())
  const ids = await page.locator('.comparison article a').evaluateAll(links => links.map(a => a.id.slice('selection-'.length)))
  assert.equal(selection.href, origin + '/kasa/#/?comparer=' + ids.join('&comparer='))
  assert.equal(page.url(), catalogue)
  await page.waitForFunction(() => {
    const field = document.querySelector('.comparison .share-link input')
    return field.selectionStart === 0 && field.selectionEnd === field.value.length
  })
  // The host clipboard is never touched, including when a write is refused.
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async value => { window.copied = value } },
    })
  })
  await searchShare.locator('summary').press('Enter')
  await searchShare.locator('button').press('Enter')
  await searchShare.getByText('Lien copié.').waitFor()
  assert.equal(await page.evaluate(() => window.copied), origin + '/kasa/#/?equipement=wifi')
  assert.equal(page.url(), catalogue)
  await searchShare.locator('summary').press('Enter')
  // Closing a panel ends its copy session, even if permission is still pending.
  const shareToggle = searchShare.locator('summary')
  await shareToggle.press('Enter')
  const shareStatus = searchShare.locator('[role=status]')
  assert.equal(await shareStatus.textContent(), '')
  for (const granted of [true, false]) {
    await page.evaluate(() => {
      navigator.clipboard.writeText = () => new Promise((resolve, reject) => {
        window.completeCopy = allowed => allowed ? resolve() : reject(new Error('denied'))
      })
    })
    await searchShare.locator('button').press('Enter')
    await shareToggle.press('Enter')
    await shareToggle.press('Enter')
    await page.evaluate(allowed => window.completeCopy(allowed), granted)
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    assert.equal(await shareStatus.textContent(), '')
    assert(await shareToggle.evaluate(toggle => toggle === document.activeElement))
  }
  await shareToggle.press('Enter')
  await page.evaluate(() => {
    navigator.clipboard.writeText = async value => { window.copied = value }
  })
  const copySelection = page.locator('.comparison .share-link button')
  await copySelection.press('Enter')
  await page.locator('.comparison').getByText('Lien copié.').waitFor()
  assert.equal(await page.evaluate(() => window.copied), selection.href)
  await page.evaluate(() => {
    navigator.clipboard.writeText = async () => { throw new Error('denied') }
  })
  await copySelection.click()
  await page.getByText(/Copie automatique indisponible/).waitFor()
  assert(await link.evaluate(field => field === document.activeElement && field.selectionStart === 0 &&
    field.selectionEnd === field.value.length))
  return { catalogue, comparison }
}

async function checkGallery(page, { width, last, catalogue, comparison, address }) {
  // Remote listing assets are blocked to exercise the local placeholder.
  await page.waitForSelector('.triptych__lead img[alt*="indisponible"]')
  const strip = page.locator('.triptych').first()
  const lead = strip.locator('.triptych__lead')
  await lead.locator('.listing-image-caption').waitFor()
  assert.equal(await lead.locator('.listing-image-caption').innerText(), await lead.getAttribute('aria-description'))
  await lead.press('End')
  assert.match(await lead.getAttribute('href'), /photo=5/)
  await lead.press('ArrowRight')
  assert(!(await lead.getAttribute('href')).includes('photo='))
  assert(await lead.evaluate(el => el.matches(':focus')))
  await lead.press('ArrowLeft')
  assert.match(await lead.getAttribute('href'), /photo=5/)
  await lead.press('Home')
  const previews = strip.locator('.triptych__side')
  assert(Math.abs((await lead.boundingBox()).height - (await previews.boundingBox()).height) <= 1)
  await strip.locator('.triptych__thumb').last().click()
  assert.match(await lead.getAttribute('href'), /photo=5/)
  await strip.locator('.triptych__thumb').first().click()
  assert(!(await lead.getAttribute('href')).includes('photo='))
  await page.locator('.triptych__thumb').first().click()
  await page.locator('.card-cta').first().click()
  await page.locator('.slideshow').waitFor()
  assert.match(page.url(), /photo=2/)
  assert.equal(await page.title(), (await page.locator('h1').innerText()) + ' · Kasa')
  const sharePhoto = page.locator('.housing .share-link')
  await sharePhoto.locator('summary').click()
  const photoField = sharePhoto.locator('input')
  await audit(page, 'Photos')
  await photoField.click()

  assert.equal(await photoField.inputValue(), address + '?photo=2')
  const panels = page.locator('.housing .collapse__header')
  await panels.first().click()
  await panels.last().click()
  await page.emulateMedia({ media: 'print' })
  assert(await page.locator('.housing__title').isVisible())
  assert(await page.locator('.gallery-retry').isHidden())
  assert.equal(await page.locator('.photo-index a:visible').count(), 5)
  assert.equal(await page.locator('.photo-index [aria-current]').getAttribute('href'), address + '?photo=2')
  assert.equal(await page.locator('.amenity-list li:visible').count(), 5)
  assert(await page.locator('.collapse__inner p').isVisible())
  await checkPaper(page, 'listing')
  await page.emulateMedia({ media: 'screen' })
  assert.equal(await page.locator('.collapse__header[aria-expanded=false]').count(), 2)
  assert(await page.locator('.photo-index').isHidden())
  // Let only the retry succeed, using a local image as a stand-in.
  await page.locator('.gallery-retry').waitFor()
  assert.match(await page.locator('.stage-a__caption').innerText(), /chaussons/)
  const original = require('../src/data/logements.json')[0].pictures[1]
  let release
  const pending = new Promise(resolve => { release = resolve })
  await page.route(original, async route => {
    await pending
    await route.fulfill({ path: path.join(root, 'images/banner-400.webp') })
  })
  try {
    await page.locator('.gallery-retry').click()
    await page.locator('.gallery-loading').waitFor()
    assert.equal(await page.locator('.gallery-retry').count(), 0)
  } finally {
    release()
  }
  await page.locator('.gallery-loading').waitFor({ state: 'detached' })
  await page.waitForFunction(() => {
    const photo = document.querySelector('.slideshow__img')
    return photo.complete && photo.naturalWidth > 0 && !photo.alt.includes('indisponible')
  })
  assert.match(page.url(), /photo=2/)
  await page.waitForFunction(url => {
    const thumb = document.querySelector('.stage-a__thumb.is-active img')
    return thumb.src === url && thumb.naturalWidth > 0
  }, original)
  const enlarge = page.getByRole('button', { name: 'Agrandir' })
  await enlarge.click()
  const viewer = page.getByRole('dialog')
  await viewer.waitFor()
  await checkViewerPrint(page, '.housing__title')
  await viewer.locator('.gallery-close').focus()
  assert.equal(await viewer.locator('img').evaluate(img => getComputedStyle(img).objectFit), 'contain')
  await page.keyboard.press('ArrowRight')
  await page.waitForURL(/photo=3/)
  await viewer.locator('.gallery-retry').waitFor()
  assert.match(await viewer.getByRole('status').textContent(), /Cuisine blanche/)
  assert.match(await viewer.locator('img').getAttribute('alt'), /Cuisine blanche.*indisponible/)
  assert.match(await viewer.locator('.photo-viewer__caption').innerText(), /Cuisine blanche/)
  await viewer.locator('.gallery-retry').press('ArrowRight')
  await page.waitForURL(/photo=4/)
  await viewer.locator('.gallery-close:focus').waitFor()
  await page.keyboard.press('ArrowLeft')
  await page.waitForURL(/photo=3/)
  await page.keyboard.press('ArrowLeft')
  await page.waitForURL(/photo=2/)
  await page.keyboard.press('Escape')
  await page.locator('.gallery-expand:focus').waitFor()
  assert(await viewer.isHidden())
  await page.waitForFunction(() => document.querySelector('.stage-a__main img')?.naturalWidth > 0)
  await page.unroute(original)
  const current = page.locator('.slideshow [aria-pressed=true]:visible')
  for (const modifier of ['altKey', 'shiftKey']) {
    assert(await current.evaluate((button, key) => button.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'ArrowLeft', [key]: true, bubbles: true, cancelable: true,
    })), modifier))
  }
  await current.press('End')
  await page.waitForFunction(() => document.activeElement.matches('.slideshow [aria-pressed=true]:last-child'))
  const selected = await current.elementHandle()
  await page.setViewportSize({ width: width === 320 ? 1366 : 320, height: 820 })
  await page.waitForFunction(el => {
    const rect = el.getBoundingClientRect()
    return el.matches(':focus') && rect.width && rect.left >= 0 && rect.right <= innerWidth &&
      el.parentElement.getBoundingClientRect().right >= rect.right
  }, selected)
  await page.setViewportSize({ width, height: 820 })
  assert.equal(await page.locator('.slideshow [aria-pressed]').count(), require('../src/data/logements.json')[0].pictures.length)
  await current.press('ArrowRight')
  await page.waitForFunction(() => document.activeElement.matches('.slideshow [aria-pressed=true]:first-child'))
  await page.waitForURL(url => !url.hash.includes('photo='))
  assert.equal(await photoField.inputValue(), address)
  assert.equal(await page.locator('.slideshow [aria-pressed][tabindex="0"]:visible').count(), 1)
  await page.locator('.detail-crumb').click()
  await comparison.waitFor()
  assert.equal(page.url(), catalogue)
  await page.locator('.dir-a-card__title a:focus').waitFor()
  await page.locator('#comparison article a').last().click()
  await page.locator('.housing:focus').waitFor()
  assert.equal(await page.evaluate(() => scrollY), 0)
  await page.goBack()
  await page.locator('#comparison article a:focus').waitFor()
  await last.locator('.view-comparison').click()
  await page.locator('#comparison h2:focus').waitFor()
  const remove = page.locator('#comparison button').first()
  for (const remaining of [2, 1]) {
    const buttons = page.locator('#comparison article button[aria-label^="Retirer"]')
    await buttons.nth(1).click()
    await page.locator('#comparison article').nth(remaining).waitFor({ state: 'detached' })
    assert.equal(await page.locator('#comparison article').count(), remaining)
    assert(await page.locator('#comparison article a').last().evaluate(el => el.matches(':focus')))
  }
  await remove.click()
  await page.locator('.compare-toggle:focus').waitFor()
  await page.locator('.amenities > .filter-pill').click()
  await page.locator('.filter-meta:focus').waitFor()
  assert.match(await page.title(), /Catalogue/)
}

async function checkSearchRecovery(page) {
  const area = page.getByLabel('Arrondissement ou commune')
  await area.selectOption('lieu-marais')
  await page.locator('.filter-hint').filter({ hasText: 'Marais' }).waitFor()
  assert.equal(await page.locator('.dir-a-card').count(), 3)
  await page.reload()
  assert.equal(await area.inputValue(), 'lieu-marais')
  await page.locator('.dir-a-card__title').filter({ hasText: 'Studio près de République' }).waitFor()
  await area.selectOption('paris-11e')
  await page.locator('.filter-meta').filter({ hasText: '3 logements affichés' }).waitFor()
  await page.reload()
  assert.equal(await area.inputValue(), 'paris-11e')
  assert.equal(await page.locator('.dir-a-card').count(), 3)
  await area.selectOption('arnouville')
  await page.locator('.filter-meta').filter({ hasText: '2 logements affichés' }).waitFor()

  await page.goto(origin + '/kasa/#/?equipement=lift&equipement=washer&equipement=desk')
  const labels = page.locator('#equipment-options > label')
  await labels.first().waitFor()
  const enlargedFilters = await page.addStyleTag({ content:
    'html{font-size:200%!important} *{letter-spacing:.12em!important;line-height:1.5!important;word-spacing:.16em!important}' })
  assert(await labels.evaluateAll(rows => rows.every(el => el.scrollWidth <= el.clientWidth &&
    el.querySelector('input').getBoundingClientRect().width >= 17)))
  await enlargedFilters.evaluate(el => el.remove())

  await page.goto(origin + '/kasa/#/?secteur=paris-17e&note=5&equipement=wifi&equipement=parking&comparer=c67ab8a7&comparer=b9123946')
  await page.locator('.comparison tbody tr:first-child .comparison__priority').waitFor()
  assert.match(await page.locator('.comparison tbody th').first().innerText(), /Parking/)
  await page.getByRole('button', { name: 'Inclure ces 2 logements dans les résultats' }).press('Enter')
  await page.locator('.filter-meta:focus').filter({ hasText: '10 logements affichés' }).waitFor()
  assert.equal(await page.locator('.comparison__recovery').count(), 0)
  assert.equal(await page.locator('.compare-toggle[aria-pressed=true]').count(), 2)
  assert.match(page.url(), /equipement=wifi/)
  assert.match(page.url(), /secteur=rive-droite/)
  assert.doesNotMatch(page.url(), /parking|note=/)
  const undoFilters = page.getByRole('button', { name: 'Rétablir mes filtres' })
  await page.locator('#comparison button[aria-label^="Retirer"]').last().click()
  await undoFilters.press('Enter')
  await page.locator('.filter-meta:focus').waitFor()
  assert.equal(await page.locator('.comparison article').count(), 1)
  assert.match(page.url(), /secteur=paris-17e/)
  assert.match(page.url(), /note=5/)
  assert.match(page.url(), /equipement=parking/)
  assert(await undoFilters.isHidden())

  await page.goto(origin + '/kasa/#/?secteur=ecouen&comparer=af6d2d48')
  await page.getByRole('button', { name: 'Trouver un autre logement' }).press('Enter')
  await page.locator('.no-matches:focus').waitFor()
  await page.getByRole('button', { name: /Hors Paris.*4 autres logements/ }).click()
  await page.locator('.filter-meta:focus').filter({ hasText: '5 logements affichés' }).waitFor()
  assert.equal(await page.locator('.comparison article').count(), 1)
  assert.equal(await page.locator('.no-matches').count(), 0)
  const kept = '?secteur=rive-gauche&note=5&equipement=wifi&equipement=parking&equipement=lift&equipement=washer'
  await page.goto(origin + '/kasa/#/' + kept + '&equipement=desk&comparer=c67ab8a7')
  const removeDesk = page.getByRole('button', { name: 'Retirer Bureau · +1 autre logement' })
  await removeDesk.waitFor()
  assert.match(await page.locator('.comparison__match').innerText(), /Hors résultats.*Bureau/)
  await page.getByRole('button', { name: 'Voir les recherches proches' }).press('Enter')
  await page.locator('.no-matches:focus').waitFor()
  await audit(page, 'Aucun résultat')
  await removeDesk.click()
  await page.locator('.filter-meta:focus').filter({ hasText: '1 logement affiché' }).waitFor()
  assert.equal(await page.locator('.dir-a-card').count(), 1)
  assert.equal(await page.locator('.comparison article').count(), 1)
  assert.equal(await page.locator('.amenities input:checked').count(), 4)
  await page.locator('.card-cta').click()
  await page.getByText('Ajouter au comparatif', { exact: true }).click()
  await page.locator('#comparison article a:focus').waitFor()
  assert.equal(await page.locator('#comparison article').count(), 2)
  assert.equal(await page.locator('.amenities input:checked').count(), 4)
  await page.locator('#comparison article a').last().click()
  await page.getByText('Voir dans le comparatif', { exact: true }).click()
  await page.locator('#comparison article a:focus').waitFor()
  assert.equal(await page.locator('#comparison article').count(), 2)
}

async function checkReplacement(page) {
  await page.locator('.amenities > .filter-pill').click()
  await page.locator('.compare-toggle[aria-pressed=false]').first().click()
  await page.locator('#comparison article').nth(2).waitFor()
  const full = page.url()
  await page.locator('.dir-a-card').filter({ hasNot: page.locator('.compare-toggle') }).first().locator('.card-cta').click()
  const replacement = await page.locator('.housing__title').innerText()
  await page.locator('.swap-choice summary').press('Enter')
  assert.equal(await page.locator('.swap-choice a:visible').count(), 3)
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  // Follow a link before the second photo update can reach its timer.
  const finalView = await page.evaluate(async () => {
    const next = document.querySelectorAll('.stage-a__overlay-nav .gallery-btn')[1]
    const frame = () => new Promise(resolve => requestAnimationFrame(() => resolve()))
    next.click()
    await frame()
    next.click()
    await frame()
    const view = document.querySelector('.stage-a__counter').textContent
    document.querySelectorAll('.swap-choice a')[1].click()
    return view
  })
  await page.locator('#comparison article a:focus').waitFor()
  assert.equal(await page.locator('#comparison article a').nth(1).innerText(), replacement)
  await page.goBack()
  assert.equal(await page.locator('.stage-a__counter').textContent(), finalView)
  await page.locator('.detail-comparison').filter({ hasText: 'Comparatif complet' }).click()
  await page.locator('#comparison-title:focus').waitFor()
  assert.equal(page.url(), full)
  await page.getByRole('link', { name: 'À propos' }).click()
  await page.getByRole('heading', { name: 'À propos de Kasa' }).waitFor()
  await page.reload()
  await page.getByRole('link', { name: 'Accueil', exact: true }).click()
  await page.locator('#comparison article').nth(2).waitFor()
  assert.equal(page.url(), full)

  // Tour the shortlist without returning to the catalogue after each home.
  const entries = page.locator('#comparison article a')
  const firstTitle = await entries.first().innerText()
  const secondTitle = await entries.nth(1).innerText()
  await entries.first().click()
  const neighbors = page.locator('.selection-nav:not(.nearby) a')
  await neighbors.first().waitFor()
  assert.equal(await neighbors.count(), 2)
  await page.locator('.housing .share-link summary').click()
  await neighbors.first().click()
  await page.locator('h1').filter({ hasText: secondTitle }).waitFor()
  assert(await page.locator('.housing .share-link input').isHidden())
  assert(!page.url().includes('comparer'))
  await neighbors.first().click()
  await page.locator('h1').filter({ hasText: firstTitle }).waitFor()
  await page.goBack()
  await page.locator('h1').filter({ hasText: secondTitle }).waitFor()
  await page.locator('.detail-crumb').click()
  await page.locator('#comparison article a:focus').waitFor()
  assert.equal(page.url(), full)
  assert.equal(await page.locator('#comparison article a:focus').innerText(), secondTitle)

  // Swap the middle choice in place without losing the candidate photo.
  const candidate = page.locator('.dir-a-card').filter({ has: page.locator('.swap-choice') })
    .filter({ has: page.locator('.triptych__thumb') }).first()
  const swap = candidate.locator('.swap-choice summary')
  const newTitle = await candidate.locator('h2').innerText()
  const oldTitles = await entries.allInnerTexts()
  await candidate.locator('.triptych__thumb').first().click()
  const chosenPhoto = await candidate.locator('.triptych__lead').getAttribute('href')
  await swap.press('Enter')
  await candidate.locator('.swap-choice button').nth(1).press('Escape')
  assert(await swap.evaluate(el => el === document.activeElement && !el.parentNode.open))
  assert.equal(page.url(), full)
  await swap.press('Enter')
  await audit(page, 'Remplacement dans la grille')
  await candidate.locator('.swap-choice button').nth(1).press('Enter')
  await page.locator('.compare-toggle[aria-pressed=true]:focus').waitFor()
  assert.deepEqual(await entries.allInnerTexts(), [oldTitles[0], newTitle, oldTitles[2]])
  assert.equal(await entries.nth(1).getAttribute('href'), chosenPhoto)
  const undoSwap = page.locator('.dir-a-card:has(.compare-toggle:focus)').getByRole('button', { name: 'Annuler le remplacement' })
  await undoSwap.waitFor()
  const undoAction = page.getByRole('button', { name: 'Annuler le remplacement' })
  await undoAction.press('Enter')
  await page.locator('#comparison article a:focus').waitFor()
  assert.deepEqual(await entries.allInnerTexts(), oldTitles)
  assert.equal(await page.locator('#comparison article a:focus').innerText(), oldTitles[1])
  assert.equal(await candidate.locator('.triptych__lead').getAttribute('href'), chosenPhoto)
  assert(await undoAction.isHidden())

  await page.locator('.compare-toggle').last().focus()
}

async function checkRelatedListings(page) {
  await page.goto(origin + '/kasa/#/?secteur=paris-11e&equipement=wifi&equipement=unknown&comparer=c67ab8a7&comparer=old')
  await page.locator('main:focus').waitFor()
  await page.waitForFunction(() => window.scrollY === 0)
  const repair = page.locator('.catalogue-notice')
  await repair.waitFor()
  assert.match(await repair.innerText(), /1 annonce sur 2/)
  await repair.locator('button').click()
  await page.locator('.filter-meta:focus').waitFor()
  await repair.waitFor({ state: 'hidden' })
  assert.equal(page.url(), origin + '/kasa/#/?comparer=c67ab8a7&secteur=paris-11e&equipement=wifi')
  await page.locator('#listing-7af00cd6').click()
  const nearby = page.locator('.nearby a')
  await nearby.first().waitFor()
  assert.equal(await nearby.count(), 2)
  await nearby.first().click()
  await page.waitForURL(/housing\/d60ca600/)
  await page.getByRole('heading', { name: 'Appartement avec vue sur le parc' }).waitFor()
  await page.locator('.detail-crumb').click()
  await page.locator('#listing-d60ca600:focus').waitFor()
  assert.match(page.url(), /comparer=c67ab8a7&secteur=paris-11e&equipement=wifi/)
  await page.goto(origin + '/kasa/#/?secteur=paris-11e&equipement=lift')
  await page.locator('#listing-d60ca600').click()
  await page.locator('.detail-crumb').waitFor()
  assert.equal(await nearby.count(), 0)

  await page.goto(origin + '/kasa/#/housing/c67ab8a7')
  await nearby.first().waitFor()
  assert.match(await nearby.first().innerText(), /Paris 18e · Montmartre/)
  await nearby.first().click()
  await page.waitForURL(/housing\/f72a452f/)
  await page.locator('.detail-crumb').click()
  await page.locator('#listing-f72a452f:focus').waitFor()
  await page.goto(origin + '/kasa/#/?secteur=paris-17e')
  await page.locator('#listing-c67ab8a7').click()
  await page.locator('.detail-crumb').waitFor()
  assert.equal(await nearby.count(), 0)

  await page.goto(origin + '/kasa/#/?equipement=baignoire')
  const more = page.locator('.more-amenities summary')
  await more.waitFor()
  assert.match(await more.innerText(), /Baignoire/)
  assert.equal(await page.locator('.dir-a-card').count(), 1)
  await page.locator('#listing-cb02d69b').waitFor()
  await more.press('Enter')
  if (page.viewportSize().width === 320) {
    const choices = page.locator('.more-amenities label')
    const columns = () => choices.evaluateAll(labels => new Set(labels.map(el => el.offsetLeft)).size)
    assert.equal(await columns(), 2)
    assert(await choices.evaluateAll(labels => labels.every(el => el.offsetHeight >= 44 && el.scrollWidth <= el.clientWidth)))
    const larger = await page.addStyleTag({ content: 'html {font-size:200%!important}' })
    assert.equal(await columns(), 1)
    assert(await choices.evaluateAll(labels => labels.every(el => el.scrollWidth <= el.clientWidth)))
    await larger.evaluate(el => el.remove())
  }
  await page.getByRole('checkbox', { name: /Baignoire/ }).click()
  await page.locator('.more-amenities input:checked').waitFor({ state: 'detached' })
  await page.getByRole('button', { name: /Replier la liste · 20 logements/ }).click()
  await page.locator('.more-amenities summary:focus').waitFor()
  await page.waitForURL(url => !url.hash.includes('equipement='))
  assert.equal(await page.locator('.dir-a-card').count(), 20)
}

async function checkRoomTour(page, address) {
  await page.goto(origin + '/kasa/#/?comparer=c67ab8a7&comparer=b9123946')
  const heading = page.locator('#comparison-title:focus')
  await heading.waitFor()
  // The saved offset can compete with the deep link when fonts load late.
  const slowFont = async route => {
    await new Promise(resolve => setTimeout(resolve, 350))
    await route.fallback()
  }
  await page.route('**/*.woff2', slowFont)
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForFunction(() => window.scrollY === 0)
  await page.reload()
  await heading.waitFor()
  await page.evaluate(() => document.fonts.ready)
  await page.waitForFunction(() => history.scrollRestoration === 'auto')
  const top = (await heading.boundingBox()).y
  assert(top >= -1 && top < 150, 'Comparison heading at ' + top)
  await page.unroute('**/*.woff2', slowFont)
  const rooms = page.locator('.room-views')
  assert.equal(await rooms.locator('img').count(), 0)
  await rooms.locator('.room-views__toggle').press('Enter')
  await rooms.locator('img').first().waitFor()
  assert.equal(await rooms.locator('img').count(), 2)
  const expandRoom = rooms.locator('.room-views__expand')
  await page.emulateMedia({ forcedColors: 'active' })
  assert.equal(await rooms.locator('button[aria-pressed=true]').evaluate(el => getComputedStyle(el).textDecorationLine), 'underline')
  await page.emulateMedia({ forcedColors: 'none' })
  const beforeRoom = page.url()
  await expandRoom.press('Enter')
  const roomDialog = page.getByRole('dialog')
  await roomDialog.locator('.gallery-retry').waitFor()
  assert.match(await roomDialog.locator('strong').innerText(), /Logement 1/)
  // A recovered full photo should also replace its failed room preview
  // without changing the other home's placeholder or the active control.
  const recovered = require('../src/data/logements.json')[0].pictures[0]
  await page.route(recovered, route => route.fulfill({ path: path.join(root, 'images/banner-400.webp') }))
  await roomDialog.locator('.gallery-retry').press('Enter')
  await page.waitForFunction(url => {
    const images = document.querySelectorAll('.photo-viewer[open] img, .room-views__photo img')
    return Array.from(images).filter(img => img.src === url && img.naturalWidth === 400).length === 2
  }, recovered)
  assert.equal(await rooms.locator('.listing-image-caption').count(), 1)
  await page.unroute(recovered)
  await roomDialog.locator('img:focus').press('End')
  await roomDialog.locator('.gallery-close:focus').waitFor()
  assert.match(await roomDialog.locator('strong').innerText(), /Logement 2/)
  await audit(page, 'Comparatif en grand')
  await checkViewerPrint(page, '.comparison table')
  await page.keyboard.press('Escape')
  await rooms.locator('.room-views__expand:focus').waitFor()
  assert.equal(page.url(), beforeRoom)
  await expandRoom.press('Enter')
  const secondRoom = rooms.locator('.room-views__link').nth(1)
  const openListing = roomDialog.getByRole('link', { name: /Logement 2/ })
  assert.equal(await openListing.getAttribute('href'), await secondRoom.getAttribute('href'))
  await openListing.press('Enter')
  await page.locator('.room-tour').waitFor()
  await page.goBack()
  await rooms.locator('.room-views__link:focus').waitFor()
  assert(await secondRoom.evaluate(link => link === document.activeElement))
  assert.equal(page.url(), beforeRoom)
  await rooms.getByRole('button', { name: /Cuisine/ }).press('Enter')
  assert(await expandRoom.isHidden())
  assert.match(await rooms.locator('p[role=status]').innerText(), /Cuisine · 1 annonce avec photo/)
  assert.match(await rooms.locator('img').getAttribute('alt'), /Cuisine blanche/)
  const caption = rooms.locator('.room-views__photo .listing-image-caption')
  await caption.waitFor()
  assert.match(await caption.innerText(), /Cuisine blanche/)
  assert.match(await rooms.innerText(), /Aucune vue/)
  assert(await rooms.evaluate(el => el.scrollWidth <= el.clientWidth))
  await audit(page, 'Pièces')
  await page.emulateMedia({ media: 'print' })
  assert(await rooms.isVisible())
  assert(await caption.isVisible())
  assert(await rooms.locator('img').isHidden())
  assert.match(await rooms.innerText(), /Aucune vue/)
  assert(await rooms.locator('button:visible').count() === 0)
  await page.emulateMedia({ media: 'screen' })
  // A deliberate room choice supersedes an earlier card preview.
  await page.locator('.dir-a-card').first().locator('.triptych__thumb').first().click()
  await page.locator('#selection-c67ab8a7[href$="photo=2"]').waitFor()
  await rooms.locator('a').click()
  await page.waitForURL(/housing\/c67ab8a7\?photo=3/)
  await page.locator('.stage-a__thumb:nth-child(3)[aria-pressed=true]').waitFor()
  assert.match(await page.locator('.photo-index [aria-current]').getAttribute('href'), /photo=3$/)
  assert.match(await page.locator('.room-tour a').innerText(), /Voir la fiche/)
  await page.locator('.stage-a__thumb:nth-child(3)').press('ArrowRight')
  const restorePhoto = page.locator('.room-tour__return')
  assert.match(await restorePhoto.innerText(), /photo 3/)
  await restorePhoto.evaluate(button => button.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await restorePhoto.press('Enter')
  await page.locator('.stage-a__thumb:nth-child(3)[aria-pressed=true]:focus').waitFor()
  await page.waitForURL(/housing\/c67ab8a7\?photo=3/)
  assert(await restorePhoto.isHidden())
  assert((await page.locator('.slideshow__img').boundingBox()).y >= 0)
  await page.locator('.selection-nav:not(.nearby) a').press('Enter')
  await page.waitForURL(/housing\/b9123946/)
  await page.locator('.room-tour__note').waitFor()
  assert(await restorePhoto.isHidden())
  await page.goBack()
  await page.locator('.selection-nav:not(.nearby) a:focus').waitFor()
  await page.goBack()
  await page.locator('#room-c67ab8a7:focus').waitFor()
  assert.match(await page.locator('#selection-c67ab8a7').getAttribute('href'), /photo=3$/)
  assert(await expandRoom.isHidden())
  assert.match(await rooms.locator('p[role=status]').innerText(), /Cuisine/)
  assert.equal(await page.locator('.comparison article').count(), 2)
  await rooms.locator('summary').click()
  const kitchenLink = await rooms.locator('input').inputValue()
  assert.equal(kitchenLink, origin + '/kasa/#/?comparer=c67ab8a7&comparer=b9123946&piece=cuisine')
  await page.locator('.comparison__first').press('Enter')
  await page.locator('#selection-b9123946:focus').waitFor()
  assert.equal(await rooms.locator('input').inputValue(),
    origin + '/kasa/#/?comparer=b9123946&comparer=c67ab8a7&piece=cuisine')
  assert.match(await page.locator('#selection-c67ab8a7').getAttribute('href'), /photo=3$/)
  await page.locator('.comparison__first').press('Enter')
  await page.locator('#selection-c67ab8a7:focus').waitFor()
  assert.equal(await rooms.locator('input').inputValue(), kitchenLink)
  await page.locator('#room-c67ab8a7').press('Enter')
  await page.locator('.detail-comparison').press('Enter')
  await page.locator('#selection-c67ab8a7:focus').waitFor()
  await rooms.getByRole('button', { name: /Cuisine/, pressed: true }).waitFor()
  assert(!page.url().includes('piece='))
  // A shared room can also be opened while browsing related listings.
  await page.goto(address)
  const related = page.locator('.nearby a').first()
  await related.press('Enter')
  await page.waitForURL(url => !url.hash.includes('c67ab8a7'))
  await page.goBack()
  await page.locator('.nearby a:focus').waitFor()
  assert(await related.evaluate(link => link.matches(':focus')))
  await page.goto(kitchenLink)
  await rooms.locator('.room-views__toggle:focus').waitFor()
  await page.reload()
  await rooms.locator('.room-views__toggle:focus').waitFor()
  await rooms.getByRole('button', { name: /Cuisine/, pressed: true }).waitFor()
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: () => new Promise(resolve => { window.finishCopy = resolve }) },
    })
  })
  await rooms.locator('summary').click()
  await rooms.locator('.share-link button').click()
  await rooms.getByRole('button', { name: /Séjour/ }).click()
  await page.waitForURL(url => !url.hash.includes('piece='))
  assert.match(await rooms.locator('input').inputValue(), /piece=sejour$/)
  await page.evaluate(() => window.finishCopy())
  assert.equal(await rooms.locator('.share-link [role=status]').textContent(), '')
  await page.goto(kitchenLink + '&piece=sejour')
  await rooms.locator('[aria-expanded=false]').waitFor()
  await page.getByText(/La vue demandée est indisponible/).waitFor()
  await page.getByRole('button', { name: 'Garder uniquement les choix valides' }).click()
  await page.waitForURL(url => !url.hash.includes('piece='))
  assert.equal(await rooms.locator('img').count(), 0)
  // Removing the only kitchen view is a valid edit, not a broken link.
  await page.goto(kitchenLink + '&comparer=f72a452f')
  await page.locator('#room-c67ab8a7').waitFor()
  await page.locator('#comparison button[aria-label^="Retirer"]').first().click()
  await page.locator('#selection-c67ab8a7').waitFor({ state: 'detached' })
  assert(!page.url().includes('piece='))
  assert(await page.getByText(/La vue demandée est indisponible/).isHidden())
  await rooms.locator('[aria-expanded=false]').waitFor()
  await page.getByRole('button', { name: 'Annuler le retrait' }).press('Enter')
  await page.locator('#selection-c67ab8a7:focus').waitFor()
  await page.locator('#room-c67ab8a7').waitFor()
  assert(page.url().includes('piece=cuisine'))
  await page.locator('#comparison button[aria-label^="Retirer"]').first().click()
  await rooms.locator('[aria-expanded=false]').press('Enter')
  await rooms.locator('[aria-expanded=true]').press('Enter')
  await page.getByRole('button', { name: 'Annuler le retrait' }).press('Enter')
  await page.locator('#selection-c67ab8a7:focus').waitFor()
  assert(!page.url().includes('piece='))
  assert(await rooms.locator('[aria-expanded=false]').isVisible())
}

async function checkDirectPhotos(page, address) {
  await page.goto(address + '?photo=2')
  await page.locator('.print-listing').focus()
  await page.goto(address + '?photo=99')
  await page.locator('.photo-notice').waitFor()
  await page.locator('main:focus').waitFor()
  assert.equal(await page.evaluate(() => window.scrollY), 0)
  await page.locator('.print-listing').focus()
  await page.goto(address + '?photo=3')
  await page.locator('main:focus').waitFor()
  assert.equal(await page.evaluate(() => window.scrollY), 0)
  await page.reload()
  await page.locator('.detail-comparison').click()
  await page.locator('#comparison article a:focus').waitFor()
  assert.match(await page.locator('#comparison article a').getAttribute('href'), /photo=3$/)
  assert.equal(await page.locator('.triptych__badge').first().innerText(), 'Photo 3 / 5')
  await page.waitForURL(url => !url.hash.includes('photo='))
  const savedCatalogue = page.url()
  await page.goto(origin + '/kasa/?visit=other')
  await page.locator('.triptych__badge').first().waitFor()
  assert.equal(await page.locator('.triptych__badge').first().innerText(), 'Photo 1 / 5')
  await page.goBack()
  await page.locator('.triptych__badge').first().waitFor()
  assert.equal(page.url(), savedCatalogue)
  assert.equal(await page.locator('.triptych__badge').first().innerText(), 'Photo 3 / 5')
  assert.match(await page.locator('#comparison article a').getAttribute('href'), /photo=3$/)
}

async function checkRapidNavigation(page, width) {
  if (width === 320) {
    await page.goto(origin + '/kasa/?visit=gallery#/housing/c67ab8a7')
    await page.locator('.gallery-expand').click()
    await page.evaluate(async () => {
      const button = document.querySelector('.photo-viewer[open] .gallery-close')
      for (let i = 0; i < 38; i++) {
        button.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
        await new Promise(resolve => requestAnimationFrame(resolve))
        const counter = document.querySelector('.photo-viewer__toolbar span').textContent
        if (counter !== ((i + 1) % 5 + 1) + ' / 5') throw new Error('Dropped gallery key ' + (i + 1))
      }
      button.click()
      document.querySelector('.detail-crumb').click()
    })
    await page.locator('.triptych__badge').first().filter({ hasText: 'Photo 4 / 5' }).waitFor()
    await page.goBack()
    await page.waitForURL(/housing\/c67ab8a7\?photo=4$/)
    assert.match(await page.locator('.photo-index [aria-current]').getAttribute('href'), /photo=4$/)

    await page.goto(origin + '/kasa/?visit=filters#/')
    await page.locator('.compact-toggle').click()
    const count = await page.evaluate(async () => {
      const original = history.replaceState
      let writes = 0
      history.replaceState = function (...args) {
        writes++
        return original.apply(this, args)
      }
      try {
        const rating = document.querySelector('.rating-filter')
        for (let i = 0; i < 121; i++) {
          rating.click()
          await new Promise(resolve => requestAnimationFrame(resolve))
          if (rating.matches('[aria-pressed=true]') !== (i % 2 === 0)) {
            throw new Error('Dropped rating toggle ' + (i + 1))
          }
        }
        // Navigate immediately, before the queued URL catches up.
        document.querySelector('.listing-row h2 a').click()
        return writes
      } finally {
        history.replaceState = original
      }
    })
    assert(count < 90, 'Coalesce sustained filter toggles')
    await page.locator('.detail-crumb[href*="note=5"]').waitFor()
    await page.goBack()
    await page.locator('.rating-filter[aria-pressed=true]').waitFor()
    assert.equal(new URL(page.url()).hash, '#/?note=5')
    assert.match(await page.locator('.filter-meta').innerText(), /5 logements affichés/)
  }

  // A thumbnail press can land before a filter transition has rendered.
  await page.goto(origin + '/kasa/?visit=rapid')
  await page.locator('.triptych__thumb').first().waitFor()
  await page.evaluate(() => {
    document.querySelector('.amenities input').click()
    document.querySelector('.triptych__thumb').click()
  })
  await page.locator('.triptych__badge').first().filter({ hasText: 'Photo 2 / 5' }).waitFor()
  await page.locator('.compare-toggle').first().click()
  await page.waitForURL(/equipement=wifi&comparer=c67ab8a7/)
  await page.locator('#comparison article a[href$="photo=2"]').waitFor()
}

async function checkViewerPrint(page, content) {
  const viewer = page.locator('.photo-viewer[open]')
  // A forced screen medium also overrides Chromium's native PDF layout.
  await page.emulateMedia({ media: null })
  const position = await page.evaluate(() => scrollY)
  await checkPaper(page, 'viewer ' + content)
  assert.equal(await page.evaluate(() => scrollY), position)
  await page.emulateMedia({ media: 'print' })
  assert(await viewer.isHidden())
  assert(await page.locator(content).isVisible())
  if (content === '.comparison table') {
    assert(await page.locator('.room-views__grid').isVisible())
    assert(await page.locator('.room-views__action').first().isHidden())
    assert(await page.locator('.room-views__grid .listing-image-caption').first().isVisible())
  }
  await page.emulateMedia({ media: 'screen' })
  assert(await viewer.isVisible())
}

async function checkCompact(page) {
  await page.goto(origin + '/kasa/?visit=compact')
  const toggle = page.getByRole('button', { name: 'Liste compacte' })
  const list = page.locator('.home__grid')
  const titles = list.locator('h2 a')
  await page.locator('.triptych__thumb').first().click()
  const chosen = await titles.first().getAttribute('href')
  assert.match(chosen, /photo=2$/)
  const height = await list.evaluate(grid => grid.offsetHeight)
  await toggle.press('Enter')
  await page.locator('.listing-row').first().waitFor()
  assert.equal(await list.locator('img').count(), 0)
  assert.equal(await list.locator('a,button').count(), 40)
  assert(await list.evaluate((grid, before) => grid.offsetHeight < before * 0.7, height))
  await audit(page, 'Liste compacte')
  await titles.first().press('Enter')
  await page.waitForURL(/photo=2$/)
  await page.locator('.detail-crumb').press('Enter')
  await page.locator('.listing-row h2 a:focus').waitFor()
  assert.equal(await titles.first().getAttribute('href'), chosen)
  const firstChoice = list.locator('.compare-toggle').first()
  await firstChoice.press('Enter')
  await page.locator('#comparison article').waitFor()
  await firstChoice.press('Enter')
  await list.locator('.selection-undo').waitFor()
  if (page.viewportSize().width === 320) {
    const district = await list.locator('.arr-chip').first().boundingBox()
    const actions = await list.locator('.listing-row__actions').first().boundingBox()
    assert(district.y + district.height <= actions.y)
  }
  for (let i = 0; i < 3; i++) await list.locator('.compare-toggle').nth(i).press('Enter')
  assert(await list.locator('.selection-undo').isHidden())
  const swap = list.locator('.swap-choice').first()
  await swap.locator('summary').press('Enter')
  const spacing = await page.addStyleTag({ content:
    'html{font-size:200%!important} *{letter-spacing:.12em!important;line-height:1.5!important;word-spacing:.16em!important}' })
  assert(await list.evaluate(grid => grid.scrollWidth <= grid.clientWidth))
  await spacing.evaluate(el => el.remove())
  await swap.locator('button').nth(1).press('Enter')
  await page.locator('.listing-row:nth-child(4) .compare-toggle:focus').waitFor()
  await toggle.press('Enter')
  await page.locator('.triptych__lead').first().waitFor()
  assert.equal(await titles.first().getAttribute('href'), chosen)
}

async function checkTouch(page) {
  await page.goto(origin + '/kasa/')
  assert(await page.locator('.area-select').first().evaluate(el => parseFloat(getComputedStyle(el).fontSize) >= 16))
  const compare = page.locator('.compare-toggle').first()
  await compare.waitFor()
  assert((await compare.boundingBox()).height >= 44)
  assert((await page.locator('.dir-a-card').first().boundingBox()).y < 600)
  const cover = page.locator('.triptych__lead').first()
  const swipe = (dx, dy) => cover.evaluate((link, { dx, dy }) => {
    const start = { identifier: 1, clientX: 100, clientY: 100 }
    const end = { ...start, clientX: 100 + dx, clientY: 100 + dy }
    const fire = (type, points) => link.dispatchEvent(Object.assign(
      new Event(type, { bubbles: true, cancelable: true }), points))
    fire('touchstart', { touches: [start] })
    return fire('touchend', { changedTouches: [end] })
  }, { dx, dy })
  const original = await cover.getAttribute('href')
  assert(await swipe(-15, 0))
  assert(await swipe(-50, 80))
  assert.equal(await cover.getAttribute('href'), original)
  assert.equal(await swipe(-75, 0), false)
  await page.locator('.triptych__lead[href$="photo=2"]').first().waitFor()
  assert.equal(await swipe(75, 0), false)
  assert.equal(await cover.getAttribute('href'), original)
  await compare.tap()
  // Adding a home inserts a comparison above the cards. Wait for the
  // selected state before aiming the second tap at the restored card.
  await page.locator('#compare-c67ab8a7[aria-pressed=true]').waitFor()
  await page.locator('.card-cta').first().tap()
  const second = page.locator('.stage-a__thumb').nth(1)
  await second.waitFor()
  assert((await second.boundingBox()).width >= 44)
  await second.tap()
  await page.waitForURL(/photo=2/)
  await page.locator('.detail-crumb').tap()
  await page.locator('#comparison article').waitFor()
  assert.match(await page.locator('.card-cta').first().getAttribute('href'), /photo=2/)
  await page.locator('#comparison article a').tap()
  await page.waitForURL(/photo=2/)
  await page.locator('.gallery-expand').tap()
  const viewer = page.getByRole('dialog')
  await viewer.getByRole('button', { name: 'Photo suivante' }).tap()
  await page.waitForURL(/photo=3/)
  await viewer.getByRole('button', { name: 'Fermer' }).tap()
  await page.locator('.gallery-expand:focus').waitFor()
  await page.getByRole('button', { name: 'Image précédente' }).tap()
  await page.waitForURL(/photo=2/)
  await page.getByRole('button', { name: 'Image suivante' }).tap()
  await page.waitForURL(/photo=3/)
  await page.goBack()
  await page.locator('.card-cta').first().waitFor()
  assert.match(await page.locator('.card-cta').first().getAttribute('href'), /photo=3/)
  await page.goto(origin + '/kasa/#/?comparer=d60ca600&comparer=ba55a0cc&comparer=cb02d69b')
  await page.locator('.room-views__toggle').tap()
  await page.locator('.room-views button').filter({ hasText: 'Couchage' }).tap()
  await page.locator('.room-views__expand').tap()
  await page.setViewportSize({ width: 568, height: 320 })
  const image = viewer.locator('.photo-viewer__image')
  const frame = await image.boundingBox()
  assert(frame.height >= 319 && frame.width >= 360)
  for (const selector of ['.photo-viewer__toolbar', '.photo-viewer__caption']) {
    const rect = await viewer.locator(selector).boundingBox()
    assert(rect.x >= frame.x + frame.width && rect.y + rect.height <= 321)
  }
  await viewer.getByRole('button', { name: 'Photo suivante' }).tap()
  assert.match(await viewer.locator('strong').innerText(), /Logement 2/)
  const spacing = await page.addStyleTag({ content:
    'html{font-size:200%!important} *{letter-spacing:.12em!important;line-height:1.5!important;word-spacing:.16em!important}' })
  await viewer.evaluate(el => { el.scrollTop = el.scrollHeight })
  assert(await viewer.evaluate(el => el.scrollWidth <= el.clientWidth))
  assert(Math.abs((await image.boundingBox()).y) <= 1)
  await spacing.evaluate(el => el.remove())
  await page.setViewportSize({ width: 360, height: 820 })
  await viewer.getByRole('button', { name: 'Photo suivante' }).tap()
  assert.match(await viewer.locator('strong').innerText(), /Logement 1/)
  await viewer.locator('.gallery-close').tap()
  await page.locator('.room-views__expand:focus').waitFor()
  await page.locator('#room-d60ca600').tap()
  await page.waitForURL(/photo=3/)
  const tour = page.locator('.room-tour a')
  assert.match(await tour.last().innerText(), /Voir la fiche/)
  assert.match(await tour.first().innerText(), /Couchage · photo 1/)
  assert(await page.locator('.room-tour').evaluate(nav => nav.scrollWidth <= nav.clientWidth))
  await tour.first().tap()
  await page.waitForURL(/housing\/ba55a0cc$/)
  await tour.first().tap()
  await page.waitForURL(/housing\/d60ca600\?photo=3$/)
  await page.locator('.detail-crumb').tap()
  await page.locator('#room-d60ca600:focus').waitFor()
  await page.locator('.room-views__toggle').tap()
  const marker = page.locator('.comparison__mark').last()
  await marker.tap()
  assert.equal(await page.locator('td[data-marked]').count(), 16)
  await marker.tap()
  assert.equal(await page.locator('td[data-marked]').count(), 0)
  await page.goto(origin + '/kasa/#/?secteur=ecouen&equipement=wifi')
  const wider = page.getByRole('button', { name: /Élargir à « Hors Paris » · 4 logements/ })
  await wider.tap()
  await page.locator('.filter-meta:focus').waitFor()
  assert.equal(await page.locator('.dir-a-card').count(), 4)
  assert(page.url().includes('equipement=wifi'))
  await page.locator('.triptych__lead').first().tap()
  await page.locator('.detail-crumb').tap()
  const restore = page.getByRole('button', { name: 'Rétablir mes filtres' })
  await restore.waitFor()
  await page.locator('.header__nav a[href$="/about"]').tap()
  await page.locator('.header__brand').tap()
  await restore.waitFor()
  await page.locator('.compare-toggle').first().tap()
  await restore.tap()
  // The chosen home is still in the shortlist. Three other homes match.
  await page.getByRole('button', { name: 'Élargir à « Hors Paris » · +3 autres logements' }).waitFor()
  assert.equal(await page.locator('.comparison article').count(), 1)
  assert(page.url().includes('secteur=ecouen'))
}

async function checkDataSaver(page) {
  // Retire the compact-view test's gallery before observing a fresh visit.
  await page.goto('about:blank')
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', { value: { saveData: true } })
  })
  const requested = new Set()
  page.on('request', request => {
    const file = new URL(request.url()).pathname.split('/').pop()
    if (/^(accommodation-|profile-picture-)/.test(file)) requested.add(file)
  })
  // A new document must read the preference before mounting any cards.
  await page.goto(origin + '/kasa/?economy#/housing/c67ab8a7?photo=3')
  await page.locator('.gallery-retry').waitFor()
  const photos = page.locator('.stage-a__thumb')
  assert.equal(await photos.count(), 5)
  assert.equal(await photos.locator('img').count(), 0)
  if (page.viewportSize().width === 320) {
    const labels = photos.locator('.stage-a__label:visible')
    assert.deepEqual(await labels.allTextContents(), ['Salon', 'Chaussons', 'Cuisine', 'Étagères', 'Canapé'])
    assert(await photos.evaluateAll(items => items.every(button =>
      button.scrollWidth <= button.clientWidth && button.offsetHeight >= 44)))
  }
  assert.deepEqual([...requested], ['accommodation-20-3.jpg'])
  await photos.nth(2).press('ArrowRight')
  await page.waitForURL(/photo=4$/)
  await photos.nth(3).evaluate(button => {
    if (!button.matches(':focus[aria-pressed=true]')) throw Error('Lost selection')
  })
  await page.locator('.gallery-retry').waitFor()
  assert.deepEqual([...requested], ['accommodation-20-3.jpg', 'accommodation-20-4.jpg'])
  await photos.nth(3).press('ArrowDown')
  await photos.nth(4).and(page.locator(':focus[aria-pressed=true]')).waitFor()
  await page.keyboard.press('ArrowUp')
  const above = page.viewportSize().width === 320 ? 2 : 3
  await photos.nth(above).and(page.locator(':focus[aria-pressed=true]')).waitFor()
  await audit(page, 'Galerie économe')
  await page.goto(origin + '/kasa/?economy-catalogue#/')
  const card = page.locator('.dir-a-card').first()
  await card.locator('.listing-image-caption').waitFor()
  assert.equal(await page.locator('.triptych__thumb img, .host-mini img').count(), 0)
  const picker = card.locator('.card-views')
  const cover = await card.locator('a.triptych__lead').getAttribute('href')
  requested.clear()
  await picker.locator('summary').press('Enter')
  const kitchen = picker.getByRole('button', { name: /Cuisine/ })
  await kitchen.focus()
  assert.equal(await card.locator('a.triptych__lead').getAttribute('href'), cover)
  assert.equal([...requested].filter(name => name.startsWith('accommodation-20-')).length, 0)
  await kitchen.press('Enter')
  await card.locator('a.triptych__lead[href$="photo=3"]').waitFor()
  await picker.locator('button[aria-pressed=true]:focus').waitFor()
  assert.match(await picker.locator('summary').innerText(), /Cuisine/)
  await card.locator('.listing-image-caption').waitFor()
  assert.deepEqual([...requested].filter(name => name.startsWith('accommodation-20-')), ['accommodation-20-3.jpg'])
  await audit(page, 'Catalogue économe')
}

async function run() {
  const browser = await browserType.launch({
    executablePath: engine === 'chromium' ? process.env.CHROMIUM_PATH : undefined,
  })
  try {
    const cases = process.argv.includes('--touch') ? [] : [{ width: 320 }, { width: 1366 }]
    cases.push({ width: 360, touch: true })
    for (const { width, touch = false } of cases) {
      const page = await browser.newPage({
        viewport: { width, height: 820 },
        hasTouch: touch,
        isMobile: touch && engine !== 'firefox',
        reducedMotion: motion ? 'no-preference' : 'reduce',
      })
      page.setDefaultTimeout(5000)
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      // Serve only the checkout. The test never depends on remote services.
      await page.route('**/*', route => {
        const url = new URL(route.request().url())
        if (url.origin !== origin) return route.abort()
        const relative = decodeURIComponent(url.pathname).replace(/^\/kasa\//, '/')
        const file = path.resolve(root, '.' + relative, relative.endsWith('/') ? 'index.html' : '')
        if (!file.startsWith(root + path.sep)) return route.abort()
        return route.fulfill({ path: file })
      })
      if (touch) {
        await checkTouch(page)
      } else {
        await check(page, width)
        await checkCompact(page)
        await checkDataSaver(page)
      }
      assert.deepEqual(errors, [])
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await page.close()
      console.log(engine, width + 'px', touch ? 'touch OK' : 'OK')
    }
  } finally {
    await browser.close()
  }
}

run().catch(error => {
  console.error(error)
  process.exitCode = 1
})
