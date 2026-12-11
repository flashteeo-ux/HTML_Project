// OBSIDIAN — progressive enhancement.
// The pages are complete without JavaScript; this file only adds the interactive layer.

(() => {
  'use strict'

  const body = document.body
  const page = body.dataset.page

  /* ------------------------------------------------------- dust hologram */
  // Startseite: das Titelbild der Auswahl materialisiert sich aus Staub.
  // Läuft einmal, nur wenn Bewegung erlaubt ist, und ohne Einfluss auf das Layout.

  if (page === 'home') {
    const featured = document.querySelector('.vehicle-card--feature')
    const media = featured?.querySelector('.vehicle-media')
    const image = media?.querySelector('img')
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)')

    if (featured && media && image && !calm.matches)
      observeDust(featured, media, image)
  }

  function observeDust(card, media, image) {
    let started = false

    let fallback = 0
    const begin = () => {
      if (started) return
      started = true
      window.clearTimeout(fallback)
      if (image.complete && image.naturalWidth) runDust(media, image)
      else image.addEventListener('load', () => runDust(media, image), { once: true })
    }

    if (!('IntersectionObserver' in window)) return

    // Schon vor dem Sichtbarwerden als Hologramm vorbereiten, damit das Foto
    // beim Hereinscrollen nicht sichtbar zurückspringt. Der Fallback stellt das
    // Foto wieder her, falls die Beobachtung nie auslöst.
    image.style.transition = 'none'
    image.style.opacity = '0.28'
    image.addEventListener('error', () => { image.style.opacity = '1'; image.style.transition = '' }, { once: true })
    fallback = window.setTimeout(() => {
      if (started) return
      image.style.opacity = '1'
      image.style.transition = ''
    }, 25000)

    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      observer.disconnect()
      begin()
    }, { threshold: 0.05 })
    observer.observe(card)
  }

  function runDust(media, image) {
    const abort = () => {
      image.style.opacity = '1'
      image.style.transition = ''
    }

    const width = Math.round(media.getBoundingClientRect().width)
    const height = Math.round(media.getBoundingClientRect().height)
    if (width < 120 || height < 90) {
      abort()
      return
    }

    // Farbproben aus einer kleinen Kopie; deckt das Bild wie object-fit: cover ab.
    const sample = document.createElement('canvas')
    const sampleWidth = Math.min(420, width)
    const sampleHeight = Math.max(1, Math.round(sampleWidth * height / width))
    sample.width = sampleWidth
    sample.height = sampleHeight
    const sctx = sample.getContext('2d', { willReadFrequently: true })
    const scale = Math.max(sampleWidth / image.naturalWidth, sampleHeight / image.naturalHeight)
    const drawWidth = image.naturalWidth * scale
    const drawHeight = image.naturalHeight * scale
    sctx.drawImage(image, (sampleWidth - drawWidth) / 2, (sampleHeight - drawHeight) / 2, drawWidth, drawHeight)

    let pixels
    try {
      pixels = sctx.getImageData(0, 0, sampleWidth, sampleHeight).data
    } catch {
      abort() // z. B. file:// mit strengen Einstellungen
      return
    }

    const count = Math.min(5200, Math.max(900, Math.round(width * height / 130)))
    const particles = []
    for (let i = 0; i < count; i += 1) {
      const sx = Math.floor(Math.random() * sampleWidth)
      const sy = Math.floor(Math.random() * sampleHeight)
      const offset = (sy * sampleWidth + sx) * 4
      const red = pixels[offset]
      const green = pixels[offset + 1]
      const blue = pixels[offset + 2]
      if (red + green + blue < 54) continue // schwarze Flächen tragen keinen Staub
      const lift = 1.45
      const r = Math.min(255, Math.round(red * lift + 14))
      const g = Math.min(255, Math.round(green * lift + 12))
      const b = Math.min(255, Math.round(blue * lift + 10))
      const tx = (sx / sampleWidth) * width
      const ty = (sy / sampleHeight) * height
      particles.push({
        tx,
        ty,
        sx: tx + (Math.random() - 0.5) * 34,
        sy: ty + (Math.random() - 0.5) * 34 - 10,
        delay: Math.random() * 380,
        duration: 850 + Math.random() * 420,
        size: 1.1 + Math.random() * 1.9,
        alpha: 0.4 + Math.random() * 0.6,
        phase: Math.random() * Math.PI * 2,
        color: `rgb(${r},${g},${b})`,
      })
    }
    if (particles.length < 120) {
      abort()
      return
    }

    const canvas = document.createElement('canvas')
    canvas.className = 'dust-canvas'
    canvas.setAttribute('aria-hidden', 'true')
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    media.insertBefore(canvas, media.querySelector('figcaption'))

    const ctx = canvas.getContext('2d')
    ctx.scale(dpr, dpr)
    ctx.globalCompositeOperation = 'lighter'

    image.style.transition = 'none'
    image.style.opacity = '0.28'
    canvas.classList.add('is-live')

    const start = performance.now()
    let finished = false

    const finish = () => {
      if (finished) return
      finished = true
      image.style.transition = 'opacity 0.55s ease'
      image.style.opacity = '1'
      canvas.style.transition = 'opacity 0.6s ease'
      canvas.style.opacity = '0'
      window.setTimeout(() => {
        canvas.remove()
        image.style.transition = ''
        image.style.opacity = ''
      }, 700)
    }

    const tick = (now) => {
      const elapsed = now - start
      ctx.clearRect(0, 0, width, height)
      for (const particle of particles) {
        const local = Math.min(1, Math.max(0, (elapsed - particle.delay) / particle.duration))
        const eased = 1 - (1 - local) ** 3
        const wobble = Math.sin(elapsed / 420 + particle.phase) * (1 - eased) * 9
        const x = particle.sx + (particle.tx - particle.sx) * eased + wobble
        const y = particle.sy + (particle.ty - particle.sy) * eased - wobble * 0.6
        const flicker = 0.82 + 0.18 * Math.sin(elapsed / 110 + particle.phase * 2)
        ctx.globalAlpha = particle.alpha * (0.25 + 0.75 * eased) * flicker
        ctx.fillStyle = particle.color
        const size = particle.size * (1.7 - 0.7 * eased)
        ctx.fillRect(x, y, size, size)
      }
      if (elapsed < 2200) requestAnimationFrame(tick)
      else finish()
    }

    requestAnimationFrame(tick)
  }

  /* --------------------------------------------------------------- lineage */
  // Startseite: eine Linie wächst beim Scrollen in sechs Kapitel.
  // Die Pfade liegen als SVG vor; ohne JavaScript bleibt der Baum vollständig sichtbar.

  if (page === 'home') {
    const lineage = document.querySelector('[data-lineage]')
    if (lineage) initLineage(lineage)
  }

  function initLineage(section) {
    const tree = section.querySelector('[data-lineage-tree]')
    const paths = Array.from(section.querySelectorAll('.lineage-path'))
    const items = Array.from(section.querySelectorAll('[data-lineage-item]'))
    const mark = section.querySelector('[data-lineage-mark]')
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0

    section.classList.add('lineage--armed')
    section.dataset.lineage = 'ready'

    const render = (progress) => {
      const draw = Math.min(1, Math.max(0, progress))
      tree.style.setProperty('--draw', draw.toFixed(3))
      section.dataset.draw = draw.toFixed(3)

      paths.forEach((path, index) => {
        const start = index === 0 ? 0 : 0.04 + (index - 1) * 0.07
        const local = Math.min(1, Math.max(0, (draw - start) / 0.13))
        path.style.strokeDashoffset = String(1 - local)
      })

      items.forEach((item, index) => {
        item.classList.toggle('is-in', draw > 0.06 + index * 0.07)
      })
      mark.classList.toggle('is-in', draw > 0.68)
      tree.classList.toggle('is-complete', draw > 0.78)
      section.classList.toggle('is-in', draw > 0.02)
    }

    const update = () => {
      const rect = section.getBoundingClientRect()
      const progress = ((window.innerHeight - rect.top) / (window.innerHeight + rect.height)) * 1.45
      render(progress)
    }

    if (calm.matches) {
      render(1)
      return
    }

    const onScroll = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        update()
      })
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    update()
  }

  /* ---------------------------------------------------------- mobile menu */

  const menu = document.querySelector('.nav-mobile')
  if (menu) {
    const summary = menu.querySelector('summary')
    const syncMenuLabel = () => {
      if (!summary) return
      summary.setAttribute('aria-label', menu.open ? 'Menü schliessen' : 'Menü öffnen')
      const text = summary.querySelector('.nav-mobile-text')
      if (text) text.textContent = menu.open ? 'Schliessen' : 'Menü'
      body.classList.toggle('menu-open', menu.open)
    }
    const closeMenu = () => { menu.open = false }
    menu.querySelectorAll('a, button').forEach((item) => item.addEventListener('click', closeMenu))
    menu.addEventListener('toggle', syncMenuLabel)
    summary?.addEventListener('click', () => window.requestAnimationFrame(syncMenuLabel))
    syncMenuLabel()
    document.addEventListener('click', (event) => {
      if (menu.open && !menu.contains(event.target)) closeMenu()
    })
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !menu.open) return
      closeMenu()
      summary?.focus()
    })
    const wide = window.matchMedia('(min-width: 1180px)')
    const onWide = () => { if (wide.matches) closeMenu() }
    if (typeof wide.addEventListener === 'function') wide.addEventListener('change', onWide)
    else if (typeof wide.addListener === 'function') wide.addListener(onWide)
  }

  /* --------------------------------------------------------------- filters */

  const filterGroups = {
    hypercars: ['brand', 'category', 'drive', 'power'],
    luxury: ['brand', 'category', 'drive', 'power'],
    motorcycles: ['brand', 'type'],
    yachts: ['brand', 'category', 'length'],
    jets: ['brand', 'category', 'range'],
    immobilien: ['category'],
    kunst: ['category'],
  }

  if (filterGroups[page]) {
    const groups = filterGroups[page]
    let state = new URLSearchParams(window.location.search)
    state.delete('v')
    const cards = Array.from(document.querySelectorAll('[data-vehicle]'))
    const links = Array.from(document.querySelectorAll('[data-filter]'))
    const results = document.querySelector('[data-result-count]')
    const noun = document.querySelector('[data-result-noun]')
    const activeFilters = document.querySelector('#active-filters')
    const empty = document.querySelector('#catalog-empty')

    const active = (group) => state.get(group) || ''

    const matches = (card, currentGroup) => groups.every((group) => {
      if (group === currentGroup) return true
      const value = active(group)
      return !value || card.dataset[group] === value
    })

    const countFor = (group, value) => cards.filter((card) => {
      if (value && card.dataset[group] !== value) return false
      return matches(card, group)
    }).length

    const setUrl = () => {
      const query = state.toString()
      try {
        window.history.pushState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}`)
      } catch {
        // file:// und eingebettete Vorschauen erlauben pushState nicht.
      }
    }

    const renderChips = () => {
      if (!activeFilters) return
      activeFilters.replaceChildren()
      groups.forEach((group) => {
        const value = active(group)
        if (!value) return
        const link = links.find((item) => item.dataset.filter === group && item.dataset.value === value)
        const label = link ? link.dataset.label : value
        const chip = document.createElement('span')
        chip.className = 'filter-chip'
        chip.append(document.createTextNode(label))
        const remove = document.createElement('button')
        remove.type = 'button'
        remove.dataset.removeFilter = group
        remove.setAttribute('aria-label', `Filter ${label} entfernen`)
        remove.textContent = '×'
        chip.append(remove)
        activeFilters.append(chip)
      })
      activeFilters.hidden = !groups.some(active)
    }

    const apply = () => {
      state = new URLSearchParams(window.location.search)
      state.delete('v')
      let shown = 0
      cards.forEach((card) => {
        const visible = groups.every((group) => {
          const value = active(group)
          return !value || card.dataset[group] === value
        })
        card.hidden = !visible
        if (visible) shown += 1
      })

      if (results) results.textContent = String(shown)
      if (noun) {
        const nouns = {
          yachts: ['Yacht', 'Yachten'],
          jets: ['Jet', 'Jets'],
          immobilien: ['Immobilie', 'Immobilien'],
          kunst: ['Kunstwerk', 'Kunstwerke'],
        }
        const pair = nouns[page] || ['Fahrzeug', 'Fahrzeuge']
        noun.textContent = shown === 1 ? pair[0] : pair[1]
      }
      if (empty) empty.hidden = shown !== 0

      links.forEach((link) => {
        const group = link.dataset.filter
        const value = link.dataset.value || ''
        const isCurrent = active(group) === value
        if (isCurrent) link.setAttribute('aria-current', 'true')
        else link.removeAttribute('aria-current')
        const count = link.querySelector('.filter-count')
        if (count) count.textContent = String(countFor(group, value))
      })

      renderChips()
    }

    links.forEach((link) => {
      link.addEventListener('click', (event) => {
        event.preventDefault()
        const group = link.dataset.filter
        const value = link.dataset.value
        if (value) state.set(group, value)
        else state.delete(group)
        setUrl()
        apply()
      })
    })

    document.querySelectorAll('[data-filter-reset]').forEach((link) => {
      link.addEventListener('click', (event) => {
        event.preventDefault()
        groups.forEach((group) => state.delete(group))
        setUrl()
        apply()
      })
    })

    if (activeFilters) {
      activeFilters.addEventListener('click', (event) => {
        const button = event.target.closest('[data-remove-filter]')
        if (!button) return
        state.delete(button.dataset.removeFilter)
        setUrl()
        apply()
      })
    }

    window.addEventListener('popstate', apply)
    apply()
  }

  /* ----------------------------------------------------- mobile filter groups */

  const narrow = window.matchMedia('(max-width: 1179px)')
  const syncGroups = () => {
    document.querySelectorAll('.filter-group').forEach((group) => {
      group.open = !narrow.matches
    })
  }

  syncGroups()
  if (typeof narrow.addEventListener === 'function') narrow.addEventListener('change', syncGroups)
  else if (typeof narrow.addListener === 'function') narrow.addListener(syncGroups)

  /* ------------------------------------------------------------- vehicle dialog */

  const dialog = document.getElementById('vehicle-dialog')

  if (dialog) {
    const dialogImage = dialog.querySelector('#vehicle-dialog-image')
    const dialogBrand = dialog.querySelector('#vehicle-dialog-brand')
    const dialogTitle = dialog.querySelector('#vehicle-dialog-title')
    const dialogMeta = dialog.querySelector('#vehicle-dialog-meta')
    const dialogDescription = dialog.querySelector('#vehicle-dialog-description')
    const dialogSpecs = dialog.querySelector('#vehicle-dialog-specs')
    const dialogPrice = dialog.querySelector('#vehicle-dialog-price')
    const dialogPriceNote = dialog.querySelector('#vehicle-dialog-price-note')
    const dialogLink = dialog.querySelector('#vehicle-dialog-link')

    const openVehicle = (card, trigger) => {
      const media = card.querySelector('.vehicle-media img')
      if (dialogImage && media) {
        // media.src ist die 1920er-Datei; currentSrc kann bei kleinen Viewports 640 px sein.
        dialogImage.removeAttribute('srcset')
        dialogImage.sizes = ''
        dialogImage.src = media.src
        dialogImage.alt = media.alt
      }

      if (dialogBrand) dialogBrand.textContent = card.dataset.brandName || ''
      if (dialogTitle) dialogTitle.textContent = card.dataset.model || ''
      if (dialogMeta) {
        const kinds = { motorcycle: 'Motorrad', luxury: 'Luxusfahrzeug', yacht: 'Yacht', jet: 'Jet', property: 'Immobilie', art: 'Kunstwerk' }
        const kind = kinds[card.dataset.kind] || 'Hypercar'
        dialogMeta.textContent = `${card.dataset.categoryLabel || ''} · ${card.dataset.year || ''} · ${kind}`
      }
      if (dialogDescription) {
        const description = card.dataset.description || ''
        dialogDescription.textContent = description
        dialogDescription.hidden = !description
        if (description) dialog.setAttribute('aria-describedby', 'vehicle-dialog-description')
        else dialog.removeAttribute('aria-describedby')
      }
      if (dialogPrice) dialogPrice.textContent = card.dataset.price || 'Preis auf Anfrage'
      if (dialogPriceNote) {
        const priceNote = card.dataset.priceNote || ''
        dialogPriceNote.textContent = priceNote
        dialogPriceNote.hidden = !priceNote
      }

      const formVehicle = dialog.querySelector('[data-dialog-vehicle]')
      const formInterest = dialog.querySelector('[data-dialog-interest]')
      if (formVehicle) formVehicle.value = `${card.dataset.brandName || ''} ${card.dataset.model || ''}`.trim()
      if (formInterest) {
        const interests = { motorcycle: 'Motorcycles', luxury: 'Luxury', yacht: 'Yachten', jet: 'Jets', property: 'Immobilien', art: 'Kunst' }
        formInterest.value = interests[card.dataset.kind] || 'Hypercars'
      }

      if (dialogSpecs) {
        dialogSpecs.replaceChildren()
        let specs = []
        try {
          specs = JSON.parse(card.dataset.specs || '[]')
        } catch {
          specs = []
        }
        specs.forEach(([label, value]) => {
          const item = document.createElement('div')
          const term = document.createElement('dt')
          const description = document.createElement('dd')
          term.textContent = label
          description.textContent = value
          item.append(term, description)
          dialogSpecs.append(item)
        })
      }

      // Auch beim Klick auf die Kartenfläche den Fahrzeugparameter mitgeben.
      const detailLink = trigger || card.querySelector('[data-vehicle-open]')
      if (dialogLink && detailLink) dialogLink.href = detailLink.getAttribute('href')
      if (typeof dialog.showModal === 'function') dialog.showModal()
    }

    // Direkte Listener: der echte Maus-Klick auf «Details ansehen» soll den Dialog
    // auch dann öffnen, wenn die Dokument-Delegation weiter unten nicht greift.
    document.querySelectorAll('[data-vehicle-open]').forEach((trigger) => {
      trigger.addEventListener('click', (event) => {
        const card = trigger.closest('[data-vehicle]')
        if (!card) return
        event.preventDefault()
        openVehicle(card, trigger)
      })
    })

    document.addEventListener('click', (event) => {
      // Die «Details ansehen»-Links haben ihre eigenen Listener oben; hier nur
      // noch der Klick auf die übrige Kartenfläche.
      const card = event.target.closest('[data-vehicle]')
      if (card && !event.target.closest('a, button, input, select, textarea, label')) {
        event.preventDefault()
        openVehicle(card, null)
        return
      }

      if (event.target.closest('[data-dialog-close]')) {
        dialog.close()
      }
    })

    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close()
    })
  }

  /* ------------------------------------------------------------ contact prefill */

  if (page === 'contact') {
    const params = new URLSearchParams(window.location.search)
    const interest = params.get('interesse')
    const select = document.getElementById('interesse')

    if (select && interest) {
      const option = Array.from(select.options).find((item) => item.value === interest)
      if (option) select.value = interest
    }

    const vehicle = params.get('fahrzeug')
    const vehicleField = document.getElementById('fahrzeug')
    if (vehicle && vehicleField) vehicleField.value = vehicle.slice(0, 80)
  }
})()
