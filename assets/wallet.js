/* OBSIDIAN — wallet. Gives the visitor a starting balance, shows a market
   price for every model, lets them buy it, add extras and see the cart.
   The balance goes down and is saved in the browser. No dependencies. */
(function () {
  'use strict'

  var KEY = 'obsidian-wallet-v1'
  var START = 1500000000
  var CHF_PER_USD = 0.88

  var EXTRAS = {
    hypercar: [
      { id: 'software', label: 'Leistungs-Software', effect: '+90 PS', price: 65000 },
      { id: 'turbo', label: 'Turbolader-Update', effect: '+120 PS, mehr Drehmoment', price: 78000 },
      { id: 'auspuff', label: 'Sportauspuff', effect: '−18 % Abgas, +6 PS', price: 48000 },
      { id: 'abgas', label: 'Abgas-Nachbehandlung', effect: '−32 % Abgas, Euro 6d', price: 26000 },
      { id: 'bremse', label: 'Keramikbremse', effect: 'kürzerer Bremsweg', price: 38000 },
      { id: 'fahrwerk', label: 'Gewindefahrwerk', effect: '−20 mm, straffer', price: 32000 },
      { id: 'felgen', label: 'Schmiedefelgen', effect: '−4,2 kg pro Rad', price: 22000 },
      { id: 'aero', label: 'Aero-Paket', effect: 'mehr Abtrieb', price: 54000 },
      { id: 'innenraum', label: 'Alcantara-Innenraum', effect: 'leichter, griffiger', price: 19000 },
      { id: 'lack', label: 'Mattlack', effect: 'neue Farbe, seidenmatt', price: 26000 }
    ],
    luxury: [
      { id: 'auspuff', label: 'Sportauspuff', effect: '−14 % Abgas, +4 PS', price: 34000 },
      { id: 'abgas', label: 'Abgas-Nachbehandlung', effect: '−28 % Abgas, Euro 6d', price: 21000 },
      { id: 'fahrwerk', label: 'Adaptivfahrwerk', effect: 'komfortabler, tiefer', price: 28000 },
      { id: 'felgen', label: 'Schmiedefelgen', effect: '−3,1 kg pro Rad', price: 16000 },
      { id: 'innenraum', label: 'Leder-Innenraum', effect: 'handgenäht', price: 15000 },
      { id: 'sound', label: 'Soundsystem', effect: '18 Lautsprecher', price: 12000 },
      { id: 'reifen', label: 'Winterreifen', effect: 'sicher im Schnee', price: 6000 },
      { id: 'lack', label: 'Zweifarb-Lack', effect: 'neue Farbe, zweifarbig', price: 22000 }
    ],
    motorcycle: [
      { id: 'mapping', label: 'Mapping', effect: '+12 PS, sauberer', price: 8500 },
      { id: 'auspuff', label: 'Slip-on-Auspuff', effect: '−15 % Abgas, −4 kg', price: 6400 },
      { id: 'abgas', label: 'Abgas-Kat', effect: '−26 % Abgas, Euro 5', price: 3800 },
      { id: 'fahrwerk', label: 'Federbein', effect: 'einstellbar, straffer', price: 5200 },
      { id: 'reifen', label: 'Slicks', effect: 'mehr Grip auf der Rennstrecke', price: 3200 },
      { id: 'kette', label: 'Leichtbau-Kette', effect: '−1,1 kg', price: 1800 },
      { id: 'sitzbank', label: 'Racing-Sitzbank', effect: 'höher, flacher', price: 2400 }
    ],
    yacht: [
      { id: 'motor', label: 'Motor-Update', effect: '+4 Knoten', price: 1200000 },
      { id: 'innenraum', label: 'Interieur', effect: 'neue Kabine', price: 800000 },
      { id: 'lack', label: 'Lackierung', effect: 'neue Farbe', price: 350000 },
      { id: 'sound', label: 'Sound-System', effect: 'Deck und Salon', price: 180000 }
    ],
    jet: [
      { id: 'avionik', label: 'Avionik-Update', effect: 'neue Displays', price: 2400000 },
      { id: 'innenraum', label: 'Kabine', effect: 'neue Sitze', price: 1500000 },
      { id: 'lack', label: 'Lackierung', effect: 'neue Farbe', price: 420000 }
    ]
  }

  function emptyState() {
    return { balance: START, owned: [], upgrades: {}, items: {} }
  }

  function load() {
    try {
      var raw = window.localStorage.getItem(KEY)
      if (!raw) return emptyState()
      var data = JSON.parse(raw)
      if (typeof data.balance !== 'number' || !Array.isArray(data.owned)) return emptyState()
      if (!data.upgrades || typeof data.upgrades !== 'object') data.upgrades = {}
      if (!data.items || typeof data.items !== 'object') data.items = {}
      return { balance: data.balance, owned: data.owned, upgrades: data.upgrades, items: data.items }
    } catch (error) {
      return emptyState()
    }
  }

  function save() {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(state))
    } catch (error) {
      /* private mode: keep the money for this page only */
    }
  }

  var state = load()
  var hud
  var hudValue
  var cartCount

  function money(value) {
    return 'CHF ' + Math.round(value).toLocaleString('de-CH').replace(/\u00a0/g, ' ')
  }

  function usdPrice(text) {
    if (!text) return 0
    var raw = String(text).replace(/['\u2019]/g, '')
    var match = raw.match(/(\d+(?:[.,]\d+)?)/)
    if (!match) return 0
    var number = parseFloat(match[1].replace(',', '.'))
    if (!isFinite(number) || number <= 0) return 0
    if (/mrd|milliard/i.test(raw)) number *= 1000000000
    else if (/mio|million/i.test(raw)) number *= 1000000
    return number
  }

  var BASE = {
    hypercar: { base: 1500000, perPs: 2000 },
    luxury: { base: 300000, perPs: 400 },
    motorcycle: { base: 30000, perPs: 600 },
    yacht: { base: 60000000, perPs: 0 },
    jet: { base: 20000000, perPs: 0 }
  }

  function derivedPrice(card) {
    var kind = card.dataset.kind || 'hypercar'
    var rule = BASE[kind] || BASE.hypercar
    var ps = parseInt(String(card.dataset.powerLabel || '').replace(/[^\d]/g, ''), 10) || 0
    var year = parseInt(card.dataset.year || '0', 10) || 0
    return rule.base + ps * rule.perPs + Math.max(0, year - 2000) * 20000
  }

  /* Reads the price that is already printed on the card, for example
     "CHF 48’000’000" or "ca. 278 Mio. USD". */
  function textMarket(card) {
    var el = card.querySelector('.vehicle-price')
    if (!el) return 0
    var text = (el.textContent || '').replace(/[\u2019'\u00a0\s]/g, '')
    var match = text.match(/(\d+(?:[.,]\d+)?)/)
    if (!match) return 0
    var number = parseFloat(match[1].replace(',', '.'))
    if (!isFinite(number) || number < 1000) return 0
    if (/mrd|milliard/i.test(text)) number *= 1000000000
    else if (/mio|million/i.test(text)) number *= 1000000
    if (/CHF/i.test(text)) return Math.round(number)
    if (/EUR/i.test(text)) return Math.round(number * 0.95)
    if (/GBP/i.test(text)) return Math.round(number * 1.12)
    return Math.round(number * CHF_PER_USD)
  }

  function priceFor(card) {
    var fixed = parseFloat(card.dataset.priceChf)
    if (isFinite(fixed) && fixed > 0) return Math.round(fixed)
    var printed = textMarket(card)
    if (printed > 0) return printed
    var usd = usdPrice(card.dataset.price)
    var chf = usd > 0 ? usd * CHF_PER_USD : derivedPrice(card)
    return Math.max(10000, Math.round(chf / 10000) * 10000)
  }

  function cardId(card) {
    var brand = card.dataset.brand || ''
    var model = card.dataset.model || ''
    return (brand + '-' + model).toLowerCase().replace(/[^a-z0-9]+/g, '-')
  }

  function extraById(kind, id) {
    var list = EXTRAS[kind] || []
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].id === id) return list[i]
    }
    return null
  }

  function toast(text) {
    var note = document.createElement('p')
    note.className = 'wallet-toast'
    note.textContent = text
    document.body.appendChild(note)
    window.setTimeout(function () {
      if (note.parentNode) note.parentNode.removeChild(note)
    }, 2800)
  }

  function renderHud() {
    if (!hudValue) return
    hudValue.textContent = money(state.balance)
    hud.classList.toggle('is-low', state.balance < 1000000)
  }

  function notEnough(price) {
    toast('Zu wenig Vermögen. Es fehlen ' + money(price - state.balance) + '.')
    hud.classList.add('is-low')
    window.setTimeout(renderHud, 1400)
  }

  /* ------------------------------------------------------------- Warenkorb */

  function cartEntries() {
    var entries = []
    state.owned.forEach(function (id) {
      var item = state.items[id] || {}
      var extras = (state.upgrades[id] || []).map(function (extraId) {
        var extra = extraById(item.kind, extraId)
        return extra ? { label: extra.label, price: extra.price } : { label: extraId, price: 0 }
      })
      entries.push({
        id: id,
        name: (item.brand ? item.brand + ' ' : '') + (item.model || id),
        price: item.price || 0,
        extras: extras
      })
    })
    return entries
  }

  function cartSum(entries) {
    var total = 0
    entries.forEach(function (entry) {
      total += entry.price
      entry.extras.forEach(function (extra) {
        total += extra.price
      })
    })
    return total
  }

  function updateCartBadge() {
    if (!cartCount) return
    cartCount.textContent = String(cartEntries().length)
  }

  /* Nimmt ein Stück wieder aus dem Warenkorb und gibt das Geld zurück. */
  function removeItem(id) {
    var index = state.owned.indexOf(id)
    if (index === -1) return

    var item = state.items[id] || {}
    var refund = item.price || 0
    var extras = state.upgrades[id] || []
    extras.forEach(function (extraId) {
      var extra = extraById(item.kind, extraId)
      if (extra) refund += extra.price
    })

    state.owned.splice(index, 1)
    delete state.items[id]
    delete state.upgrades[id]
    state.balance += refund

    save()
    renderHud()
    updateCartBadge()
    renderCartPage()
    toast('Entfernt. ' + money(refund) + ' zurück.')
  }

  /* The cart page reads its numbers from these data hooks. */
  function renderCartPage() {
    var list = document.querySelector('[data-cart-list]')
    if (!list) return

    var entries = cartEntries()
    list.textContent = ''

    if (!entries.length) {
      var empty = document.createElement('li')
      empty.className = 'cart-empty'
      empty.textContent = 'Der Warenkorb ist leer. Klicke in der Kollektion auf «Kaufen».'
      list.appendChild(empty)
    }

    entries.forEach(function (entry) {
      var item = document.createElement('li')
      item.className = 'cart-item'

      var name = document.createElement('h3')
      name.className = 'cart-item-name'
      name.textContent = entry.name

      var price = document.createElement('p')
      price.className = 'cart-item-price'
      price.textContent = money(entry.price)

      var main = document.createElement('div')
      main.className = 'cart-item-main'
      main.appendChild(name)
      main.appendChild(price)

      var remove = document.createElement('button')
      remove.type = 'button'
      remove.className = 'cart-item-remove'
      remove.textContent = 'Entfernen'
      remove.setAttribute('aria-label', entry.name + ' entfernen')
      remove.addEventListener('click', function () {
        removeItem(entry.id)
      })

      var head = document.createElement('div')
      head.className = 'cart-item-head'
      head.appendChild(main)
      head.appendChild(remove)

      item.appendChild(head)

      if (entry.extras.length) {
        var extras = document.createElement('ul')
        extras.className = 'cart-item-extras'
        entry.extras.forEach(function (extra) {
          var row = document.createElement('li')
          row.textContent = extra.label + ' · ' + money(extra.price)
          extras.appendChild(row)
        })
        item.appendChild(extras)
      }

      list.appendChild(item)
    })

    var countEl = document.querySelector('[data-cart-count]')
    if (countEl) countEl.textContent = String(entries.length)
    var totalEl = document.querySelector('[data-cart-total]')
    if (totalEl) totalEl.textContent = money(cartSum(entries))
    var balanceEl = document.querySelector('[data-cart-balance]')
    if (balanceEl) balanceEl.textContent = money(state.balance)
    var emptyState = document.querySelector('[data-cart-empty]')
    if (emptyState) emptyState.hidden = entries.length > 0
  }

  function buildCartLink() {
    var link = document.createElement('a')
    link.className = 'wallet-cart-toggle'
    link.href = 'warenkorb.html'
    link.textContent = 'Warenkorb'

    cartCount = document.createElement('span')
    cartCount.className = 'wallet-cart-badge'
    cartCount.textContent = '0'
    link.appendChild(cartCount)

    hud.appendChild(link)
  }

  /* ---------------------------------------------------------------- Extras */

  function buildExtras(card) {
    var list = EXTRAS[card.dataset.kind]
    if (!list || !list.length) return
    if (card.querySelector('.vehicle-extras')) return

    var owned = state.upgrades[cardId(card)] || []
    var box = document.createElement('div')
    box.className = 'vehicle-extras'

    var head = document.createElement('div')
    head.className = 'vehicle-extras-head'

    var title = document.createElement('p')
    title.className = 'vehicle-extras-title'
    title.textContent = 'Extras'

    var count = document.createElement('span')
    count.className = 'vehicle-extras-count'
    count.textContent = owned.length + ' / ' + list.length
    title.appendChild(count)

    var toggle = document.createElement('button')
    toggle.type = 'button'
    toggle.className = 'vehicle-extras-toggle'
    toggle.setAttribute('aria-expanded', 'false')
    toggle.textContent = 'Nachrüsten'

    head.appendChild(title)
    head.appendChild(toggle)

    var row = document.createElement('div')
    row.className = 'vehicle-extras-list'
    row.hidden = true

    toggle.addEventListener('click', function (event) {
      event.preventDefault()
      event.stopPropagation()
      var open = row.hidden
      row.hidden = !open
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false')
      toggle.textContent = open ? 'Schliessen' : 'Nachrüsten'
    })

    list.forEach(function (extra) {
      var button = document.createElement('button')
      button.type = 'button'
      button.className = 'extra'

      var name = document.createElement('strong')
      name.textContent = extra.label
      var effect = document.createElement('span')
      effect.textContent = extra.effect
      var cost = document.createElement('b')
      cost.textContent = money(extra.price)

      if (owned.indexOf(extra.id) !== -1) {
        button.classList.add('is-on')
        button.disabled = true
        cost.textContent = 'eingebaut'
      }

      button.appendChild(name)
      button.appendChild(effect)
      button.appendChild(cost)
      button.addEventListener('click', function (event) {
        event.preventDefault()
        event.stopPropagation()
        buyExtra(card, extra, button, cost)
      })
      row.appendChild(button)
    })

    box.appendChild(head)
    box.appendChild(row)

    /* Die grosse Karte auf der Startseite hat ein festes Raster. Damit sich dort
       nichts verschiebt, steht das Extra-Feld unter der Karte, nicht darin. */
    if (card.classList.contains('vehicle-card--feature')) {
      if (card.parentNode) card.parentNode.insertBefore(box, card.nextSibling)
      else card.appendChild(box)
    } else {
      var foot = card.querySelector('.vehicle-foot')
      if (foot && foot.parentNode) foot.parentNode.insertBefore(box, foot)
      else card.appendChild(box)
    }
  }

  function markOwned(card, button) {
    card.classList.add('is-owned')
    var target = button || card.querySelector('.btn-buy')
    if (target) {
      target.textContent = 'Gekauft'
      target.disabled = true
    }
    buildExtras(card)
  }

  function buyExtra(card, extra, button, cost) {
    var id = cardId(card)
    var owned = state.upgrades[id] || []
    if (owned.indexOf(extra.id) !== -1) return

    if (state.balance < extra.price) {
      notEnough(extra.price)
      return
    }

    state.balance = state.balance - extra.price
    owned.push(extra.id)
    state.upgrades[id] = owned
    save()
    renderHud()
    updateCartBadge()
    renderCartPage()

    button.classList.add('is-on')
    button.disabled = true
    if (cost) cost.textContent = 'eingebaut'

    var countEl = card.querySelector('.vehicle-extras-count')
    if (countEl) {
      var all = (EXTRAS[card.dataset.kind] || []).length
      countEl.textContent = owned.length + ' / ' + all
    }

    toast('Eingebaut: ' + extra.label + ' — ' + extra.effect)
  }

  function buy(card, price, button) {
    var id = cardId(card)
    if (state.owned.indexOf(id) !== -1) return

    if (state.balance < price) {
      notEnough(price)
      return
    }

    state.balance = state.balance - price
    state.owned.push(id)
    state.items[id] = {
      brand: card.dataset.brandName || '',
      model: card.dataset.model || '',
      kind: card.dataset.kind || '',
      price: price
    }
    save()
    renderHud()
    updateCartBadge()
    renderCartPage()
    markOwned(card, button)
    toast('Gekauft für ' + money(price) + ': ' + card.dataset.brandName + ' ' + card.dataset.model)
  }

  /* ---------------------------------------------------------------- Dialog */

  function dialogCard() {
    var dialog = document.querySelector('.vehicle-dialog')
    if (!dialog) return null
    var titleEl = dialog.querySelector('#vehicle-dialog-title')
    var brandEl = dialog.querySelector('#vehicle-dialog-brand')
    var title = titleEl ? titleEl.textContent.trim() : ''
    var brand = brandEl ? brandEl.textContent.trim() : ''
    if (!title) return null

    var cards = document.querySelectorAll('.vehicle-card')
    var fallback = null
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i]
      if (card.dataset.model !== title) continue
      if (brand && card.dataset.brandName === brand) return card
      if (!fallback) fallback = card
    }
    return fallback
  }

  function syncDialogButton(card, button) {
    if (!card || !button) return
    if (state.owned.indexOf(cardId(card)) !== -1) {
      button.textContent = 'Gekauft'
      button.disabled = true
    } else {
      button.textContent = 'Kaufen'
      button.disabled = false
    }
  }

  function wireDialog() {
    var dialog = document.querySelector('.vehicle-dialog')
    if (!dialog) return
    var button = dialog.querySelector('[data-dialog-buy]')
    if (!button || button.dataset.wired === '1') return
    button.dataset.wired = '1'

    button.addEventListener('click', function (event) {
      event.preventDefault()
      var card = dialogCard()
      if (!card) return
      if (state.owned.indexOf(cardId(card)) === -1) buy(card, priceFor(card), null)
      syncDialogButton(card, button)
      var shown = dialog.querySelector('#vehicle-dialog-price')
      if (shown) shown.textContent = money(priceFor(card))
    })

    document.addEventListener('click', function (event) {
      var target = event.target
      if (!target || !target.closest) return
      if (!target.closest('.vehicle-card, [data-vehicle-open]')) return
      window.setTimeout(function () {
        syncDialogButton(dialogCard(), button)
      }, 60)
    }, true)
  }

  function buildCard(card) {
    var price = priceFor(card)
    card.dataset.price = money(price)

    var foot = card.querySelector('.vehicle-foot')
    if (!foot) return

    var priceEl = foot.querySelector('.vehicle-price')
    if (!priceEl) {
      priceEl = document.createElement('p')
      priceEl.className = 'vehicle-price'
      foot.insertBefore(priceEl, foot.firstChild)
    }
    priceEl.textContent = money(price)

    var button = document.createElement('button')
    button.type = 'button'
    button.className = 'btn-buy'
    button.textContent = 'Kaufen'
    button.addEventListener('click', function (event) {
      event.preventDefault()
      event.stopPropagation()
      buy(card, price, button)
    })
    foot.appendChild(button)

    if (state.owned.indexOf(cardId(card)) !== -1) markOwned(card, button)
  }

  function buildHud() {
    hud = document.createElement('div')
    hud.className = 'wallet-hud'
    hud.setAttribute('role', 'status')

    var label = document.createElement('span')
    label.className = 'wallet-hud-label'
    label.textContent = 'Vermögen'

    hudValue = document.createElement('span')
    hudValue.className = 'wallet-hud-value'

    var reset = document.createElement('button')
    reset.type = 'button'
    reset.className = 'wallet-reset'
    reset.textContent = 'Neu'
    reset.title = 'Vermögen zurücksetzen'
    reset.addEventListener('click', function () {
      state = emptyState()
      save()
      window.location.reload()
    })

    hud.appendChild(label)
    hud.appendChild(hudValue)
    hud.appendChild(reset)
    document.body.appendChild(hud)
    renderHud()
    buildCartLink()
    updateCartBadge()
  }

  function patchDialogNote() {
    var note = document.querySelector('.dialog-note')
    if (!note) return
    note.textContent = note.textContent.replace(
      /Preis und Verfügbarkeit auf Anfrage\./,
      'Der Preis ist der aktuelle Marktwert. Beim Kauf wird er vom Vermögen abgezogen.'
    )
  }

  function start() {
    if (document.querySelector('[data-cart-list]')) renderCartPage()
    if (!document.querySelector('.vehicle-card')) return
    buildHud()

    var cards = document.querySelectorAll('.vehicle-card')
    Array.prototype.forEach.call(cards, function (card) {
      card.removeAttribute('data-price-note')
      buildCard(card)
    })

    patchDialogNote()
    wireDialog()
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start)
  } else {
    start()
  }
})()
