/* OBSIDIAN — motion
   Small, self-written effects: section reveals, staggered cards and
   magnetic buttons. Stops completely when the user asks for less motion. */
(() => {
  const root = document.documentElement
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  root.classList.add('motion')

  const selector = [
    '.section-head',
    '.page-head',
    '.page-hero-copy',
    '.cta-inner',
    '.tech-teaser-copy',
    '.tech-teaser-figure',
    '.collection-tile',
    '.vehicle-card',
    '.brand-card',
    '.contact-grid',
    '.about-grid',
    '.lineage-row'
  ].join(',')

  const all = [...document.querySelectorAll(selector)]
  const unique = all.filter((el) => !all.some((other) => other !== el && other.contains(el)))
  const vh = window.innerHeight
  const queued = unique.filter((el) => el.getBoundingClientRect().top > vh * 0.9)

  queued.forEach((el) => {
    const siblings = [...el.parentElement.children].filter((child) => queued.includes(child))
    if (siblings.length > 1) {
      el.style.setProperty('--d', `${Math.min(siblings.indexOf(el), 5) * 70}ms`)
    }
    el.classList.add('rv')
  })

  if (!('IntersectionObserver' in window)) {
    queued.forEach((el) => el.classList.add('rv-in'))
    return
  }

  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return
      entry.target.classList.add('rv-in')
      io.unobserve(entry.target)
    })
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0 })

  queued.forEach((el) => io.observe(el))

  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return

  document.querySelectorAll('.btn').forEach((btn) => {
    btn.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse') return
      const rect = btn.getBoundingClientRect()
      const x = (event.clientX - rect.left - rect.width / 2) / (rect.width / 2)
      const y = (event.clientY - rect.top - rect.height / 2) / (rect.height / 2)
      btn.style.setProperty('--mx', `${(Math.max(-1, Math.min(1, x)) * 5).toFixed(1)}px`)
      btn.style.setProperty('--my', `${(Math.max(-1, Math.min(1, y)) * 4).toFixed(1)}px`)
    })
    btn.addEventListener('pointerleave', () => {
      btn.style.setProperty('--mx', '0px')
      btn.style.setProperty('--my', '0px')
    })
  })
})()
