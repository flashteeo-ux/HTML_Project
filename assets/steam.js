/* OBSIDIAN — studio vapor
   Soft, low-cost steam over the start-page car. Canvas 2D, no library. */

(() => {
  'use strict'

  const canvas = document.querySelector('.hero-steam')
  if (!canvas) return
  const hero = canvas.closest('.hero')
  const context = canvas.getContext('2d')
  if (!hero || !context) return

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let calm = reduced.matches
  let active = true
  let inView = true
  let frame = 0
  let last = 0
  let width = 0
  let height = 0
  let dpr = 1
  let particles = []
  let sprites = []

  const random = (min, max) => min + Math.random() * (max - min)

  function makeSprite() {
    const size = 192
    const sprite = document.createElement('canvas')
    sprite.width = size
    sprite.height = size
    const paint = sprite.getContext('2d')
    if (!paint) return sprite

    for (let i = 0; i < 9; i += 1) {
      const x = size * random(0.26, 0.74)
      const y = size * random(0.3, 0.7)
      const radius = size * random(0.12, 0.3)
      const gradient = paint.createRadialGradient(x, y, 0, x, y, radius)
      gradient.addColorStop(0, 'rgba(246, 248, 250, 0.2)')
      gradient.addColorStop(0.36, 'rgba(230, 236, 241, 0.1)')
      gradient.addColorStop(0.72, 'rgba(205, 215, 224, 0.035)')
      gradient.addColorStop(1, 'rgba(190, 202, 212, 0)')
      paint.fillStyle = gradient
      paint.beginPath()
      paint.arc(x, y, radius, 0, Math.PI * 2)
      paint.fill()
    }

    return sprite
  }

  function reset(particle, initial) {
    particle.duration = random(6.5, 12)
    particle.age = initial ? Math.random() * particle.duration * 0.7 : 0
    particle.x = random(0.38, 1.04)
    particle.y = random(0.64, 0.88)
    particle.vx = random(-0.014, 0.014)
    particle.vy = random(-0.04, -0.012)
    particle.size = random(0.085, 0.22)
    particle.grow = random(0.8, 1.8)
    particle.phase = random(0, Math.PI * 2)
    particle.sprite = Math.floor(random(0, sprites.length))
  }

  function build() {
    const count = width < 760 ? 16 : 26
    particles = []
    for (let i = 0; i < count; i += 1) {
      const particle = {}
      reset(particle, true)
      particles.push(particle)
    }
  }

  function resize() {
    const rect = canvas.getBoundingClientRect()
    width = Math.max(1, Math.round(rect.width))
    height = Math.max(1, Math.round(rect.height))
    dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    context.setTransform(dpr, 0, 0, dpr, 0, 0)
    context.imageSmoothingEnabled = true
    if (!sprites.length) sprites = [makeSprite(), makeSprite(), makeSprite()]
    build()
    if (!calm) start()
  }

  function draw(now) {
    frame = 0
    if (calm || !active || !inView) return
    const delta = last ? Math.min(0.05, (now - last) / 1000) : 0.016
    last = now

    context.clearRect(0, 0, width, height)
    context.globalCompositeOperation = 'lighter'

    for (let i = 0; i < particles.length; i += 1) {
      const particle = particles[i]
      particle.age += delta
      particle.x += particle.vx * delta + Math.sin(now * 0.00055 + particle.phase) * 0.00045
      particle.y += particle.vy * delta

      if (particle.age > particle.duration || particle.y < -0.12 || particle.x < 0.28) {
        reset(particle, false)
      }

      const life = Math.min(1, Math.max(0, particle.age / particle.duration))
      const alpha = Math.pow(Math.sin(Math.PI * life), 1.15) * 0.34
      const size = height * particle.size * (1 + life * particle.grow)
      const sprite = sprites[particle.sprite] || sprites[0]
      if (!sprite || alpha <= 0.001) continue

      context.globalAlpha = alpha
      context.drawImage(
        sprite,
        particle.x * width - size * 0.5,
        particle.y * height - size * 0.5,
        size,
        size
      )
    }

    context.globalAlpha = 1
    context.globalCompositeOperation = 'source-over'
    frame = window.requestAnimationFrame(draw)
  }

  function start() {
    if (calm || !active || !inView || frame) return
    last = 0
    frame = window.requestAnimationFrame(draw)
  }

  function stop() {
    if (frame) window.cancelAnimationFrame(frame)
    frame = 0
    last = 0
  }

  function clear() {
    context.clearRect(0, 0, width, height)
  }

  function syncMotion() {
    calm = reduced.matches
    if (calm) {
      stop()
      clear()
      return
    }
    start()
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      inView = entries[0].isIntersecting
      if (inView) start()
      else stop()
    }, { rootMargin: '120px' })
    observer.observe(hero)
  }

  document.addEventListener('visibilitychange', () => {
    active = !document.hidden
    if (active) start()
    else stop()
  }, { passive: true })

  window.addEventListener('resize', resize, { passive: true })
  if (typeof reduced.addEventListener === 'function') reduced.addEventListener('change', syncMotion)
  else if (typeof reduced.addListener === 'function') reduced.addListener(syncMotion)

  resize()
  if (!calm) start()
})()
