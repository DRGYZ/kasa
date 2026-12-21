const assert = require('node:assert/strict')
const path = require('node:path')
const engine = process.argv[2] ?? 'chromium'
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
  await page.goto(origin + '/kasa/')
  const skip = page.locator('.skip-link')
  await skip.waitFor({ state: 'attached' })
  await page.keyboard.press('Tab')
  await page.locator('.skip-link:focus').waitFor()
  await page.keyboard.press('Enter')
  await page.locator('main:focus').waitFor()
  await page.emulateMedia({ forcedColors: 'active' })
  assert.equal(await page.locator('.filter-pill[aria-pressed=true]').evaluate(el => getComputedStyle(el).textDecorationLine), 'underline')
  await page.emulateMedia({ forcedColors: 'none' })
  const last = page.locator('.dir-a-card').last()
  await last.waitFor({ state: 'attached' })
  assert.equal(await last.locator('img').count(), 0)
  await last.scrollIntoViewIfNeeded()
  await last.locator('.triptych__lead img').waitFor()
  const initials = await last.locator('.host-initials').innerText()
  const host = (await last.locator('.host-mini__name').innerText()).split(' : ')[1]
  assert.equal(initials, host.split(' ').slice(0, 2).map(part => part[0]).join(''))
  if (width === 320) {
    assert(await page.locator('.amenities input').first().isHidden())
    await page.locator('.equipment-toggle').click()
  }
  assert.equal(await page.locator('.dir-a-card').first().evaluate(el => getComputedStyle(el).transitionDuration), '0s')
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
  // Remote listing assets are blocked to exercise the local placeholder.
  await page.waitForSelector('.triptych__lead img[alt*="indisponible"]')
  const strip = page.locator('.triptych').first()
  const lead = strip.locator('.triptych__lead')
  await lead.locator('.triptych__description').waitFor()
  assert.equal(await lead.locator('.triptych__description').innerText(), await lead.getAttribute('aria-description'))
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
  const address = origin + '/kasa/#/housing/' + require('../src/data/logements.json')[0].id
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
    const buttons = page.locator('#comparison article button')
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

  const area = page.getByLabel('Arrondissement ou commune')
  await area.selectOption('paris-11e')
  await page.locator('.filter-meta').filter({ hasText: '3 logements affichés' }).waitFor()
  await page.reload()
  assert.equal(await area.inputValue(), 'paris-11e')
  assert.equal(await page.locator('.dir-a-card').count(), 3)
  await area.selectOption('arnouville')
  await page.locator('.filter-meta').filter({ hasText: '2 logements affichés' }).waitFor()

  await page.goto(origin + '/kasa/#/?secteur=paris-17e&note=5&equipement=wifi&equipement=parking&comparer=c67ab8a7&comparer=b9123946')
  await page.locator('.comparison tbody tr:first-child .comparison__priority').waitFor()
  assert.match(await page.locator('.comparison tbody th').first().innerText(), /Parking/)
  await page.getByRole('button', { name: 'Inclure ces 2 logements dans les résultats' }).press('Enter')
  await page.locator('.filter-meta:focus').filter({ hasText: '18 logements affichés' }).waitFor()
  assert.equal(await page.locator('.comparison__recovery').count(), 0)
  assert.equal(await page.locator('.compare-toggle[aria-pressed=true]').count(), 2)
  assert.match(page.url(), /equipement=wifi/)
  assert.doesNotMatch(page.url(), /parking|secteur|note=/)

  const kept = '?secteur=rive-gauche&note=5&equipement=wifi&equipement=parking&equipement=lift&equipement=washer'
  await page.goto(origin + '/kasa/#/' + kept + '&equipement=desk&comparer=c67ab8a7')
  const removeDesk = page.getByRole('button', { name: 'Retirer Bureau · 1 logement' })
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

  await page.locator('.compare-toggle').last().focus()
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

  await page.goto(origin + '/kasa/#/?equipement=baignoire')
  const more = page.locator('.more-amenities summary')
  await more.waitFor()
  assert.match(await more.innerText(), /Baignoire/)
  assert.equal(await page.locator('.dir-a-card').count(), 1)
  await page.locator('#listing-cb02d69b').waitFor()
  await more.press('Enter')
  await page.getByRole('checkbox', { name: /Baignoire/ }).click()
  await page.locator('.more-amenities input:checked').waitFor({ state: 'detached' })
  await page.getByRole('button', { name: /Replier la liste · 20 logements/ }).click()
  await page.locator('.more-amenities summary:focus').waitFor()
  await page.waitForURL(url => !url.hash.includes('equipement='))
  assert.equal(await page.locator('.dir-a-card').count(), 20)
  await page.goto(origin + '/kasa/#/?comparer=c67ab8a7&comparer=b9123946')
  const heading = page.locator('#comparison-title:focus')
  await heading.waitFor()
  await page.reload()
  await heading.waitFor()
  const top = (await heading.boundingBox()).y
  assert(top >= -1 && top < 150)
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

async function checkTouch(page) {
  await page.goto(origin + '/kasa/')
  assert(await page.locator('.area-select').first().evaluate(el => parseFloat(getComputedStyle(el).fontSize) >= 16))
  const compare = page.locator('.compare-toggle').first()
  await compare.waitFor()
  assert((await compare.boundingBox()).height >= 44)
  assert((await page.locator('.dir-a-card').first().boundingBox()).y < 600)
  await compare.tap()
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
        reducedMotion: 'reduce',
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
