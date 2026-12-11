/* OBSIDIAN — GTA$ Edition
   Active only with ?gta6=1, or after opening the GTA edition.
   The normal site stays unchanged. */
(() => {
  const key = 'obsidian-gta6'
  const params = new URLSearchParams(location.search)

  if (params.get('gta6') === '0') {
    try { sessionStorage.removeItem(key) } catch (error) {}
    return
  }

  let remembered = false
  try { remembered = sessionStorage.getItem(key) === '1' } catch (error) {}
  const active = params.get('gta6') === '1' || remembered
  if (!active) return

  const body = document.body
  if (!body) return

  try { sessionStorage.setItem(key, '1') } catch (error) {}
  body.classList.add('gta6')
  body.dataset.gta6 = 'on'

  const theme = document.createElement('link')
  theme.rel = 'stylesheet'
  theme.href = 'css/gta6.css?v=1'
  document.head.append(theme)

  const hud = document.createElement('div')
  hud.className = 'gta6-hud'
  hud.innerHTML = '<span class="gta6-hud-label">GTA$</span><span class="gta6-hud-value">1,000,000</span><span class="gta6-hud-note">VICE EDITION</span>'
  const exit = document.createElement('a')
  exit.className = 'gta6-exit'
  exit.href = '?gta6=0'
  exit.textContent = 'Original'
  hud.append(exit)
  body.append(hud)

  const badge = document.createElement('div')
  badge.className = 'gta6-badge'
  badge.setAttribute('aria-hidden', 'true')
  badge.textContent = 'OBSIDIAN · GTA$ EDITION'
  body.append(badge)

  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', '#0a0014')

  const keepMode = () => {
    document.querySelectorAll('a[href]').forEach((anchor) => {
      const href = anchor.getAttribute('href')
      if (!href || href.startsWith('#') || /^(mailto:|tel:|https?:)/.test(href)) return
      try {
        const url = new URL(href, location.href)
        if (url.origin !== location.origin) return
        if (url.searchParams.get('gta6') === '0') return
        url.searchParams.set('gta6', '1')
        anchor.href = url.href
      } catch (error) {}
    })
  }

  const convert = (node) => {
    if (!node.nodeValue || !/(CHF|Preis auf Anfrage)/.test(node.nodeValue)) return
    const parts = node.nodeValue.split(/(CHF|Preis auf Anfrage)/g)
    const fragment = document.createDocumentFragment()
    for (const part of parts) {
      if (part === 'CHF' || part === 'Preis auf Anfrage') {
        const mark = document.createElement('span')
        mark.className = 'gta6-money'
        mark.textContent = part === 'CHF' ? 'GTA$' : 'GTA$ auf Anfrage'
        fragment.append(mark)
      } else if (part) {
        fragment.append(document.createTextNode(part))
      }
    }
    node.replaceWith(fragment)
  }

  const walk = (root) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement
        if (!parent || /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA)$/.test(parent.tagName)) {
          return NodeFilter.FILTER_REJECT
        }
        return NodeFilter.FILTER_ACCEPT
      }
    })
    const nodes = []
    while (walker.nextNode()) nodes.push(walker.currentNode)
    nodes.forEach(convert)
  }

  walk(body)
  keepMode()

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node.nodeType === Node.TEXT_NODE) convert(node)
        if (node.nodeType === Node.ELEMENT_NODE) walk(node)
      }
    }
  })
  observer.observe(body, { childList: true, subtree: true })

  document.title = 'GTA$ · ' + document.title.replace(/^GTA\$ · /, '')

  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const value = hud.querySelector('.gta6-hud-value')
    let cash = 1000000
    setInterval(() => {
      cash += Math.floor(Math.random() * 900) + 50
      value.textContent = cash.toLocaleString('en-US')
    }, 1800)
  }
})()
