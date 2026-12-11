/* OBSIDIAN — Blüten-Wolke über dem Startbild.
   Canvas 2D, keine Bibliothek. Punkte schweben, weichen der Maus aus und
   fliegen beim Überfahren des Hauptknopfs auseinander. */
(function () {
  'use strict'

  var canvas = document.querySelector('.hero-petals')
  if (!canvas) return

  var hero = canvas.closest('.hero') || canvas.parentElement
  var ctx = canvas.getContext('2d')
  if (!ctx) return

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)')

  var COLORS = [
    { core: '#d8fbff', glow: '#00e5ff' },
    { core: '#ffd3e8', glow: '#ff2d95' },
    { core: '#f0ffc2', glow: '#c6ff00' },
    { core: '#e6dbff', glow: '#9c7be0' },
    { core: '#fff0d8', glow: '#ffc48c' }
  ]

  var sprites = COLORS.map(function (color) {
    var size = 64
    var sprite = document.createElement('canvas')
    sprite.width = size
    sprite.height = size
    var paint = sprite.getContext('2d')
    var gradient = paint.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    gradient.addColorStop(0, color.core)
    gradient.addColorStop(0.32, color.glow)
    gradient.addColorStop(1, 'rgba(0,0,0,0)')
    paint.fillStyle = gradient
    paint.beginPath()
    paint.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2)
    paint.fill()
    return sprite
  })

  var width = 0
  var height = 0
  var dpr = 1
  var points = []
  var visible = true
  var raf = 0
  var previous = 0
  var time = 0

  var pointer = { x: -9999, y: -9999, active: false }
  var burst = 0
  var burstTarget = 0

  /* Der offene Kern: dort liegen Titel, Text und Auto. */
  function inOpenCentre(x, y) {
    var dx = (x - 0.52) / 0.42
    var dy = (y - 0.58) / 0.46
    return dx * dx + dy * dy < 1
  }

  function makePoint(index) {
    var x = 0
    var y = 0
    var tries = 0
    do {
      x = Math.random()
      y = Math.random()
      tries += 1
      var edge = x < 0.22 || x > 0.78
      var top = y < 0.34
      if (edge || top) break
    } while (tries < 40)

    var depth = 0.35 + Math.random() * 0.65
    return {
      hx: x,
      hy: y,
      depth: depth,
      size: 5 + Math.random() * 22 * depth,
      drift: 0.004 + Math.random() * 0.012,
      sway: 0.01 + Math.random() * 0.03,
      swaySpeed: 0.2 + Math.random() * 0.7,
      phase: Math.random() * Math.PI * 2,
      tilt: Math.random() * Math.PI,
      sprite: index % sprites.length,
      spreadX: (Math.random() - 0.5) * 2,
      spreadY: (Math.random() - 0.5) * 2
    }
  }

  function build() {
    var count = Math.round(Math.min(300, Math.max(80, (width * height) / 5600)))
    points = []
    for (var i = 0; i < count; i += 1) points.push(makePoint(i))
  }

  function resize() {
    var rect = hero.getBoundingClientRect()
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    width = Math.max(1, Math.round(rect.width))
    height = Math.max(1, Math.round(rect.height))
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    build()
    draw(0)
  }

  function draw(delta) {
    ctx.clearRect(0, 0, width, height)
    if (!width || !height) return

    var ease = Math.min(1, delta * 2.6)
    burst += (burstTarget - burst) * ease

    for (var i = 0; i < points.length; i += 1) {
      var p = points[i]

      var fall = (p.hy + time * p.drift) % 1.18
      var baseX = p.hx + Math.sin(time * p.swaySpeed + p.phase) * p.sway
      var x = baseX * width
      var y = (fall - 0.09) * height

      var glow = 0.55

      /* Maus: wegstossen und heller werden. */
      if (pointer.active) {
        var dx = x - pointer.x
        var dy = y - pointer.y
        var dist = Math.sqrt(dx * dx + dy * dy)
        var reach = 170
        if (dist < reach) {
          var power = (1 - dist / reach)
          var push = power * power * 46 * p.depth
          var normal = dist || 1
          x += (dx / normal) * push
          y += (dy / normal) * push
          glow += power * 1.5
        }
      }

      /* Knopf-Hover: auseinanderfliegen. */
      if (burst > 0.001) {
        var sx = (baseX - 0.5) * 2
        var sy = (fall - 0.5) * 2
        x += (sx + p.spreadX * 0.55) * burst * 210 * p.depth
        y += (sy + p.spreadY * 0.55) * burst * 150 * p.depth
        glow += burst * 0.8
      }

      var twinkle = 0.72 + Math.sin(time * 1.4 + p.phase) * 0.28
      var alpha = Math.min(1, glow * twinkle) * (0.35 + p.depth * 0.5)
      var size = p.size * (1 + burst * 0.5)

      ctx.globalAlpha = alpha
      ctx.drawImage(sprites[p.sprite], x - size / 2, y - size / 2, size, size)
    }

    ctx.globalAlpha = 1
  }

  function loop(now) {
    raf = 0
    var delta = previous ? Math.min((now - previous) / 1000, 0.05) : 0.016
    previous = now
    if (!reduced.matches) time += delta
    draw(delta)
    if (visible && !document.hidden) raf = window.requestAnimationFrame(loop)
  }

  function start() {
    if (reduced.matches) {
      draw(0)
      return
    }
    if (!raf && visible && !document.hidden) {
      previous = 0
      raf = window.requestAnimationFrame(loop)
    }
  }

  function stop() {
    if (raf) window.cancelAnimationFrame(raf)
    raf = 0
  }

  /* --------------------------------------------------------------- Eingabe */

  hero.addEventListener('pointermove', function (event) {
    var rect = hero.getBoundingClientRect()
    pointer.x = event.clientX - rect.left
    pointer.y = event.clientY - rect.top
    pointer.active = true
    if (!raf) draw(0)
  })

  hero.addEventListener('pointerleave', function () {
    pointer.active = false
    pointer.x = -9999
    pointer.y = -9999
    if (!raf) draw(0)
  })

  var triggers = document.querySelectorAll('.hero-actions .btn')
  Array.prototype.forEach.call(triggers, function (trigger) {
    trigger.addEventListener('pointerenter', function () {
      burstTarget = 1
    })
    trigger.addEventListener('focus', function () {
      burstTarget = 1
    })
    trigger.addEventListener('pointerleave', function () {
      burstTarget = 0
    })
    trigger.addEventListener('blur', function () {
      burstTarget = 0
    })
  })

  /* ----------------------------------------------------------------- Start */

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting
      if (visible) start()
      else stop()
    }, { threshold: 0.05 }).observe(hero)
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stop()
    else start()
  })

  reduced.addEventListener('change', function () {
    if (reduced.matches) stop()
    else start()
    draw(0)
  })

  if ('ResizeObserver' in window) {
    new ResizeObserver(resize).observe(hero)
  } else {
    window.addEventListener('resize', resize)
  }

  resize()
  window.requestAnimationFrame(function () {
    canvas.classList.add('is-on')
    start()
  })
})()
