/* OBSIDIAN — 3D-Formstudie
   Ein Sportwagen als GLB-Modell, gerendert mit WebGL 1 ohne Bibliothek.
   Das prozedurale Modell bleibt als Fallback; die Beleuchtung ist im Shader. */

(() => {
  'use strict'

  const stages = document.querySelectorAll('.model-stage')
  if (!stages.length) return

  function initStage(stage) {
  if (!stage.dataset.model) return

  const canvas = stage.querySelector('.model-canvas')
  const label = stage.querySelector('[data-tris]')
  const isHero = stage.hasAttribute('data-hero')
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let calm = reduced.matches

  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: true,
    premultipliedAlpha: false,
    powerPreference: 'high-performance'
  })
  if (!gl) return

  const uintIndices = gl.getExtension('OES_element_index_uint')

  // ---------------------------------------------------------------- Farben
  function hex(value) {
    return [
      parseInt(value.slice(1, 3), 16) / 255,
      parseInt(value.slice(3, 5), 16) / 255,
      parseInt(value.slice(5, 7), 16) / 255
    ]
  }

  const C = {
    body: hex('#1B2530'),
    top: hex('#2C3947'),
    low: hex('#080C11'),
    glass: hex('#03070C'),
    tire: hex('#06080B'),
    rim: hex('#C2CFDC'),
    gold: hex('#C8A96A'),
    ice: hex('#8FE6FF'),
    red: hex('#C84236'),
    dark: hex('#10161D')
  }

  // Lackfarben fuer das GLB-Modell. Der erste Eintrag ist der Auslieferungslack.
  const PALETTE = [
    { name: 'Obsidian-Schwarz', hex: '#101418' },
    { name: 'Nachtblau', hex: '#1B3A7A' },
    { name: 'Rosso', hex: '#9E1B14' },
    { name: 'Silber', hex: '#B9C2CC' },
    { name: 'Racing-Grün', hex: '#1F5C3A' },
    { name: 'Violett', hex: '#4A2A7A' },
    { name: 'Gold', hex: '#C8A96A' },
    { name: 'Weiss', hex: '#E8ECEF' }
  ]
  PALETTE.forEach((entry) => { entry.rgb = hex(entry.hex) })

  // --------------------------------------------------------------- Geometrie
  const data = []
  const smoothFlags = []
  let triangles = 0

  function tri(a, b, c, color, smooth = true) {
    const ux = b[0] - a[0]
    const uy = b[1] - a[1]
    const uz = b[2] - a[2]
    const vx = c[0] - a[0]
    const vy = c[1] - a[1]
    const vz = c[2] - a[2]
    let nx = uy * vz - uz * vy
    let ny = uz * vx - ux * vz
    let nz = ux * vy - uy * vx
    const length = Math.hypot(nx, ny, nz) || 1
    nx /= length
    ny /= length
    nz /= length
    for (const p of [a, b, c]) {
      data.push(p[0], p[1], p[2], nx, ny, nz, color[0], color[1], color[2])
      smoothFlags.push(smooth ? 1 : 0)
    }
    triangles += 1
  }

  function quad(a, b, c, d, color, smooth = true) {
    tri(a, b, c, color, smooth)
    tri(a, c, d, color, smooth)
  }

  function box(cx, cy, cz, w, h, d, color) {
    const x0 = cx - w / 2
    const x1 = cx + w / 2
    const y0 = cy - h / 2
    const y1 = cy + h / 2
    const z0 = cz - d / 2
    const z1 = cz + d / 2
    const v = [
      [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1],
      [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]
    ]
    quad(v[4], v[5], v[6], v[7], color, false)
    quad(v[0], v[3], v[2], v[1], color, false)
    quad(v[0], v[1], v[5], v[4], color, false)
    quad(v[3], v[7], v[6], v[2], color, false)
    quad(v[0], v[4], v[7], v[3], color, false)
    quad(v[1], v[2], v[6], v[5], color, false)
  }

  function cylinder(cx, cy, cz, r, halfWidth, segments, sideColor, capColor) {
    const left = []
    const right = []
    for (let i = 0; i < segments; i += 1) {
      const angle = (i / segments) * Math.PI * 2
      const y = cy + Math.cos(angle) * r
      const z = cz + Math.sin(angle) * r
      left.push([cx - halfWidth, y, z])
      right.push([cx + halfWidth, y, z])
    }
    for (let i = 0; i < segments; i += 1) {
      const j = (i + 1) % segments
      quad(left[i], left[j], right[j], right[i], sideColor, true)
      tri([cx - halfWidth, cy, cz], left[j], left[i], capColor, false)
      tri([cx + halfWidth, cy, cz], right[i], right[j], capColor, false)
    }
  }

  function ring(cx, cy, cz, r, halfWidth, segments, color) {
    const left = []
    const right = []
    for (let i = 0; i < segments; i += 1) {
      const angle = (i / segments) * Math.PI * 2
      const y = cy + Math.cos(angle) * r
      const z = cz + Math.sin(angle) * r
      left.push([cx - halfWidth, y, z])
      right.push([cx + halfWidth, y, z])
    }
    for (let i = 0; i < segments; i += 1) {
      const j = (i + 1) % segments
      quad(left[i], left[j], right[j], right[i], color, true)
    }
  }

  function wheel(cx, cy, cz, radius, halfWidth, segments) {
    const side = Math.sign(cx) || 1
    const face = cx + side * (halfWidth + 0.006)

    // Reifen, Bremsscheibe und offene Felge mit zehn Speichen.
    cylinder(cx, cy, cz, radius, halfWidth, segments, C.tire, C.tire)
    cylinder(cx, cy, cz, radius * 0.46, halfWidth + 0.004, 24, C.dark, C.rim)
    ring(cx, cy, cz, radius * 0.66, halfWidth + 0.008, segments, C.rim)
    ring(cx, cy, cz, radius * 0.60, halfWidth + 0.012, segments, C.dark)

    box(cx + side * (halfWidth * 0.58), cy + radius * 0.30, cz - radius * 0.26, 0.055, 0.09, 0.14, C.gold)

    const inner = 0.10
    const outer = radius * 0.62
    const spread = 0.045
    for (let spoke = 0; spoke < 10; spoke += 1) {
      const angle = (spoke / 10) * Math.PI * 2
      const p1 = [face, cy + Math.cos(angle - spread) * inner, cz + Math.sin(angle - spread) * inner]
      const p2 = [face, cy + Math.cos(angle + spread) * inner, cz + Math.sin(angle + spread) * inner]
      const p3 = [face, cy + Math.cos(angle + spread) * outer, cz + Math.sin(angle + spread) * outer]
      const p4 = [face, cy + Math.cos(angle - spread) * outer, cz + Math.sin(angle - spread) * outer]
      quad(p1, p2, p3, p4, C.rim, false)
    }

    cylinder(cx + side * 0.002, cy, cz, radius * 0.085, halfWidth + 0.02, 16, C.gold, C.gold)
  }

  // Karosserie: sieben Querschnitte, dazwischen geschlossene Flächen.
  const sections = [
    { z: 2.38, w: 0.72, yb: 0.24, yl: 0.30, ym: 0.36, yt: 0.42, tw: 0.40 },
    { z: 2.20, w: 0.86, yb: 0.23, yl: 0.30, ym: 0.43, yt: 0.50, tw: 0.48 },
    { z: 1.95, w: 0.94, yb: 0.22, yl: 0.30, ym: 0.50, yt: 0.58, tw: 0.56 },
    { z: 1.62, w: 0.90, yb: 0.21, yl: 0.30, ym: 0.54, yt: 0.63, tw: 0.59 },
    { z: 1.30, w: 0.96, yb: 0.20, yl: 0.30, ym: 0.60, yt: 0.70, tw: 0.62 },
    { z: 1.00, w: 0.99, yb: 0.20, yl: 0.30, ym: 0.62, yt: 0.74, tw: 0.63 },
    { z: 0.70, w: 1.00, yb: 0.20, yl: 0.30, ym: 0.64, yt: 0.78, tw: 0.64 },
    { z: 0.15, w: 1.00, yb: 0.20, yl: 0.30, ym: 0.66, yt: 0.81, tw: 0.64 },
    { z: -0.40, w: 1.00, yb: 0.20, yl: 0.30, ym: 0.68, yt: 0.84, tw: 0.64 },
    { z: -0.90, w: 0.99, yb: 0.21, yl: 0.31, ym: 0.69, yt: 0.85, tw: 0.62 },
    { z: -1.45, w: 0.98, yb: 0.22, yl: 0.32, ym: 0.70, yt: 0.86, tw: 0.60 },
    { z: -1.85, w: 0.98, yb: 0.24, yl: 0.33, ym: 0.66, yt: 0.79, tw: 0.54 },
    { z: -2.20, w: 0.94, yb: 0.26, yl: 0.34, ym: 0.62, yt: 0.72, tw: 0.50 }
  ]

  function bodyRing(section) {
    const { z, w, yb, yl, ym, yt, tw } = section
    return [
      [-w, yb, z],
      [-w, yl, z],
      [-w * 0.9, ym, z],
      [-tw, yt, z],
      [tw, yt, z],
      [w * 0.9, ym, z],
      [w, yb, z],
      [0, yb - 0.02, z]
    ]
  }

  const rings = sections.map(bodyRing)

  for (let r = 0; r < rings.length - 1; r += 1) {
    for (let i = 0; i < 8; i += 1) {
      const j = (i + 1) % 8
      const color = i === 3 ? C.top : (i === 6 || i === 7) ? C.low : C.body
      quad(rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i], color)
    }
  }

  // Front- und Heckabschluss.
  const nose = [0, 0.34, 2.38]
  const tail = [0, 0.50, -2.20]
  for (let i = 0; i < 8; i += 1) {
    const j = (i + 1) % 8
    tri(nose, rings[0][i], rings[0][j], C.low)
    tri(tail, rings[rings.length - 1][j], rings[rings.length - 1][i], C.low)
  }

  // Kabine aus Glas.
  const fbL = [-0.66, 0.76, 0.96]
  const fbR = [0.66, 0.76, 0.96]
  const rbL = [-0.64, 0.82, -1.04]
  const rbR = [0.64, 0.82, -1.04]
  const ftL = [-0.44, 1.20, 0.40]
  const ftR = [0.44, 1.20, 0.40]
  const rtL = [-0.42, 1.22, -0.70]
  const rtR = [0.42, 1.22, -0.70]
  quad(fbL, fbR, ftR, ftL, C.glass)
  quad(ftL, ftR, rtR, rtL, C.glass)
  quad(rbR, rbL, rtL, rtR, C.glass)
  quad(fbL, ftL, rtL, rbL, C.glass)
  quad(fbR, rbR, rtR, ftR, C.glass)

  // Räder: vorn 1.42, hinten -1.45; Spur 1.98.
  wheel(-0.95, 0.37, 1.42, 0.37, 0.14, 18)
  wheel(0.95, 0.37, 1.42, 0.37, 0.14, 18)
  wheel(-0.95, 0.37, -1.45, 0.37, 0.14, 18)
  wheel(0.95, 0.37, -1.45, 0.37, 0.14, 18)

  // Heckflügel mit Streben und Goldkante.
  box(0, 1.06, -2.04, 1.72, 0.05, 0.32, C.body)
  box(0, 1.045, -2.20, 1.72, 0.035, 0.045, C.gold)
  box(-0.86, 1.08, -2.04, 0.035, 0.13, 0.32, C.body)
  box(0.86, 1.08, -2.04, 0.035, 0.13, 0.32, C.body)
  box(-0.55, 0.89, -2.01, 0.05, 0.30, 0.18, C.dark)
  box(0.55, 0.89, -2.01, 0.05, 0.30, 0.18, C.dark)

  // Frontsplitter, Seitenschweller, Diffusor.
  box(0, 0.21, 2.30, 1.58, 0.05, 0.30, C.dark)
  box(0, 0.20, 2.44, 1.58, 0.028, 0.045, C.gold)
  box(-0.99, 0.27, 0.0, 0.10, 0.05, 2.35, C.dark)
  box(0.99, 0.27, 0.0, 0.10, 0.05, 2.35, C.dark)
  box(0, 0.28, -2.24, 1.42, 0.16, 0.10, C.dark)
  for (const x of [-0.45, -0.15, 0.15, 0.45]) {
    box(x, 0.24, -2.29, 0.035, 0.14, 0.05, C.body)
  }

  // Lichtband und Lufteinlass am Bug.
  box(0, 0.325, 2.391, 0.56, 0.028, 0.015, C.ice)
  box(0, 0.265, 2.390, 0.66, 0.050, 0.020, C.low)
  box(0, 0.72, -2.21, 1.36, 0.045, 0.035, C.red)
  for (const x of [-1, 1]) {
    box(x * 0.74, 0.80, 0.66, 0.24, 0.03, 0.10, C.dark)
    box(x * 0.93, 0.84, 0.66, 0.16, 0.07, 0.11, C.body)
  }

  // Goldene Dachlinie als ruhiger Akzent.
  box(0, 1.225, -0.16, 0.055, 0.018, 1.08, C.gold)

  // Spiegel, Leuchten und Heckdetails.
  for (const x of [-1, 1]) {
    box(x * 1.01, 0.86, 0.58, 0.16, 0.055, 0.22, C.body)
    box(x * 1.09, 0.87, 0.58, 0.02, 0.045, 0.18, C.glass)
    box(x * 0.62, 0.42, 2.365, 0.22, 0.035, 0.02, C.ice)
    box(x * 0.55, 0.72, -2.215, 0.28, 0.035, 0.02, C.red)
    box(x * 0.34, 0.30, -2.30, 0.10, 0.06, 0.03, C.rim)
  }

  // Radhäuser, Dach, Sicken und Kühlergrill.
  for (const z of [1.42, -1.45]) {
    for (const x of [-1, 1]) {
      ring(x * 1.005, 0.37, z, 0.44, 0.018, 28, C.dark)
    }
  }
  box(0, 1.238, -0.18, 0.78, 0.018, 1.02, C.glass)
  box(0, 1.252, -0.18, 0.045, 0.012, 1.02, C.gold)
  for (const x of [-1, 1]) {
    box(x * 1.006, 0.55, 0.28, 0.006, 0.42, 0.012, C.low)
    box(x * 1.006, 0.55, -0.88, 0.006, 0.42, 0.012, C.low)
    box(x * 1.007, 0.52, -0.1, 0.005, 0.012, 2.35, C.gold)
  }
  box(0, 0.30, 2.385, 0.62, 0.10, 0.02, C.low)
  for (const x of [-0.18, 0, 0.18]) {
    box(x, 0.30, 2.395, 0.018, 0.08, 0.01, C.rim)
  }
  box(0, 0.22, -2.28, 1.2, 0.08, 0.08, C.dark)

  // Weiche Normalen: gemeinsame Punkte mitteln, harte Kanten bleiben flach.
  function smoothNormals() {
    const map = new Map()
    const count = data.length / 9
    for (let i = 0; i < count; i += 1) {
      if (!smoothFlags[i]) continue
      const o = i * 9
      const key = data[o].toFixed(4) + '|' + data[o + 1].toFixed(4) + '|' + data[o + 2].toFixed(4)
      let entry = map.get(key)
      if (!entry) {
        entry = { x: 0, y: 0, z: 0, list: [] }
        map.set(key, entry)
      }
      entry.x += data[o + 3]
      entry.y += data[o + 4]
      entry.z += data[o + 5]
      entry.list.push(i)
    }
    for (const entry of map.values()) {
      const length = Math.hypot(entry.x, entry.y, entry.z) || 1
      for (const i of entry.list) {
        data[i * 9 + 3] = entry.x / length
        data[i * 9 + 4] = entry.y / length
        data[i * 9 + 5] = entry.z / length
      }
    }
  }

  smoothNormals()

  // ---------------------------------------------------------------- Shader
  const vertexSource = `
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    attribute vec3 aColor;
    attribute vec2 aUv;
    uniform mat4 uMvp;
    uniform vec3 uWheelCenter;
    uniform float uSteer;
    varying vec3 vNormal;
    varying vec3 vColor;
    varying vec3 vWorld;
    varying vec2 vUv;
    void main() {
      vec3 p = aPosition;
      vec3 n = aNormal;
      if (abs(uSteer) > 0.0001) {
        float c = cos(uSteer);
        float s = sin(uSteer);
        vec3 q = p - uWheelCenter;
        p = uWheelCenter + vec3(c * q.x + s * q.z, q.y, -s * q.x + c * q.z);
        n = vec3(c * n.x + s * n.z, n.y, -s * n.x + c * n.z);
      }
      vNormal = n;
      vColor = aColor;
      vWorld = p;
      vUv = aUv;
      gl_Position = uMvp * vec4(p, 1.0);
    }
  `

  const fragmentSource = `
    precision highp float;
    varying vec3 vNormal;
    varying vec3 vColor;
    varying vec3 vWorld;
    varying vec2 vUv;
    uniform vec3 uEye;
    uniform sampler2D uMap;
    uniform float uUseMap;
    uniform vec3 uTint;
    uniform vec3 uEmissive;
    uniform float uMetal;
    uniform float uRough;
    uniform float uCoat;
    uniform float uOpacity;

    vec3 studioEnv(vec3 r) {
      float y = clamp(r.y, -1.0, 1.0);
      vec3 col = mix(vec3(0.006, 0.007, 0.009), vec3(0.045, 0.048, 0.052), smoothstep(-0.20, 0.55, y));
      float top = smoothstep(0.28, 0.96, y) * (1.0 - smoothstep(0.96, 1.0, y));
      float band = smoothstep(0.62, 0.92, y) * smoothstep(0.55, 0.12, abs(r.x));
      float side = smoothstep(0.50, 0.92, abs(r.x)) * smoothstep(0.62, -0.05, abs(y - 0.12));
      float front = smoothstep(0.55, 0.95, r.z) * smoothstep(0.55, 0.05, abs(y - 0.12));
      float lower = smoothstep(-0.55, -0.05, y) * (1.0 - smoothstep(-0.02, 0.20, y));
      float horizon = exp(-pow((y + 0.04) * 8.0, 2.0));
      col += vec3(0.98, 0.985, 1.0) * top * (0.24 + band * 0.55);
      col += vec3(0.52, 0.55, 0.60) * side * 0.38;
      col += vec3(0.72, 0.76, 0.82) * front * 0.22;
      col += vec3(0.25, 0.27, 0.30) * lower * 0.12;
      col += vec3(0.28, 0.30, 0.34) * horizon * 0.18;
      return col;
    }

    void main() {
      vec3 n = normalize(vNormal);
      if (!gl_FrontFacing) n = -n;
      vec3 viewDir = normalize(uEye - vWorld);
      vec3 key = normalize(vec3(0.55, 0.90, 0.60));
      vec3 fill = normalize(vec3(-0.80, 0.35, 0.20));
      vec3 rim = normalize(vec3(-0.25, 0.50, -1.00));
      float keyLight = max(dot(n, key), 0.0);
      float fillLight = max(dot(n, fill), 0.0);
      float rimLight = max(dot(n, rim), 0.0);
      float nDotV = max(dot(n, viewDir), 0.0);
      float fresnel = 0.04 + 0.96 * pow(1.0 - nDotV, 5.0);
      vec3 halfKey = normalize(key + viewDir);
      float shininess = mix(8.0, 420.0, pow(1.0 - uRough, 2.0));
      float spec = pow(max(dot(n, halfKey), 0.0), shininess) * (0.22 + uMetal * 1.15);
      vec3 coatLight = normalize(vec3(-0.35, 0.75, 0.55));
      float coatSpec = pow(max(dot(n, normalize(coatLight + viewDir)), 0.0), mix(24.0, 180.0, 1.0 - uRough)) * uCoat * 0.55;

      vec3 base = vColor * uTint;
      if (uUseMap > 0.5) {
        vec3 tex = texture2D(uMap, vUv).rgb;
        float lum = dot(tex, vec3(0.299, 0.587, 0.114));
        tex = mix(vec3(lum), tex, 0.08);
        base = tex * uTint;
      }

      vec3 diffuse = base * (0.055 + 0.70 * keyLight + 0.22 * fillLight + 0.10 * rimLight);
      vec3 env = studioEnv(reflect(-viewDir, n));
      vec3 envTint = mix(vec3(1.0), base, 0.55);
      float envStrength = mix(0.16, 1.0, 1.0 - uRough);
      vec3 color = diffuse;
      color += env * envTint * (uMetal * 0.62 + fresnel * 0.20) * envStrength;
      color += env * uCoat * 0.28;
      color += vec3(0.95, 0.97, 1.0) * coatSpec;
      color += vec3(1.0) * spec;
      color += vec3(0.76, 0.80, 0.86) * fresnel * 0.10;

      // Studio-Streifen: eine lange, weiche Lichtkante auf dem Dach und der Schulter.
      vec3 mirrorDir = reflect(-viewDir, n);
      float strip = smoothstep(0.82, 0.99, dot(mirrorDir, normalize(vec3(-0.12, 0.97, 0.22))));
      color += vec3(1.0, 0.97, 0.93) * strip * (0.20 + uCoat * 0.42);

      // Kuehler Saum an den Kanten, wie ein grosses Fenster hinter dem Auto.
      float edge = pow(1.0 - nDotV, 2.4);
      color += vec3(0.34, 0.55, 0.78) * edge * (0.10 + uMetal * 0.22);

      // Ein zweiter, harter Lichtpunkt: die Deckenlampe im Studio.
      float lamp = pow(max(dot(mirrorDir, normalize(vec3(0.35, 1.0, -0.30))), 0.0), 220.0);
      color += vec3(1.0) * lamp * (0.30 + uCoat * 0.70);

      color += uEmissive;
      gl_FragColor = vec4(color, uOpacity);
    }
  `

  function compile(type, source) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(shader))
      gl.deleteShader(shader)
      return null
    }
    return shader
  }

  const vs = compile(gl.VERTEX_SHADER, vertexSource)
  const fs = compile(gl.FRAGMENT_SHADER, fragmentSource)
  if (!vs || !fs) return

  const program = gl.createProgram()
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error(gl.getProgramInfoLog(program))
    return
  }

  gl.useProgram(program)

  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW)

  const aPosition = gl.getAttribLocation(program, 'aPosition')
  const aNormal = gl.getAttribLocation(program, 'aNormal')
  const aColor = gl.getAttribLocation(program, 'aColor')
  const aUv = gl.getAttribLocation(program, 'aUv')

  const uMvp = gl.getUniformLocation(program, 'uMvp')
  const uEye = gl.getUniformLocation(program, 'uEye')
  const uMap = gl.getUniformLocation(program, 'uMap')
  const uUseMap = gl.getUniformLocation(program, 'uUseMap')
  const uTint = gl.getUniformLocation(program, 'uTint')
  const uEmissive = gl.getUniformLocation(program, 'uEmissive')
  const uMetal = gl.getUniformLocation(program, 'uMetal')
  const uRough = gl.getUniformLocation(program, 'uRough')
  const uCoat = gl.getUniformLocation(program, 'uCoat')
  const uOpacity = gl.getUniformLocation(program, 'uOpacity')
  const uWheelCenter = gl.getUniformLocation(program, 'uWheelCenter')
  const uSteer = gl.getUniformLocation(program, 'uSteer')

  gl.useProgram(program)
  gl.uniform1i(uMap, 0)
  gl.activeTexture(gl.TEXTURE0)

  const whiteTexture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, whiteTexture)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]))
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)

  const glbMeshes = []
  let glbOpaque = []
  let glbTransparent = []
  let glbTriangles = 0
  let glbStarted = false
  const proceduralTriangles = triangles
  let activeTriangles = proceduralTriangles

  // ------------------------------------------------------------ GLB-Modell
  function parseGlb(arrayBuffer) {
    const view = new DataView(arrayBuffer)
    if (view.getUint32(0, true) !== 0x46546c67) throw new Error('Kein GLB')
    const total = view.getUint32(8, true)
    let offset = 12
    let json = null
    let bin = null
    while (offset < total) {
      const length = view.getUint32(offset, true)
      const type = view.getUint32(offset + 4, true)
      const start = offset + 8
      if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(new Uint8Array(arrayBuffer, start, length)))
      else if (type === 0x004e4942) bin = new Uint8Array(arrayBuffer, start, length)
      offset = start + length
    }
    if (!json || !bin) throw new Error('GLB unvollständig')
    return { json, bin }
  }

  function readAccessor(json, bin, index) {
    const accessor = json.accessors[index]
    const view = json.bufferViews[accessor.bufferView]
    const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[accessor.type]
    const bytes = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[accessor.componentType]
    const start = bin.byteOffset + (view.byteOffset || 0) + (accessor.byteOffset || 0)
    const stride = view.byteStride || comps * bytes
    const count = accessor.count
    const dv = new DataView(bin.buffer)
    if (accessor.componentType === 5126) {
      const out = new Float32Array(count * comps)
      if (stride === comps * 4) out.set(new Float32Array(bin.buffer, start, count * comps))
      else for (let i = 0; i < count; i += 1) for (let c = 0; c < comps; c += 1) out[i * comps + c] = dv.getFloat32(start + i * stride + c * 4, true)
      return { array: out, count, comps, componentType: 5126 }
    }
    if (accessor.componentType === 5123) {
      const out = new Uint16Array(count * comps)
      if (stride === comps * 2) out.set(new Uint16Array(bin.buffer, start, count * comps))
      else for (let i = 0; i < count; i += 1) for (let c = 0; c < comps; c += 1) out[i * comps + c] = dv.getUint16(start + i * stride + c * 2, true)
      return { array: out, count, comps, componentType: 5123 }
    }
    if (accessor.componentType === 5125) {
      const out = new Uint32Array(count * comps)
      if (stride === comps * 4) out.set(new Uint32Array(bin.buffer, start, count * comps))
      else for (let i = 0; i < count; i += 1) for (let c = 0; c < comps; c += 1) out[i * comps + c] = dv.getUint32(start + i * stride + c * 4, true)
      return { array: out, count, comps, componentType: 5125 }
    }
    if (accessor.componentType === 5121) {
      const out = new Uint8Array(count * comps)
      if (stride === comps) out.set(new Uint8Array(bin.buffer, start, count * comps))
      else for (let i = 0; i < count; i += 1) for (let c = 0; c < comps; c += 1) out[i * comps + c] = dv.getUint8(start + i * stride + c)
      return { array: out, count, comps, componentType: 5121 }
    }
    throw new Error('Accessor-Typ ' + accessor.componentType)
  }

  async function loadTexture(json, bin, textureIndex) {
    const texture = json.textures[textureIndex]
    const image = json.images[texture.source]
    const view = json.bufferViews[image.bufferView]
    const bytes = new Uint8Array(bin.buffer, bin.byteOffset + (view.byteOffset || 0), view.byteLength)
    const blob = new Blob([bytes], { type: image.mimeType || 'image/png' })
    let bitmap
    try {
      bitmap = await createImageBitmap(blob, { resizeWidth: 512, resizeQuality: 'high' })
    } catch (error) {
      bitmap = await createImageBitmap(blob)
    }
    const textureObject = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, textureObject)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap)
    const powerOfTwo = (bitmap.width & (bitmap.width - 1)) === 0 && (bitmap.height & (bitmap.height - 1)) === 0
    if (powerOfTwo) {
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    } else {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    bitmap.close()
    return textureObject
  }

  function materialInfo(json, index) {
    const material = json.materials[index] || {}
    const name = (material.name || '').toLowerCase()
    const pbr = material.pbrMetallicRoughness || {}
    const factor = pbr.baseColorFactor || [1, 1, 1, 1]
    const tint = new Float32Array([factor[0], factor[1], factor[2]])
    let metal = pbr.metallicFactor !== undefined ? pbr.metallicFactor : 0
    let rough = pbr.roughnessFactor !== undefined ? pbr.roughnessFactor : 0.55
    let coat = material.extensions?.KHR_materials_clearcoat?.clearcoatFactor || 0
    let opacity = material.alphaMode === 'BLEND' ? Math.min(0.8, Math.max(0.18, factor[3])) : 1
    let emissive = material.emissiveFactor ? new Float32Array(material.emissiveFactor) : new Float32Array([0, 0, 0])
    let textureIndex = pbr.baseColorTexture ? pbr.baseColorTexture.index : null
    let useMap = textureIndex !== null
    let paint = false

    if (name.includes('body_color') || name.includes('paint')) {
      tint.set(PALETTE[0].rgb)
      metal = 0.62
      rough = 0.2
      coat = 1
      paint = true
      useMap = false
      textureIndex = null
    } else if (name.includes('taillight')) {
      tint.set([0.32, 0.004, 0.005])
      metal = 0
      rough = 0.06
      coat = 1
      opacity = 0.8
      emissive = new Float32Array([0.24, 0.002, 0.001])
      useMap = false
      textureIndex = null
    } else if (name.includes('ferrari_yellow') || name.includes('dodgerblue')) {
      tint.set([0.62, 0.03, 0.014])
      metal = 0.45
      rough = 0.24
      coat = 0.7
      useMap = false
      textureIndex = null
    } else if (name.includes('metal_gray') || name.includes('plastic_gray')) {
      tint.set([0.12, 0.125, 0.135])
      metal = name.includes('metal') ? 0.9 : 0.2
      rough = 0.32
      useMap = false
      textureIndex = null
    } else if (name.includes('leather')) {
      tint.set(name.includes('red') ? [0.16, 0.012, 0.012] : [0.035, 0.032, 0.03])
      metal = 0
      rough = 0.68
      useMap = false
      textureIndex = null
    } else if (name.includes('glass')) {
      tint.set([0.008, 0.01, 0.012])
      metal = 0.15
      rough = 0.04
      coat = 1
      opacity = 0.46
      useMap = false
      textureIndex = null
    } else if (name.includes('lens')) {
      metal = 0
      rough = 0.04
      coat = 1
      useMap = false
      textureIndex = null
      if (name.includes('red')) {
        tint.set([0.30, 0.004, 0.006])
        opacity = 0.62
        emissive = new Float32Array([0.22, 0.002, 0.001])
      } else {
        tint.set([0.72, 0.80, 0.88])
        opacity = 0.22
        emissive = new Float32Array([0.02, 0.025, 0.03])
      }
    } else if (name.includes('led')) {
      metal = 0
      rough = 0.2
      useMap = false
      textureIndex = null
      if (name.includes('red')) {
        tint.set([0.9, 0.02, 0.01])
        emissive = new Float32Array([1.0, 0.025, 0.01])
      } else {
        tint.set([0.9, 0.94, 1.0])
        emissive = new Float32Array([0.75, 0.8, 0.9])
      }
    } else if (name.includes('chrome') || (name.includes('mirror') && !name.includes('case'))) {
      tint.set([0.74, 0.77, 0.82])
      metal = 0.96
      rough = 0.08
      useMap = false
      textureIndex = null
    } else if (name.includes('alloy') || name.includes('alu') || name.includes('steel') || name.includes('bolt') || name.includes('disc') || name.includes('exhaust') || name.includes('cast') || name.endsWith('cap')) {
      metal = 0.9
      rough = name.includes('disc') ? 0.30 : 0.22
      useMap = false
      textureIndex = null
      if (name === 'alloy' || name === 'alu') tint.set([0.62, 0.65, 0.70])
      if (name.includes('alloy_dark')) tint.set([0.09, 0.10, 0.11])
      if (name.includes('alloy_black')) tint.set([0.02, 0.022, 0.025])
    } else if (name.includes('caliper')) {
      tint.set([0.42, 0.012, 0.01])
      metal = 0.25
      rough = 0.3
      coat = 0.5
      useMap = false
      textureIndex = null
    } else if (name.includes('tyre') || name.includes('tire') || name.includes('tread') || name.includes('sidewall')) {
      tint.set([0.022, 0.023, 0.025])
      metal = 0
      rough = 0.92
    } else if (name.includes('plate') || name.includes('mesh_hex')) {
      tint.set([0.025, 0.027, 0.03])
      metal = 0.15
      rough = 0.4
      useMap = false
      textureIndex = null
    } else if (name.includes('screens')) {
      tint.set([0.9, 0.95, 1.0])
      metal = 0
      rough = 0.15
      emissive = new Float32Array([0.18, 0.22, 0.28])
    } else if (name.includes('piano')) {
      tint.set([0.009, 0.01, 0.012])
      metal = 0.1
      rough = 0.06
      coat = 0.7
      useMap = false
      textureIndex = null
    } else if (name.includes('carbon')) {
      metal = 0.25
      rough = 0.28
      coat = 1
    } else if (name.includes('trim') || name.includes('skin') || name.includes('seat') || name.includes('carpet') || name.includes('headliner') || name.includes('belt') || name.includes('speaker') || name.includes('interior')) {
      metal = 0
      rough = 0.78
      if (name.includes('belt_red')) tint.set([0.25, 0.01, 0.01])
    }

    return {
      tint,
      metal,
      rough,
      coat,
      opacity,
      emissive,
      useMap,
      textureIndex,
      paint,
      transparent: opacity < 0.98
    }
  }

  function rotateQuaternion(x, y, z, q) {
    const qx = q[0]
    const qy = q[1]
    const qz = q[2]
    const qw = q[3]
    const tx = 2 * (qy * z - qz * y)
    const ty = 2 * (qz * x - qx * z)
    const tz = 2 * (qx * y - qy * x)
    return [
      x + qw * tx + qy * tz - qz * ty,
      y + qw * ty + qz * tx - qx * tz,
      z + qw * tz + qx * ty - qy * tx
    ]
  }

  function nodeMatrix(node) {
    if (node.matrix) return new Float32Array(node.matrix)
    const t = node.translation || [0, 0, 0]
    const q = node.rotation || [0, 0, 0, 1]
    const s = node.scale || [1, 1, 1]
    const x = q[0]
    const y = q[1]
    const z = q[2]
    const w = q[3]
    const xx = x * x
    const yy = y * y
    const zz = z * z
    const xy = x * y
    const xz = x * z
    const yz = y * z
    const wx = w * x
    const wy = w * y
    const wz = w * z
    const m = new Float32Array(16)
    m[0] = (1 - 2 * (yy + zz)) * s[0]
    m[1] = 2 * (xy + wz) * s[0]
    m[2] = 2 * (xz - wy) * s[0]
    m[4] = 2 * (xy - wz) * s[1]
    m[5] = (1 - 2 * (xx + zz)) * s[1]
    m[6] = 2 * (yz + wx) * s[1]
    m[8] = 2 * (xz + wy) * s[2]
    m[9] = 2 * (yz - wx) * s[2]
    m[10] = (1 - 2 * (xx + yy)) * s[2]
    m[12] = t[0]
    m[13] = t[1]
    m[14] = t[2]
    m[15] = 1
    return m
  }

  function multiplyMatrix(a, b) {
    const out = new Float32Array(16)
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

  function buildMesh(json, bin, primitive, node, info, texture, world) {
    const position = readAccessor(json, bin, primitive.attributes.POSITION)
    const normal = readAccessor(json, bin, primitive.attributes.NORMAL)
    const uv = primitive.attributes.TEXCOORD_0 !== undefined ? readAccessor(json, bin, primitive.attributes.TEXCOORD_0) : null
    const indices = readAccessor(json, bin, primitive.indices)
    const nodeName = (node.name || '').toLowerCase()
    const isWheel = nodeName.includes('wheel') && !nodeName.includes('steering')
    const steerable = isWheel && (nodeName.includes('_fl') || nodeName.includes('_fr'))
    const interleaved = new Float32Array(position.count * 8)
    for (let i = 0; i < position.count; i += 1) {
      const px = position.array[i * 3]
      const py = position.array[i * 3 + 1]
      const pz = position.array[i * 3 + 2]
      const nx = normal.array[i * 3]
      const ny = normal.array[i * 3 + 1]
      const nz = normal.array[i * 3 + 2]
      interleaved[i * 8] = world[0] * px + world[4] * py + world[8] * pz + world[12]
      interleaved[i * 8 + 1] = world[1] * px + world[5] * py + world[9] * pz + world[13]
      interleaved[i * 8 + 2] = world[2] * px + world[6] * py + world[10] * pz + world[14]
      const tx = world[0] * nx + world[4] * ny + world[8] * nz
      const ty = world[1] * nx + world[5] * ny + world[9] * nz
      const tz = world[2] * nx + world[6] * ny + world[10] * nz
      const len = Math.hypot(tx, ty, tz) || 1
      interleaved[i * 8 + 3] = tx / len
      interleaved[i * 8 + 4] = ty / len
      interleaved[i * 8 + 5] = tz / len
      interleaved[i * 8 + 6] = uv ? uv.array[i * 2] : 0
      interleaved[i * 8 + 7] = uv ? uv.array[i * 2 + 1] : 0
    }
    const vbo = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo)
    gl.bufferData(gl.ARRAY_BUFFER, interleaved, gl.STATIC_DRAW)
    let indexArray = indices.array
    let componentType = indices.componentType
    if (componentType === 5125 && !uintIndices) {
      let maxIndex = 0
      for (let i = 0; i < indexArray.length; i += 1) if (indexArray[i] > maxIndex) maxIndex = indexArray[i]
      if (maxIndex > 65535) throw new Error('Index zu gross')
      indexArray = new Uint16Array(indexArray)
      componentType = 5123
    }
    const ibo = gl.createBuffer()
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indexArray, gl.STATIC_DRAW)
    const indexType = componentType === 5125 ? gl.UNSIGNED_INT : componentType === 5121 ? gl.UNSIGNED_BYTE : gl.UNSIGNED_SHORT
    return {
      vbo,
      ibo,
      count: indexArray.length,
      indexType,
      tint: info.tint,
      metal: info.metal,
      rough: info.rough,
      coat: info.coat,
      opacity: info.opacity,
      emissive: info.emissive,
      useMap: info.useMap,
      texture: info.useMap ? texture : null,
      transparent: info.transparent,
      paint: info.paint === true,
      steerable,
      wheelCenter: new Float32Array([world[12], world[13], world[14]])
    }
  }

  async function loadGlb(url) {
    const response = await fetch(url)
    if (!response.ok) throw new Error('GLB ' + response.status)
    const arrayBuffer = await response.arrayBuffer()
    const { json, bin } = parseGlb(arrayBuffer)
    const parts = []
    const identity = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
    const visit = (nodeIndex, parentMatrix) => {
      const node = json.nodes[nodeIndex]
      const world = multiplyMatrix(parentMatrix, nodeMatrix(node))
      if (node.mesh !== undefined) {
        for (const primitive of json.meshes[node.mesh].primitives) parts.push({ node, primitive, world })
      }
      if (node.children) for (const child of node.children) visit(child, world)
    }
    const scene = json.scenes[json.scene || 0]
    for (const nodeIndex of scene.nodes) visit(nodeIndex, identity)

    const infos = parts.map((part) => materialInfo(json, part.primitive.material))
    const requiredTextures = [...new Set(infos.filter((info) => info.useMap && info.textureIndex !== null).map((info) => info.textureIndex))]
    const textures = new Map()
    await Promise.all(requiredTextures.map(async (textureIndex) => {
      try {
        textures.set(textureIndex, await loadTexture(json, bin, textureIndex))
      } catch (error) {
        textures.set(textureIndex, null)
      }
    }))

    const meshes = []
    let tris = 0
    for (let i = 0; i < parts.length; i += 1) {
      const info = infos[i]
      const texture = info.useMap ? textures.get(info.textureIndex) : null
      const mesh = buildMesh(json, bin, parts[i].primitive, parts[i].node, info, texture, parts[i].world)
      meshes.push(mesh)
      tris += mesh.count / 3
    }
    return { meshes, tris }
  }

  function revealStage() {
    stage.dataset.model = 'ready'
    if (label) label.textContent = activeTriangles.toLocaleString('de-CH')
    if (toggle) toggle.hidden = calm
    syncToggle()
    draw()
    start()
  }

  function buildPaintBar(paintMeshes) {
    if (!paintMeshes.length) return
    if (stage.querySelector('.model-paints')) return

    const bar = document.createElement('div')
    bar.className = 'model-paints'
    bar.setAttribute('role', 'group')
    bar.setAttribute('aria-label', 'Lackfarbe waehlen')

    PALETTE.forEach((colour, index) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'model-paint'
      button.title = colour.name
      button.setAttribute('aria-label', 'Lackfarbe ' + colour.name)
      button.setAttribute('aria-pressed', index === 0 ? 'true' : 'false')
      button.style.cssText =
        'width:20px;height:20px;border-radius:50%;padding:0;cursor:pointer;' +
        'border:1px solid rgba(255,255,255,.5);background:' + colour.hex + ';' +
        'box-shadow:0 0 0 0 rgba(0,229,255,0),0 2px 8px rgba(0,0,0,.5);transition:box-shadow .2s ease,transform .2s ease'
      button.addEventListener('click', () => {
        paintMeshes.forEach((mesh) => { mesh.tint.set(colour.rgb) })
        Array.prototype.forEach.call(bar.querySelectorAll('.model-paint'), (other) => {
          other.setAttribute('aria-pressed', 'false')
          other.style.boxShadow = '0 0 0 0 rgba(0,229,255,0),0 2px 8px rgba(0,0,0,.5)'
        })
        button.setAttribute('aria-pressed', 'true')
        button.style.boxShadow = '0 0 0 2px rgba(0,229,255,.85),0 2px 10px rgba(0,0,0,.5)'
        stage.dataset.touched = 'true'
        draw()
        start()
      })
      bar.appendChild(button)
    })

    bar.style.cssText =
      'position:absolute;left:50%;bottom:14px;transform:translateX(-50%);z-index:3;' +
      'display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:999px;' +
      'background:rgba(10,4,20,.74);border:1px solid rgba(0,229,255,.26);' +
      'backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)'

    if (window.getComputedStyle(stage).position === 'static') stage.style.position = 'relative'
    stage.appendChild(bar)
  }

  function startGlb() {
    if (glbStarted) return
    glbStarted = true
    loadGlb('assets/models/sports-car.glb').then(({ meshes, tris }) => {
      glbMeshes.push(...meshes)
      glbOpaque = meshes.filter((mesh) => !mesh.transparent)
      glbTransparent = meshes.filter((mesh) => mesh.transparent)
      glbTriangles = tris
      activeTriangles = tris
      stage.dataset.modelSource = 'glb'
      buildPaintBar(meshes.filter((mesh) => mesh.paint))
      revealStage()
    }).catch(() => {
      stage.dataset.modelSource = 'procedural'
      revealStage()
    })
  }

  // ---------------------------------------------------------------- Kamera
  const target = [0, 0.54, 0]
  const distance = isHero ? 8.6 : 6.55
  let yaw = isHero ? 0.92 : 0.66
  let pitch = isHero ? 0.07 : 0.14
  let steer = 0
  let dragging = false
  let lastX = 0
  let lastY = 0

  function perspective(out, fov, aspect, near, far) {
    const f = 1 / Math.tan(fov / 2)
    out.fill(0)
    out[0] = f / aspect
    out[5] = f
    out[10] = (far + near) / (near - far)
    out[11] = -1
    out[14] = (2 * far * near) / (near - far)
    return out
  }

  function lookAt(out, eye, center, up) {
    let zx = eye[0] - center[0]
    let zy = eye[1] - center[1]
    let zz = eye[2] - center[2]
    let length = Math.hypot(zx, zy, zz) || 1
    zx /= length
    zy /= length
    zz /= length
    let xx = up[1] * zz - up[2] * zy
    let xy = up[2] * zx - up[0] * zz
    let xz = up[0] * zy - up[1] * zx
    length = Math.hypot(xx, xy, xz) || 1
    xx /= length
    xy /= length
    xz /= length
    const yx = zy * xz - zz * xy
    const yy = zz * xx - zx * xz
    const yz = zx * xy - zy * xx
    out[0] = xx
    out[1] = yx
    out[2] = zx
    out[3] = 0
    out[4] = xy
    out[5] = yy
    out[6] = zy
    out[7] = 0
    out[8] = xz
    out[9] = yz
    out[10] = zz
    out[11] = 0
    out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2])
    out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2])
    out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2])
    out[15] = 1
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

  const projection = new Float32Array(16)
  const view = new Float32Array(16)
  const mvp = new Float32Array(16)
  const eyeUniform = new Float32Array(3)

  function drawGlbMesh(mesh) {
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo)
    gl.vertexAttribPointer(aPosition, 3, gl.FLOAT, false, 32, 0)
    gl.vertexAttribPointer(aNormal, 3, gl.FLOAT, false, 32, 12)
    gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 32, 24)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo)
    gl.bindTexture(gl.TEXTURE_2D, mesh.texture || whiteTexture)
    gl.uniform1f(uUseMap, mesh.useMap ? 1 : 0)
    gl.uniform3fv(uTint, mesh.tint)
    gl.uniform3fv(uEmissive, mesh.emissive)
    gl.uniform1f(uMetal, mesh.metal)
    gl.uniform1f(uRough, mesh.rough)
    gl.uniform1f(uCoat, mesh.coat)
    gl.uniform1f(uOpacity, mesh.opacity)
    gl.uniform3fv(uWheelCenter, mesh.wheelCenter)
    gl.uniform1f(uSteer, mesh.steerable ? steer : 0)
    gl.drawElements(gl.TRIANGLES, mesh.count, mesh.indexType, 0)
  }

  function draw() {
    const width = canvas.width
    const height = canvas.height
    if (!width || !height) return

    gl.viewport(0, 0, width, height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.DEPTH_TEST)
    gl.disable(gl.CULL_FACE)

    const cos = Math.cos(pitch)
    const eye = [
      Math.sin(yaw) * cos * distance,
      target[1] + Math.sin(pitch) * distance,
      Math.cos(yaw) * cos * distance
    ]

    perspective(projection, 34 * Math.PI / 180, width / height, 0.1, 60)
    lookAt(view, eye, target, [0, 1, 0])
    multiply(mvp, projection, view)

    gl.uniformMatrix4fv(uMvp, false, mvp)
    eyeUniform[0] = eye[0]
    eyeUniform[1] = eye[1]
    eyeUniform[2] = eye[2]
    gl.uniform3fv(uEye, eyeUniform)
    gl.uniform1i(uMap, 0)
    gl.activeTexture(gl.TEXTURE0)

    if (glbMeshes.length) {
      gl.disableVertexAttribArray(aColor)
      gl.vertexAttrib3f(aColor, 1, 1, 1)
      gl.enableVertexAttribArray(aUv)
      gl.disable(gl.BLEND)
      gl.depthMask(true)
      for (const mesh of glbOpaque) drawGlbMesh(mesh)
      if (glbTransparent.length) {
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
        gl.depthMask(false)
        for (const mesh of glbTransparent) drawGlbMesh(mesh)
        gl.depthMask(true)
        gl.disable(gl.BLEND)
      }
      return
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.enableVertexAttribArray(aPosition)
    gl.vertexAttribPointer(aPosition, 3, gl.FLOAT, false, 36, 0)
    gl.enableVertexAttribArray(aNormal)
    gl.vertexAttribPointer(aNormal, 3, gl.FLOAT, false, 36, 12)
    gl.enableVertexAttribArray(aColor)
    gl.vertexAttribPointer(aColor, 3, gl.FLOAT, false, 36, 24)
    gl.disableVertexAttribArray(aUv)
    gl.vertexAttrib2f(aUv, 0, 0)
    gl.bindTexture(gl.TEXTURE_2D, whiteTexture)
    gl.uniform1f(uUseMap, 0)
    gl.uniform3f(uTint, 1, 1, 1)
    gl.uniform3f(uEmissive, 0, 0, 0)
    gl.uniform1f(uMetal, 0)
    gl.uniform1f(uRough, 0.42)
    gl.uniform1f(uCoat, 0)
    gl.uniform1f(uOpacity, 1)
    gl.uniform3f(uWheelCenter, 0, 0, 0)
    gl.uniform1f(uSteer, 0)
    gl.drawArrays(gl.TRIANGLES, 0, proceduralTriangles * 3)
  }

  function resize() {
    const rect = canvas.getBoundingClientRect()
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const width = Math.max(1, Math.round(rect.width * dpr))
    const height = Math.max(1, Math.round(rect.height * dpr))
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
      draw()
    }
  }

  // ------------------------------------------------------------- Animation
  let raf = 0
  let previous = 0
  let onScreen = true
  let spinning = !calm
  const toggle = stage.querySelector('.model-toggle')

  function syncToggle() {
    stage.dataset.spin = spinning ? 'on' : 'off'
    if (!toggle) return
    toggle.hidden = calm
    toggle.textContent = spinning ? 'Drehung pausieren' : 'Drehung starten'
    toggle.setAttribute('aria-label', spinning ? 'Automatische Drehung pausieren' : 'Automatische Drehung starten')
  }

  function loop(now) {
    raf = 0
    const delta = previous ? Math.min((now - previous) / 1000, 0.05) : 0
    previous = now
    if (!dragging && spinning) yaw += delta * (isHero ? 0.045 : 0.10)
    draw()
    if (onScreen && spinning && !document.hidden) raf = requestAnimationFrame(loop)
  }

  function start() {
    if (!spinning) {
      draw()
      return
    }
    if (!raf && onScreen && !document.hidden) {
      previous = 0
      raf = requestAnimationFrame(loop)
    }
  }

  function stop() {
    if (raf) cancelAnimationFrame(raf)
    raf = 0
  }

  // --------------------------------------------------------------- Eingabe
  canvas.addEventListener('pointerdown', (event) => {
    dragging = true
    stage.dataset.dragging = 'true'
    lastX = event.clientX
    lastY = event.clientY
    canvas.setPointerCapture(event.pointerId)
    stage.dataset.touched = 'true'
    canvas.focus({ preventScroll: true })
  })

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect()
    steer = Math.min(0.28, Math.max(-0.28, ((event.clientX - rect.left) / rect.width * 2 - 1) * 0.28))
    if (!dragging) {
      draw()
      return
    }
    yaw -= (event.clientX - lastX) * 0.007
    pitch = Math.min(0.62, Math.max(0.03, pitch + (event.clientY - lastY) * 0.004))
    lastX = event.clientX
    lastY = event.clientY
    draw()
  })

  canvas.addEventListener('pointerleave', () => {
    if (dragging) return
    steer = 0
    draw()
  })

  function endDrag(event) {
    if (!dragging) return
    dragging = false
    delete stage.dataset.dragging
    steer = 0
    previous = 0
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId)
    draw()
    if (!calm) start()
  }

  canvas.addEventListener('pointerup', endDrag)
  canvas.addEventListener('pointercancel', endDrag)

  canvas.addEventListener('keydown', (event) => {
    const step = 0.14
    if (event.key === 'ArrowLeft') yaw += step
    else if (event.key === 'ArrowRight') yaw -= step
    else if (event.key === 'ArrowUp') pitch = Math.min(0.62, pitch + 0.06)
    else if (event.key === 'ArrowDown') pitch = Math.max(0.03, pitch - 0.06)
    else return
    event.preventDefault()
    stage.dataset.touched = 'true'
    draw()
  })

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop()
    else start()
  })

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      onScreen = entries[0].isIntersecting
      if (onScreen) start()
      else stop()
    }, { threshold: 0.01 })
    observer.observe(canvas)
  }

  reduced.addEventListener('change', () => {
    calm = reduced.matches
    spinning = !calm
    if (!spinning) stop()
    draw()
    syncToggle()
    if (spinning) start()
  })

  if (toggle) {
    toggle.addEventListener('click', () => {
      spinning = !spinning
      stage.dataset.touched = 'true'
      if (spinning) start()
      else {
        stop()
        draw()
      }
      syncToggle()
    })
  }

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    stop()
    stage.dataset.spin = 'off'
    delete stage.dataset.model
  })

  if ('ResizeObserver' in window) {
    new ResizeObserver(resize).observe(canvas)
  } else {
    window.addEventListener('resize', resize)
  }

  // ---------------------------------------------------------------- Start
  if ('IntersectionObserver' in window) {
    const loader = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        loader.disconnect()
        startGlb()
      }
    }, { rootMargin: '700px' })
    loader.observe(stage)
  } else {
    startGlb()
  }

  resize()
  draw()
  if (label) label.textContent = '—'
  stage.dataset.model = 'loading'
  stage.dataset.modelSource = 'loading'
  if (toggle) toggle.hidden = true
  syncToggle()
  }

  stages.forEach(initStage)
})()
