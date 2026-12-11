/* OBSIDIAN — Systemkette
   A chrome chain of 40 links with a slow light pulse and dust, drawn in WebGL 1
   without a library. The chain follows the page and reacts to the pointer. */

(() => {
  'use strict'

  const section = document.querySelector('.chain-hero')
  if (!section) return
  const canvas = section.querySelector('.chain-canvas')
  if (!canvas) return

  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
    powerPreference: 'high-performance'
  })
  if (!gl) return

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let calm = reduced.matches

  // ---------------------------------------------------------------- geometry
  const LINK_RADIUS = 0.3
  const LINK_TUBE = 0.075
  const LINK_STRETCH = 1.5
  const LINK_COUNT = 30
  const RING_STEPS = 28
  const TUBE_STEPS = 9

  const vertices = []
  const indices = []

  for (let ring = 0; ring <= RING_STEPS; ring += 1) {
    const u = (ring / RING_STEPS) * Math.PI * 2
    const cosU = Math.cos(u)
    const sinU = Math.sin(u)
    for (let tube = 0; tube <= TUBE_STEPS; tube += 1) {
      const v = (tube / TUBE_STEPS) * Math.PI * 2
      const cosV = Math.cos(v)
      const sinV = Math.sin(v)
      const px = (LINK_RADIUS + LINK_TUBE * cosV) * cosU
      const py = (LINK_RADIUS + LINK_TUBE * cosV) * sinU * LINK_STRETCH
      const pz = LINK_TUBE * sinV
      const cx = LINK_RADIUS * cosU
      const cy = LINK_RADIUS * sinU * LINK_STRETCH
      let nx = px - cx
      let ny = py - cy
      let nz = pz
      const length = Math.hypot(nx, ny, nz) || 1
      nx /= length
      ny /= length
      nz /= length
      vertices.push(px, py, pz, nx, ny, nz)
    }
  }

  for (let ring = 0; ring < RING_STEPS; ring += 1) {
    for (let tube = 0; tube < TUBE_STEPS; tube += 1) {
      const a = ring * (TUBE_STEPS + 1) + tube
      const b = a + TUBE_STEPS + 1
      indices.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }

  // ------------------------------------------------------------------ shaders
  const vertexSource = `
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    uniform mat4 uMvp;
    uniform mat4 uModel;
    varying vec3 vNormal;
    varying vec3 vWorld;
    void main() {
      vec4 world = uModel * vec4(aPosition, 1.0);
      vWorld = world.xyz;
      vNormal = mat3(uModel) * aNormal;
      gl_Position = uMvp * world;
    }
  `

  const fragmentSource = `
    precision mediump float;
    varying vec3 vNormal;
    varying vec3 vWorld;
    uniform vec3 uEye;
    uniform vec3 uAccent;
    uniform float uTime;
    uniform float uLinkPulse;

    void main() {
      vec3 n = normalize(vNormal);
      if (!gl_FrontFacing) n = -n;
      vec3 view = normalize(uEye - vWorld);
      vec3 reflected = reflect(-view, n);

      float sky = smoothstep(-0.65, 0.85, reflected.y);
      vec3 skyColor = mix(vec3(0.64, 0.72, 0.84), uAccent * 1.2, 0.55);
      vec3 chrome = mix(vec3(0.015, 0.022, 0.03), skyColor, sky);
      float horizon = exp(-abs(reflected.y) * 5.5);
      float key = pow(max(dot(reflected, normalize(vec3(-0.35, 0.9, 0.35))), 0.0), 14.0);
      float rim = pow(1.0 - max(dot(n, view), 0.0), 3.0);
      float scan = pow(max(0.0, sin(uTime * 0.62 + vWorld.x * 0.85 + vWorld.y * 0.5)), 18.0);

      vec3 color = chrome;
      color += uAccent * horizon * 0.34;
      color += uAccent * key * 1.8;
      color += uAccent * rim * 0.45;
      color += uAccent * scan * 0.34;
      color += uAccent * uLinkPulse * (0.3 + rim * 0.9);
      gl_FragColor = vec4(color, 1.0);
    }
  `

  function compile(type, source) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('chain shader', gl.getShaderInfoLog(shader))
      gl.deleteShader(shader)
      return null
    }
    return shader
  }

  function makeProgram(vertex, fragment) {
    const vs = compile(gl.VERTEX_SHADER, vertex)
    const fs = compile(gl.FRAGMENT_SHADER, fragment)
    if (!vs || !fs) return null
    const program = gl.createProgram()
    gl.attachShader(program, vs)
    gl.attachShader(program, fs)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('chain program', gl.getProgramInfoLog(program))
      return null
    }
    return program
  }

  const program = makeProgram(vertexSource, fragmentSource)
  if (!program) return

  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW)
  const indexBuffer = gl.createBuffer()
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW)

  const stride = 6 * 4
  const aPosition = gl.getAttribLocation(program, 'aPosition')
  const aNormal = gl.getAttribLocation(program, 'aNormal')
  const uMvp = gl.getUniformLocation(program, 'uMvp')
  const uModel = gl.getUniformLocation(program, 'uModel')
  const uEye = gl.getUniformLocation(program, 'uEye')
  const uAccent = gl.getUniformLocation(program, 'uAccent')
  const uTime = gl.getUniformLocation(program, 'uTime')
  const uLinkPulse = gl.getUniformLocation(program, 'uLinkPulse')

  function bindChain() {
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer)
    gl.enableVertexAttribArray(aPosition)
    gl.vertexAttribPointer(aPosition, 3, gl.FLOAT, false, stride, 0)
    gl.enableVertexAttribArray(aNormal)
    gl.vertexAttribPointer(aNormal, 3, gl.FLOAT, false, stride, 3 * 4)
  }

  // --------------------------------------------------------------- dust points
  const SPARK_COUNT = 150
  const sparkVertex = `
    attribute vec3 aPosition;
    attribute float aSize;
    attribute float aPhase;
    uniform mat4 uMvp;
    uniform float uPixelRatio;
    uniform float uTime;
    varying float vAlpha;
    void main() {
      vec4 clip = uMvp * vec4(aPosition, 1.0);
      gl_Position = clip;
      gl_PointSize = clamp(aSize * uPixelRatio * (7.5 / max(clip.w, 0.5)), 1.0, 14.0);
      vAlpha = 0.16 + 0.42 * (0.5 + 0.5 * sin(uTime * 1.5 + aPhase));
    }
  `

  const sparkFragment = `
    precision mediump float;
    varying float vAlpha;
    uniform vec3 uColor;
    void main() {
      vec2 point = gl_PointCoord - vec2(0.5);
      float distanceToCenter = length(point);
      if (distanceToCenter > 0.5) discard;
      float alpha = smoothstep(0.5, 0.0, distanceToCenter);
      gl_FragColor = vec4(uColor, alpha * vAlpha);
    }
  `

  const sparkProgram = makeProgram(sparkVertex, sparkFragment)
  const sparkBuffer = gl.createBuffer()
  const sparkData = new Float32Array(SPARK_COUNT * 5)
  const sparkPhase = new Float32Array(SPARK_COUNT)
  const sparkSize = new Float32Array(SPARK_COUNT)
  const sparkOffsets = new Float32Array(SPARK_COUNT * 3)
  let seed = 9127

  function random() {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }

  for (let i = 0; i < SPARK_COUNT; i += 1) {
    sparkPhase[i] = random() * Math.PI * 2
    sparkSize[i] = 0.7 + random() * 2.1
    const radius = 0.12 + random() * 0.55
    const theta = random() * Math.PI * 2
    const phi = Math.acos(2 * random() - 1)
    sparkOffsets[i * 3] = Math.sin(phi) * Math.cos(theta) * radius
    sparkOffsets[i * 3 + 1] = Math.sin(phi) * Math.sin(theta) * radius
    sparkOffsets[i * 3 + 2] = Math.cos(phi) * radius * 0.6
  }

  const sparkLocationPosition = sparkProgram ? gl.getAttribLocation(sparkProgram, 'aPosition') : -1
  const sparkLocationSize = sparkProgram ? gl.getAttribLocation(sparkProgram, 'aSize') : -1
  const sparkLocationPhase = sparkProgram ? gl.getAttribLocation(sparkProgram, 'aPhase') : -1
  const sparkLocationMvp = sparkProgram ? gl.getUniformLocation(sparkProgram, 'uMvp') : null
  const sparkLocationRatio = sparkProgram ? gl.getUniformLocation(sparkProgram, 'uPixelRatio') : null
  const sparkLocationTime = sparkProgram ? gl.getUniformLocation(sparkProgram, 'uTime') : null
  const sparkLocationColor = sparkProgram ? gl.getUniformLocation(sparkProgram, 'uColor') : null
  const sparkColor = new Float32Array(3)

  // -------------------------------------------------------------------- camera
  const EYE = [0, 0, 7.4]
  const FOV = 40 * Math.PI / 180

  function perspective(out, aspect) {
    const f = 1 / Math.tan(FOV / 2)
    out.fill(0)
    out[0] = f / aspect
    out[5] = f
    out[10] = (12 + 0.1) / (0.1 - 12)
    out[11] = -1
    out[14] = (2 * 12 * 0.1) / (0.1 - 12)
    return out
  }

  const projection = new Float32Array(16)
  const view = new Float32Array(16)
  const mvp = new Float32Array(16)
  const model = new Float32Array(16)
  const eyeUniform = new Float32Array(EYE)
  const accentUniform = new Float32Array(3)

  let pointerX = 0
  let pointerY = 0
  let targetX = 0
  let targetY = 0
  let pixelRatio = 1

  function lookAt(out) {
    out.fill(0)
    out[0] = 1
    out[5] = 1
    out[10] = 1
    out[12] = -(EYE[0] + pointerX)
    out[13] = -(EYE[1] + pointerY)
    out[14] = -EYE[2]
    out[15] = 1
    eyeUniform[0] = EYE[0] + pointerX
    eyeUniform[1] = EYE[1] + pointerY
    eyeUniform[2] = EYE[2]
    return out
  }

  function multiply(out, a, b) {
    for (let column = 0; column < 4; column += 1) {
      for (let row = 0; row < 4; row += 1) {
        out[column * 4 + row] =
          a[row] * b[column * 4] +
          a[4 + row] * b[column * 4 + 1] +
          a[8 + row] * b[column * 4 + 2] +
          a[12 + row] * b[column * 4 + 3]
      }
    }
    return out
  }

  // --------------------------------------------------------------------- curve
  const widePath = [
    [-6.0, 3.2, -0.8],
    [-4.7, 1.7, 0.3],
    [-2.4, 2.0, 0.9],
    [-0.8, 0.5, 0.2],
    [1.1, -0.5, -0.5],
    [3.2, -1.0, 0.4],
    [5.0, -2.3, -0.4],
    [6.2, -3.8, 0.2]
  ]

  const tallPath = [
    [1.2, 4.4, -0.6],
    [-0.5, 2.4, 0.5],
    [0.5, 0.6, 0.2],
    [2.2, -0.9, -0.4],
    [1.6, -2.4, 0.5],
    [-0.1, -3.7, -0.3],
    [0.4, -4.8, 0.1]
  ]

  let path = widePath

  function sample(t, out) {
    const max = path.length - 1
    const x = Math.min(Math.max(t, 0), 1) * max
    const i = Math.min(Math.floor(x), max - 1)
    const f = x - i
    const p0 = path[Math.max(i - 1, 0)]
    const p1 = path[i]
    const p2 = path[i + 1]
    const p3 = path[Math.min(i + 2, max)]
    const f2 = f * f
    const f3 = f2 * f
    out[0] = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * f + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * f2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * f3)
    out[1] = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * f + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * f2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * f3)
    out[2] = 0.5 * ((2 * p1[2]) + (-p0[2] + p2[2]) * f + (2 * p0[2] - 5 * p1[2] + 4 * p2[2] - p3[2]) * f2 + (-p0[2] + 3 * p1[2] - 3 * p2[2] + p3[2]) * f3)
    return out
  }

  function point(t, out) {
    return sample(t, out)
  }

  function tangent(t, out) {
    const a = [0, 0, 0]
    const b = [0, 0, 0]
    sample(Math.max(0, t - 0.002), a)
    sample(Math.min(1, t + 0.002), b)
    out[0] = b[0] - a[0]
    out[1] = b[1] - a[1]
    out[2] = b[2] - a[2]
    const length = Math.hypot(out[0], out[1], out[2]) || 1
    out[0] /= length
    out[1] /= length
    out[2] /= length
    return out
  }

  const pointA = [0, 0, 0]
  const tangentA = [0, 0, 0]
  const axisX = [0, 0, 0]
  const axisZ = [0, 0, 0]

  // -------------------------------------------------------------------- state
  let offset = 0.18
  let drift = 0
  let lastTime = 0
  let animationFrame = 0
  let onScreen = true
  let accent = [0.46, 0.85, 1.0]

  function setAccent(progress) {
    const mix = calm ? 0 : Math.min(1, Math.max(0, (progress - 0.25) / 0.6))
    accent[0] = 0.46 + (0.784 - 0.46) * mix * 0.8
    accent[1] = 0.85 + (0.663 - 0.85) * mix * 0.8
    accent[2] = 1.0 + (0.416 - 1.0) * mix * 0.8
  }

  function buildModel() {
    model[0] = axisX[0]
    model[1] = axisX[1]
    model[2] = axisX[2]
    model[3] = 0
    model[4] = tangentA[0]
    model[5] = tangentA[1]
    model[6] = tangentA[2]
    model[7] = 0
    model[8] = axisZ[0]
    model[9] = axisZ[1]
    model[10] = axisZ[2]
    model[11] = 0
    model[12] = pointA[0]
    model[13] = pointA[1]
    model[14] = pointA[2]
    model[15] = 1
  }

  function drawLinks(time) {
    gl.uniform1f(uTime, time)
    const pulsePosition = (time * 0.048 + 0.15) % 1

    for (let i = 0; i < LINK_COUNT; i += 1) {
      const t = ((i / LINK_COUNT + offset) % 1 + 1) % 1
      const distanceToPulse = Math.min(Math.abs(t - pulsePosition), 1 - Math.abs(t - pulsePosition))
      gl.uniform1f(uLinkPulse, Math.exp(-distanceToPulse * distanceToPulse * 260) * 1.4)
      point(t, pointA)
      tangent(t, tangentA)

      const upY = Math.abs(tangentA[1]) > 0.92 ? 0 : 1
      const upZ = upY === 1 ? 0 : 1
      const nx = tangentA[1] * upZ - tangentA[2] * upY
      const ny = -tangentA[0] * upZ
      const nzAxis = tangentA[0] * upY
      const nxLength = Math.hypot(nx, ny, nzAxis) || 1
      axisX[0] = nx / nxLength
      axisX[1] = ny / nxLength
      axisX[2] = nzAxis / nxLength

      axisZ[0] = axisX[1] * tangentA[2] - axisX[2] * tangentA[1]
      axisZ[1] = axisX[2] * tangentA[0] - axisX[0] * tangentA[2]
      axisZ[2] = axisX[0] * tangentA[1] - axisX[1] * tangentA[0]

      if (i % 2 === 1) {
        const oldX = axisX[0]
        const oldY = axisX[1]
        const oldZ = axisX[2]
        axisX[0] = -axisZ[0]
        axisX[1] = -axisZ[1]
        axisX[2] = -axisZ[2]
        axisZ[0] = oldX
        axisZ[1] = oldY
        axisZ[2] = oldZ
      }

      buildModel()
      gl.uniformMatrix4fv(uModel, false, model)
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0)
    }

  }

  function drawSparks(time) {
    if (!sparkProgram || sparkLocationPosition < 0 || !sparkLocationMvp) return

    for (let i = 0; i < SPARK_COUNT; i += 1) {
      const t = ((i / SPARK_COUNT + offset * 0.82 + sparkPhase[i] * 0.0007) % 1 + 1) % 1
      point(t, pointA)
      sparkData[i * 5] = pointA[0] + sparkOffsets[i * 3]
      sparkData[i * 5 + 1] = pointA[1] + sparkOffsets[i * 3 + 1]
      sparkData[i * 5 + 2] = pointA[2] + sparkOffsets[i * 3 + 2]
      sparkData[i * 5 + 3] = sparkSize[i]
      sparkData[i * 5 + 4] = sparkPhase[i]
    }

    gl.useProgram(sparkProgram)
    gl.bindBuffer(gl.ARRAY_BUFFER, sparkBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, sparkData, gl.DYNAMIC_DRAW)
    gl.enableVertexAttribArray(sparkLocationPosition)
    gl.vertexAttribPointer(sparkLocationPosition, 3, gl.FLOAT, false, 5 * 4, 0)
    if (sparkLocationSize >= 0) {
      gl.enableVertexAttribArray(sparkLocationSize)
      gl.vertexAttribPointer(sparkLocationSize, 1, gl.FLOAT, false, 5 * 4, 3 * 4)
    }
    if (sparkLocationPhase >= 0) {
      gl.enableVertexAttribArray(sparkLocationPhase)
      gl.vertexAttribPointer(sparkLocationPhase, 1, gl.FLOAT, false, 5 * 4, 4 * 4)
    }

    sparkColor[0] = Math.min(1, accent[0] * 1.15 + 0.1)
    sparkColor[1] = Math.min(1, accent[1] * 1.15 + 0.1)
    sparkColor[2] = Math.min(1, accent[2] * 1.15 + 0.1)
    gl.uniformMatrix4fv(sparkLocationMvp, false, mvp)
    gl.uniform1f(sparkLocationRatio, pixelRatio)
    gl.uniform1f(sparkLocationTime, time)
    gl.uniform3fv(sparkLocationColor, sparkColor)

    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE)
    gl.depthMask(false)
    gl.enable(gl.DEPTH_TEST)
    gl.drawArrays(gl.POINTS, 0, SPARK_COUNT)
    gl.depthMask(true)
    gl.disable(gl.BLEND)
    if (sparkLocationSize >= 0) gl.disableVertexAttribArray(sparkLocationSize)
    if (sparkLocationPhase >= 0) gl.disableVertexAttribArray(sparkLocationPhase)
  }

  function draw(time) {
    const width = canvas.width
    const height = canvas.height
    if (!width || !height) return

    gl.viewport(0, 0, width, height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.DEPTH_TEST)
    gl.disable(gl.CULL_FACE)
    gl.disable(gl.BLEND)

    perspective(projection, width / height)
    lookAt(view)
    multiply(mvp, projection, view)

    bindChain()
    gl.uniformMatrix4fv(uMvp, false, mvp)
    accentUniform[0] = accent[0]
    accentUniform[1] = accent[1]
    accentUniform[2] = accent[2]
    gl.uniform3fv(uEye, eyeUniform)
    gl.uniform3fv(uAccent, accentUniform)

    drawLinks(time)
    drawSparks(time)
  }

  function resize() {
    const rect = canvas.getBoundingClientRect()
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    pixelRatio = dpr
    const width = Math.max(1, Math.round(rect.width * dpr))
    const height = Math.max(1, Math.round(rect.height * dpr))
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    path = window.matchMedia('(max-width: 620px)').matches ? tallPath : widePath
    update(performance.now())
  }

  function update(now) {
    const rect = section.getBoundingClientRect()
    const progress = Math.min(1, Math.max(0, (window.innerHeight - rect.top) / (window.innerHeight + rect.height)))

    if (!calm) {
      if (!lastTime) lastTime = now
      const delta = Math.min(0.05, (now - lastTime) / 1000)
      lastTime = now
      drift += delta * 0.014
      pointerX += (targetX - pointerX) * 0.055
      pointerY += (targetY - pointerY) * 0.055
    } else {
      pointerX = 0
      pointerY = 0
    }

    offset = calm ? 0.18 : 0.08 + progress * 0.42 + drift
    setAccent(progress)
    section.dataset.offset = offset.toFixed(3)
    section.dataset.accent =
      Math.round(accent[0] * 255) + ',' + Math.round(accent[1] * 255) + ',' + Math.round(accent[2] * 255)
    draw(now / 1000)
  }

  function tick(now) {
    animationFrame = 0
    if (!onScreen || calm) return
    update(now)
    if (onScreen && !calm) animationFrame = window.requestAnimationFrame(tick)
  }

  function start() {
    if (calm || !onScreen || animationFrame) return
    lastTime = 0
    animationFrame = window.requestAnimationFrame(tick)
  }

  function stop() {
    if (animationFrame) window.cancelAnimationFrame(animationFrame)
    animationFrame = 0
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      onScreen = entries[0].isIntersecting
      if (onScreen) {
        update(performance.now())
        start()
      } else {
        stop()
      }
    }, { threshold: 0.01 })
    observer.observe(section)
  }

  section.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch' || calm) return
    const rect = section.getBoundingClientRect()
    targetX = ((event.clientX - rect.left) / rect.width - 0.5) * 0.62
    targetY = ((event.clientY - rect.top) / rect.height - 0.5) * 0.4
    start()
  }, { passive: true })

  section.addEventListener('pointerleave', () => {
    targetX = 0
    targetY = 0
    start()
  }, { passive: true })

  window.addEventListener('resize', resize)
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    section.dataset.chain = 'lost'
    stop()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop()
    else start()
  }, { passive: true })
  reduced.addEventListener('change', () => {
    calm = reduced.matches
    if (calm) {
      stop()
      update(performance.now())
    } else {
      start()
    }
  })

  resize()
  update(performance.now())
  start()
  section.dataset.chain = 'ready'
  section.dataset.links = String(LINK_COUNT)
})()
