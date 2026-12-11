// OBSIDIAN — chain effects: home transition, scroll line.
// Runs after site.js. Decorative only; all links keep working without it.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const LINK_PATH = 'M22 10H40c6.6 0 12 5.4 12 12s-5.4 12-12 12H22c-6.6 0-12-5.4-12-12s5.4-12 12-12H18'
  const linkSvg = (hot) =>
    `<svg viewBox="0 0 64 44" aria-hidden="true" focusable="false"><path class="chain-link${hot ? ' chain-link--hot' : ''}" d="${LINK_PATH}"/><path class="chain-link${hot ? ' chain-link--hot' : ''}" d="M42 22H24" transform="translate(20 0)"/></svg>`

  // ---- chain curtain on the way home ----------------------------------
  if (!reduce) {
    const curtain = document.createElement('div')
    curtain.className = 'chain-transition'
    curtain.setAttribute('aria-hidden', 'true')
    curtain.innerHTML = `<span class="chain-transition-mark">${linkSvg(false)}<span>OBSIDIAN</span></span>`
    document.body.append(curtain)

    const isHome = () => /(^|\/)index\.html$/.test(location.pathname) || location.pathname.endsWith('/')

    // Never leave the curtain over a restored page (back/forward cache).
    const resetCurtain = () => {
      curtain.classList.remove('is-active', 'is-out')
      curtain.style.clipPath = 'inset(0 0 100% 0)'
      curtain.style.pointerEvents = 'none'
    }
    addEventListener('pageshow', (event) => { if (event.persisted) resetCurtain() })

    if (isHome()) {
      curtain.classList.add('is-out')
      window.setTimeout(() => curtain.remove(), 600)
    }

    document.addEventListener('click', (event) => {
      const anchor = event.target.closest('a[href]')
      if (!anchor || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
      const url = new URL(anchor.href, location.href)
      if (url.origin !== location.origin) return
      const homeTarget = /(^|\/)index\.html$/.test(url.pathname) || url.pathname.endsWith('/')
      if (!homeTarget || isHome()) return
      if (url.hash && url.pathname === location.pathname) return
      event.preventDefault()
      curtain.classList.remove('is-out')
      curtain.classList.add('is-active')
      curtain.querySelectorAll('.chain-link').forEach((path) => {
        path.style.animation = 'none'
        path.offsetHeight
        path.style.animation = 'chain-draw 0.7s ease forwards'
      })
      window.setTimeout(() => { location.href = url.href }, 620)
      window.setTimeout(resetCurtain, 4000)
    })
  }

  // ---- scroll line -----------------------------------------------------
  const bar = document.createElement('div')
  bar.className = 'scroll-progress'
  bar.setAttribute('aria-hidden', 'true')
  document.body.append(bar)

  const update = () => {
    const max = document.documentElement.scrollHeight - innerHeight
    const ratio = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0
    bar.style.transform = `scaleX(${ratio.toFixed(4)})`
  }
  addEventListener('scroll', update, { passive: true })
  addEventListener('resize', update)
  update()
})()
