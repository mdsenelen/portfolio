import * as THREE from 'three'
import { lookById } from '../looks.js'

// Ported from the Claude Design export "Workstation Background.html".
// Design-tool chrome (tweaks panel, edit-mode postMessage, CDN importmap) is gone;
// links, profile copy, night mode and the desktop-view callback are injected instead.

const TW = { sky: '#4aa8f0', drift: true, parallax: 1 }

export function createRoom({ container, links = {}, profile = {}, look, onOpenDesktop, onTrackPlay, onFocusChange, onLights }) {
  const canvas = document.createElement('canvas')
  canvas.className = 'room__canvas'
  container.appendChild(canvas)

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap // PCFSoft is gone in r186; sun.shadow.radius softens instead
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08
  const aniso = renderer.capabilities.getMaxAnisotropy()

  const scene = new THREE.Scene()
  // colour look (sky / night / paper): the current colours ease toward the target ones
  const tint = (id) => {
    const r = lookById(id).room
    const wall = new THREE.Color(r.wall)
    const objects = Object.fromEntries(Object.entries(r.objects).filter(([, v]) => typeof v === 'string').map(([k, v]) => [k, new THREE.Color(v)]))
    return { bgDay: new THREE.Color(r.bgDay), bgNight: new THREE.Color(r.bgNight), wall, wallNight: wall.clone().multiply(new THREE.Color(r.wallNight)), objects }
  }
  let lookTarget = tint(look)
  // furniture that follows the look: each registered material eases toward its look colour
  const themed = [], redrawOnLook = []
  let screenGlow = null // the laptop screen's spill on the desk takes the screen's colour
  const tone = (mat, key) => { mat.color.copy(lookTarget.objects[key]); themed.push({ mat, key }); return mat }
  let pal = lookById(look).room.objects
  const bgDay = lookTarget.bgDay.clone(), bgNight = lookTarget.bgNight.clone()
  const wallDay = lookTarget.wall.clone(), wallNite = lookTarget.wallNight.clone()
  scene.background = bgDay.clone()
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40)

  // the room always opens at night; the light switch flips it for the current visit
  let night = true
  let nightK = night ? 1 : 0
  let disposed = false

  /* ---------- helpers ---------- */
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0, ...o })
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d)
  function mesh(geo, mat, name, parent, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geo, mat); m.name = name; m.position.set(x, y, z)
    m.castShadow = m.receiveShadow = true; if (parent) parent.add(m); return m
  }
  function canvasTex(w, h, draw, srgb = true) {
    const c = document.createElement('canvas'); c.width = w; c.height = h
    draw(c.getContext('2d'), w, h)
    const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = aniso; t.userData.draw = draw; return t
  }
  function strand(a, b, r, mat, name, parent) {
    const len = a.distanceTo(b)
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), mat)
    m.name = name; m.position.copy(a).add(b).multiplyScalar(0.5)
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())
    m.castShadow = true; parent.add(m); return m
  }
  function redraw(tex) {
    const c = tex.image
    tex.userData.draw(c.getContext('2d'), c.width, c.height)
    tex.needsUpdate = true
  }

  /* ---------- environment (soft studio reflections), tinted by the look ----------
     Chrome, glass and the laptop reflect this, so it is rebuilt when the look changes. */
  const pmrem = new THREE.PMREMGenerator(renderer)
  function buildEnv(id) {
    const r = lookById(id).room
    const wall = new THREE.Color(r.wall)
    const env = new THREE.Scene()
    // surroundings: the room's own paint, lifted toward white so reflections stay soft
    env.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ color: wall.clone().lerp(new THREE.Color(0xffffff), 0.35), side: THREE.BackSide })))
    const panel = (c, s, p) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(...s), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); env.add(m) }
    panel(new THREE.Color(7, 6.8, 6.4), [10, 6], [4, 9, 6]) // neutral key from the window side
    panel(wall.clone().multiplyScalar(2.4), [6, 6], [-9, 3, 4]) // fills in the look's own colour
    panel(new THREE.Color(r.lanterns[0]).multiplyScalar(1.6), [6, 4], [9, 2, -2])
    const old = scene.environment
    scene.environment = pmrem.fromScene(env, 0.04).texture
    old?.dispose()
    env.traverse(o => { o.geometry?.dispose(); o.material?.dispose() })
  }
  buildEnv(look)
  scene.environmentIntensity = 0.4

  /* ---------- lights ---------- */
  const hemi = new THREE.HemisphereLight(0xe6f2ff, 0xd9c2a0, 0.5)
  scene.add(hemi)
  const key = new THREE.DirectionalLight(0xfff4e0, 0.5)
  key.position.set(1.8, 3.2, 2.6); key.target.position.set(0, 0.8, 0)
  scene.add(key, key.target)
  const sun = new THREE.DirectionalLight(0xffe2a8, 3.0)
  sun.position.set(1.17, 3.04, -3.12); sun.target.position.set(0.57, 1.0, 0)
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096)
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 12 })
  sun.shadow.camera.updateProjectionMatrix(); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.015; sun.shadow.radius = 3
  scene.add(sun, sun.target)
  const rim = new THREE.DirectionalLight(0xbfdcff, 0.5); rim.position.set(-2.6, 1.6, 1.6); scene.add(rim)

  /* ---------- room ---------- */
  const room = new THREE.Group(); room.name = 'room'; scene.add(room)
  function drawWall(g, w, h, [c1]) { g.fillStyle = c1; g.fillRect(0, 0, w, h) }
  // the paint colour comes from the look (wallMat.color); the texture stays white
  const wallTex = canvasTex(512, 512, (g, w, h) => drawWall(g, w, h, ['#ffffff']))
  wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping; wallTex.repeat.set(10, 4)
  const wallMat = M(0xffffff, { map: wallTex, roughness: 0.95, name: 'wall_paint' })
  const wall = mesh(new THREE.PlaneGeometry(10, 3.6), wallMat, 'wall', room, 0, 1.8, -0.45)
  wall.castShadow = false
  const wallL = mesh(new THREE.PlaneGeometry(10, 3.6), wallMat, 'wall_left', room, -1.75, 1.8, 4.55); wallL.rotation.y = Math.PI / 2; wallL.castShadow = false
  const wallR = mesh(new THREE.PlaneGeometry(10, 3.6), wallMat, 'wall_right', room, 2.3, 1.8, 4.55); wallR.rotation.y = -Math.PI / 2; wallR.castShadow = false
  // ceiling: tall phone screens see above the walls, so close the room off (same paint as the walls)
  const ceiling = mesh(new THREE.PlaneGeometry(4.05, 10), wallMat, 'ceiling', room, 0.275, 3.6, 4.55); ceiling.rotation.x = Math.PI / 2; ceiling.castShadow = false
  const bbM = M(0xe6d9bf, { roughness: 0.55, name: 'baseboard_cream' })
  mesh(box(0.02, 0.12, 10), bbM, 'baseboard_left', room, -1.74, 0.06, 4.55)
  mesh(box(0.02, 0.12, 10), bbM, 'baseboard_right', room, 2.29, 0.06, 4.55)
  mesh(box(10, 0.12, 0.02), bbM, 'baseboard', room, 0, 0.06, -0.44)

  const floorTex = canvasTex(512, 512, (g, w) => {
    const cols = ['#d4a56a', '#c4935a', '#dcb27a', '#bd8b52']
    for (let i = 0; i < 8; i++) {
      g.fillStyle = cols[i % 4]; g.fillRect(0, i * 64, w, 64)
      g.fillStyle = 'rgba(90,55,20,.10)'; for (let k = 0; k < 30; k++) g.fillRect(Math.random() * w, i * 64 + 4 + Math.random() * 56, 30 + Math.random() * 110, 1)
      g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, i * 64 + 2, w, 2)
      g.fillStyle = 'rgba(80,50,20,.45)'; g.fillRect(0, i * 64, w, 2)
    }
  })
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(5, 3)
  const floor = mesh(new THREE.PlaneGeometry(14, 8), M(0xffffff, { map: floorTex, roughness: 0.5, name: 'floor_wood' }), 'floor', room, 0, 0, 3.55)
  floor.rotation.x = -Math.PI / 2; floor.castShadow = false

  const rugTex = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#e4d5b7'; g.fillRect(0, 0, w, h) })
  const rug = new THREE.Group(); rug.name = 'rug_shag'; room.add(rug); rug.position.set(0.05, 0.002, 0.5)
  const furNoise = canvasTex(256, 256, (g, w, h) => { for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const v = Math.random() * 255 | 0; g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(x, y, 2, 2) } }, false)
  furNoise.wrapS = furNoise.wrapT = THREE.RepeatWrapping; furNoise.repeat.set(11, 11)
  {
    const N = 10
    for (let i = 0; i < N; i++) {
      const k = i / (N - 1), sh = 0.5 + 0.5 * k
      const m = new THREE.MeshStandardMaterial({ map: rugTex, color: new THREE.Color(sh, sh, sh), roughness: 1, name: 'rug_fur_' + i, alphaMap: i ? furNoise : null, alphaTest: i ? 0.06 + 0.86 * k : 0, side: THREE.DoubleSide })
      const p = new THREE.Mesh(new THREE.CircleGeometry(0.72, 72), m); p.rotation.x = -Math.PI / 2; p.position.y = i * 0.0036; p.receiveShadow = true; p.name = 'rug_layer_' + i; rug.add(p)
    }
  }

  /* ---------- desk ---------- */
  const TOP = 0.77
  const desk = new THREE.Group(); desk.name = 'desk'; scene.add(desk)
  const deskGrain = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#a06f42'; g.fillRect(0, 0, w, h)
    for (let k = 0; k < 140; k++) {
      const y = Math.random() * h, a = 0.05 + Math.random() * 0.12
      g.fillStyle = Math.random() < 0.5 ? 'rgba(70,40,18,' + a + ')' : 'rgba(210,160,105,' + a + ')'
      g.fillRect(0, y, w, 1 + Math.random() * 2.5)
    }
  })
  const deskMat = new THREE.MeshPhysicalMaterial({ map: deskGrain, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.4, name: 'desk_natural_wood' })
  const woodDark = M(0x8a5e38, { roughness: 0.55, name: 'desk_wood_legs' })
  mesh(box(1.5, 0.04, 0.8), deskMat, 'desk_top', desk, 0, TOP - 0.02, 0)
  mesh(box(1.46, 0.025, 0.76), woodDark, 'desk_apron', desk, 0, TOP - 0.0525, 0)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(box(0.05, TOP - 0.065, 0.05), woodDark, 'desk_leg', desk, sx * 0.7, (TOP - 0.065) / 2, sz * 0.35)
  desk.position.x = -0.3

  /* ---------- MacBook Pro (M1) ---------- */
  const screenCv = document.createElement('canvas'); screenCv.width = 1024; screenCv.height = 640
  // The typing redraws the screen many times a second. Some phone GPUs draw a frame before they have finished
  // building the new smaller copies (mipmaps), so the whole display flashed dark. Two things prevent that:
  // the smaller copies are drawn here on canvases, and there are two textures, so a new picture is uploaded
  // to the hidden one and only shown at the next step, when it is certainly ready.
  const screenLevels = [screenCv]
  for (let w = 512; w >= 32; w /= 2) { const c = document.createElement('canvas'); c.width = w; c.height = w * 0.625; screenLevels.push(c) }
  const screenTexs = [0, 1].map(() => {
    const t = new THREE.CanvasTexture(screenCv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso
    t.generateMipmaps = false; t.mipmaps = screenLevels
    return t
  })
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTexs[0], toneMapped: false, name: 'display' })
  let screenKey = '', screenPending = null
  const tools = (profile.skills || ['figma', 'code', 'guitar']).slice(0, 3).map(s => '"' + String(s).toLowerCase() + '"').join(', ')
  const code = [
    'const portfolio = {',
    '  name: "' + (profile.name || 'your name') + '",',
    '  role: "' + (profile.role || 'designer + developer') + '",',
    '  tools: [' + tools + '],',
    '  mood: "late night, espresso",',
    '};',
    '',
    '// ship it',
  ]
  const codeAll = code.join('\n')
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath() }
  function drawScreen(t) {
    if (screenPending) { screenMat.map = screenPending; screenPending = null }
    const sc = pal.screen
    const n = Math.min(Math.floor(t * 16) % (codeAll.length + 36), codeAll.length), cursor = Math.floor(t * 2) % 2 === 0
    const key = [n, cursor, sc.wall].join()
    if (key === screenKey) return
    screenKey = key
    const g = screenCv.getContext('2d'), w = 1024, h = 640
    const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, sc.wall[0]); bg.addColorStop(0.55, sc.wall[1]); bg.addColorStop(1, sc.wall[2])
    g.fillStyle = bg; g.fillRect(0, 0, w, h)
    g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0, 0, w, 30)
    g.fillStyle = '#1b1320'; rr(g, w / 2 - 70, -10, 140, 30, 12); g.fill()
    g.fillStyle = '#3a2a45'; g.font = '600 17px ui-sans-serif,system-ui,sans-serif'; g.fillText('Code    File    Edit    View', 24, 21)
    rr(g, 130, 100, 764, 400, 16); g.fillStyle = sc.term; g.fill()
    g.fillStyle = sc.bar; rr(g, 130, 100, 764, 46, 16); g.fill(); g.fillRect(130, 130, 764, 16);
    ['#ff6b9a', '#ffd166', '#7be08a'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(160 + i * 28, 123, 8, 0, 7); g.fill() })
    g.fillStyle = sc.comment; g.font = '18px ui-monospace,Menlo,Consolas,monospace'; g.fillText('portfolio.js', 440, 129)
    const shown = codeAll.slice(0, n).split('\n')
    g.font = '26px ui-monospace,Menlo,Consolas,monospace'
    shown.forEach((l, i) => {
      g.fillStyle = sc.lineNo; g.fillText(String(i + 1), 160, 200 + i * 38)
      g.fillStyle = l.startsWith('//') ? sc.comment : /"/.test(l) ? sc.string : sc.text
      g.fillText(l, 210, 200 + i * 38)
    })
    if (cursor) { const li = shown.length - 1; g.fillStyle = '#ffd166'; g.fillRect(210 + g.measureText(shown[li]).width + 3, 176 + li * 38, 13, 30) }
    for (let i = 1; i < screenLevels.length; i++) {
      const c = screenLevels[i], cg = c.getContext('2d'), from = screenLevels[i - 1]
      cg.globalAlpha = 1; cg.globalCompositeOperation = 'source-over'; cg.drawImage(from, 0, 0, c.width, c.height)
      // shrinking on a canvas dims thin light text; a second pass half a pixel over, keeping the lighter value, makes up for it
      cg.globalAlpha = 0.6; cg.globalCompositeOperation = 'lighten'; cg.drawImage(from, 0.5, 0, c.width, c.height)
    }
    screenPending = screenTexs.find((x) => x !== screenMat.map)
    screenPending.needsUpdate = true
    renderer.initTexture(screenPending)
  }
  drawScreen(0)

  function makeLaptop() {
    const g = new THREE.Group(); g.name = 'macbook_pro_m1'
    const al = M(0xb8b9bd, { metalness: 0.9, roughness: 0.32, name: 'aluminum_silver' })
    const dark = M(0x131316, { roughness: 0.5, name: 'keys_black' })
    mesh(box(0.3097, 0.0156, 0.2124), al, 'base', g, 0, 0.0078, 0)
    mesh(box(0.292, 0.0008, 0.098), dark, 'key_well', g, 0, 0.0158, -0.048)
    const keys = new THREE.InstancedMesh(box(0.0185, 0.0016, 0.0165), dark, 14 * 5)
    keys.name = 'keys'; keys.castShadow = true
    const d = new THREE.Object3D(); let k = 0
    for (let r = 0; r < 5; r++) for (let c = 0; c < 14; c++) { d.position.set(-0.1332 + c * 0.0205, 0.0168, -0.088 + r * 0.0185); d.updateMatrix(); keys.setMatrixAt(k++, d.matrix) }
    g.add(keys)
    mesh(box(0.119, 0.0006, 0.079), dark, 'trackpad_edge', g, 0, 0.0157, 0.066)
    mesh(box(0.115, 0.0008, 0.075), M(0xc2c3c7, { metalness: 0.7, roughness: 0.25, name: 'trackpad' }), 'trackpad', g, 0, 0.0159, 0.066)
    const hinge = new THREE.Group(); hinge.name = 'lid'; hinge.position.set(0, 0.0156, -0.1062); g.add(hinge)
    mesh(box(0.3097, 0.0045, 0.2124), al, 'lid_shell', hinge, 0, 0.0023, 0.1062)
    const bezel = mesh(new THREE.PlaneGeometry(0.3, 0.2), new THREE.MeshBasicMaterial({ color: 0x050507 }), 'bezel', hinge, 0, -0.0003, 0.1062); bezel.rotation.x = Math.PI / 2; bezel.castShadow = false
    const scr = mesh(new THREE.PlaneGeometry(0.286, 0.1788), screenMat, 'display', hinge, 0, -0.0006, 0.1062); scr.rotation.x = Math.PI / 2; scr.castShadow = false
    hinge.rotation.x = -110 * Math.PI / 180
    const glow = new THREE.PointLight(pal.screen.wall[1], 0.5, 1.4, 2); screenGlow = glow; glow.position.set(0, 0.16, 0.18); g.add(glow)
    return g
  }
  const LAPTOP_SCALE = 1.75
  const laptop = makeLaptop(); laptop.position.set(-0.6, TOP, 0.02); laptop.rotation.y = 0.24; laptop.scale.setScalar(LAPTOP_SCALE); laptop.userData.action = 'desktop'; scene.add(laptop)

  /* ---------- books & notebooks ---------- */
  const pageMat = M(0xf1e8d2, { roughness: 0.9, name: 'pages' })
  const gold = M(0xb68235, { metalness: 0.7, roughness: 0.35, name: 'gold_foil' })
  function book(w, h, d, color, name, opts = {}) {
    const g = new THREE.Group(); g.name = name; const t = opts.t || 0.004
    const cover = M(color, { roughness: opts.rough ?? 0.55, name: name + '_cover' })
    mesh(box(w, t, d), cover, name + '_top', g, 0, h - t / 2, 0)
    mesh(box(w, t, d), cover, name + '_bottom', g, 0, t / 2, 0)
    mesh(box(t, h, d), cover, name + '_spine', g, -w / 2 + t / 2, h / 2, 0)
    mesh(box(w - t - 0.004, h - 2 * t, d - 0.008), pageMat, name + '_pages', g, 0, h / 2, 0)
    if (opts.projectLabel) {
      const label = canvasTex(1024, 128, (ctx, width, height) => {
        ctx.fillStyle = opts.labelInk || '#f7f2ea'
        ctx.font = '700 88px ui-sans-serif,system-ui,sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(opts.projectLabel, width / 2, height / 2)
      })
      const title = mesh(new THREE.PlaneGeometry(d - 0.014, h - 0.004), new THREE.MeshBasicMaterial({ map: label, transparent: true, depthWrite: false }), name + '_project_label', g, -w / 2 - t / 2 - 0.0002, h / 2, 0)
      title.rotation.y = -Math.PI / 2
      title.castShadow = false
    }
    if (opts.foil) { mesh(box(0.0008, 0.0035, d * 0.7), gold, name + '_foil_a', g, -w / 2 - 0.0004, h * 0.72, 0); mesh(box(0.0008, 0.0035, d * 0.7), gold, name + '_foil_b', g, -w / 2 - 0.0004, h * 0.3, 0) }
    if (opts.band) {
      const bm = M(0x1a1618, { roughness: 0.7, name: 'elastic_band' }), bx = w / 2 - 0.028
      mesh(box(0.007, 0.0016, d + 0.002), bm, name + '_band_top', g, bx, h + 0.0004, 0)
      mesh(box(0.007, 0.0016, d + 0.002), bm, name + '_band_bot', g, bx, -0.0004, 0)
      mesh(box(0.007, h, 0.0016), bm, name + '_band_front', g, bx, h / 2, d / 2 + 0.0004)
      mesh(box(0.007, h, 0.0016), bm, name + '_band_back', g, bx, h / 2, -d / 2 - 0.0004)
    }
    return g
  }
  function stack(name, x, z, specs, base = TOP, targets = []) {
    const s = new THREE.Group(); s.name = name; s.position.set(x, 0, z); scene.add(s); s.scale.setScalar(1.4); s.position.y = TOP * (1 - 1.4)
    let y = base
    specs.forEach((sp, i) => { const b = book(sp.w, sp.h, sp.d, sp.c, name + '_' + (i + 1), sp); const target = targets[i]; b.position.set(sp.dx || 0, y, sp.dz || 0); b.rotation.y = Math.PI / 2 + (sp.r || 0); if (target) { b.userData.url = target.url; if (target.showCard) b.userData.projectCardId = target.id }; s.add(b); y += sp.h })
    return { g: s, top: y }
  }
  // the notebooks sit where the projects box was, mirroring the laptop across the desk's centre
  const notebookStack = stack('notebooks', 0.27, -0.12, [
    { w: 0.148, h: 0.013, d: 0.21, c: 0x1e5a3a, r: 0.1, t: 0.003, rough: 0.7 },
    { w: 0.148, h: 0.013, d: 0.21, c: 0x9be34a, r: -0.12, t: 0.003, rough: 0.7 },
    { w: 0.148, h: 0.013, d: 0.21, c: 0xfaf6ee, r: 0.04, t: 0.003, rough: 0.7, band: true },
  ])
  notebookStack.g.userData.action = 'medium'

  /* ---------- espresso cup ---------- */
  const cup = new THREE.Group(); cup.name = 'espresso'; cup.position.set(0.36, TOP, 0.26); cup.rotation.y = -0.5; cup.scale.setScalar(1.4); scene.add(cup)
  {
    const porc = M(0xf7f2ea, { roughness: 0.18, name: 'porcelain', side: THREE.DoubleSide })
    const V = (a) => a.map(p => new THREE.Vector2(p[0], p[1]))
    mesh(new THREE.LatheGeometry(V([[0, 0], [0.04, 0], [0.062, 0.007], [0.066, 0.011], [0.064, 0.0125], [0.04, 0.005], [0, 0.005]]), 48), porc, 'saucer', cup)
    mesh(new THREE.LatheGeometry(V([[0.001, 0.005], [0.018, 0.005], [0.021, 0.009], [0.032, 0.026], [0.0385, 0.062], [0.0365, 0.063], [0.0345, 0.056], [0.0325, 0.052], [0.022, 0.022], [0.001, 0.017]]), 48), porc, 'cup', cup)
    const h = mesh(new THREE.TorusGeometry(0.016, 0.0046, 10, 24, Math.PI), porc, 'cup_handle', cup, 0.0375, 0.04, 0); h.rotation.z = -Math.PI / 2
    const cr = mesh(new THREE.CircleGeometry(0.0335, 40), M(0x9a6236, { roughness: 0.4, name: 'crema' }), 'crema', cup, 0, 0.0535, 0); cr.rotation.x = -Math.PI / 2; cr.castShadow = false
    const sp = mesh(new THREE.CircleGeometry(0.017, 32), M(0x5a3418, { roughness: 0.3, name: 'coffee_dark' }), 'coffee_spot', cup, 0.006, 0.0538, -0.004); sp.rotation.x = -Math.PI / 2; sp.castShadow = false
  }
  const steamTex = canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128) })
  const steam = []
  for (let i = 0; i < 7; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, transparent: true, depthWrite: false, opacity: 0 }))
    sp.userData.p = i / 7; sp.userData.ph = i * 1.7; cup.add(sp); steam.push(sp)
  }

  /* ---------- water glass ---------- */
  // lifted a hair: a base level with the desk top flickers (z-fighting) under the lanterns
  const glassG = new THREE.Group(); glassG.name = 'water_glass'; glassG.position.set(0.02, TOP + 0.002, 0.3); glassG.scale.setScalar(1.4); scene.add(glassG)
  {
    // one open wall and water down to the base: stacked see-through discs at the bottom showed up as
    // an empty strip with stray glints under the lanterns
    const gm = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, roughness: 0.3, metalness: 0, envMapIntensity: 0.5, side: THREE.DoubleSide, depthWrite: false, name: 'glass' })
    const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.0395, 0.031, 0.11, 48, 1, true), gm)
    gl.name = 'glass_body'; gl.position.y = 0.055; gl.renderOrder = 2; glassG.add(gl)
    const rimM = new THREE.Mesh(new THREE.TorusGeometry(0.0393, 0.0009, 6, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false }))
    rimM.rotation.x = Math.PI / 2; rimM.position.y = 0.11; rimM.name = 'glass_rim'; glassG.add(rimM)
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.0378, 0.0308, 0.094, 48), new THREE.MeshPhysicalMaterial({ color: 0x6cc3ff, transparent: true, opacity: 0.6, roughness: 0.3, depthWrite: false, name: 'water' }))
    w.name = 'water'; w.position.y = 0.048; w.renderOrder = 1; glassG.add(w)
  }
  /* ---------- Ibanez-style acoustic guitar ---------- */
  function makeGuitar() {
    const g = new THREE.Group(); g.name = 'acoustic_guitar'
    const half = [[0, 0], [0.08, 0.003], [0.155, 0.03], [0.19, 0.1], [0.19, 0.17], [0.15, 0.25], [0.115, 0.31], [0.12, 0.35], [0.145, 0.4], [0.14, 0.45], [0.09, 0.485], [0.04, 0.498], [0, 0.5]]
    const loop = half.map(p => new THREE.Vector3(p[0], p[1], 0)).concat(half.slice(1, -1).reverse().map(p => new THREE.Vector3(-p[0], p[1], 0)))
    const pts = new THREE.CatmullRomCurve3(loop, true, 'centripetal').getPoints(160).map(p => new THREE.Vector2(p.x, p.y))
    const shape = new THREE.Shape(pts)
    // painted wood grain: long streaks that follow the guitar's length, so it reads as real timber
    const grain = (base, dark, light, n, ry, rx = 1) => {
      const t = canvasTex(256, 512, (c, w, h) => {
        c.fillStyle = base; c.fillRect(0, 0, w, h)
        for (let k = 0; k < n; k++) {
          const x = Math.random() * w, a = 0.06 + Math.random() * 0.16, wd = 0.6 + Math.random() * 2.4
          c.fillStyle = Math.random() < 0.6 ? dark.replace('A', a) : light.replace('A', a)
          c.beginPath(); c.moveTo(x, 0)
          for (let y = 0; y <= h; y += 32) c.lineTo(x + Math.sin(y * 0.02 + k) * 3 + (Math.random() - 0.5) * 1.2, y)
          for (let y = h; y >= 0; y -= 32) c.lineTo(x + wd + Math.sin(y * 0.02 + k) * 3, y)
          c.closePath(); c.fill()
        }
      })
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return t
    }
    const mahogany = M(0xffffff, { map: grain('#6e3f26', 'rgba(40,18,8,A)', 'rgba(150,95,60,A)', 120, 2.0, 2.6), roughness: 0.42, name: 'mahogany_dark' })
    const top = M(0xffffff, { map: grain('#b98450', 'rgba(110,65,30,A)', 'rgba(235,190,130,A)', 90, 2.0, 2.6), roughness: 0.38, name: 'mahogany_top' })
    const rosewood = M(0x2a1710, { roughness: 0.45, name: 'rosewood' })
    const neckM = M(0xffffff, { map: grain('#7a4a2c', 'rgba(45,22,10,A)', 'rgba(170,115,70,A)', 40, 1, 1), roughness: 0.45, name: 'mahogany_neck' })
    const chrome = M(0xd4d4d8, { metalness: 1, roughness: 0.22, name: 'chrome' })
    const cream = M(0xd8c9a8, { roughness: 0.5, name: 'rosette_cream' })
    const black = M(0x0b0707, { roughness: 0.2, name: 'pickguard_black' })
    const bg = new THREE.ExtrudeGeometry(shape, { depth: 0.085, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.004, bevelSegments: 3, curveSegments: 1 })
    bg.translate(0, 0, -0.0425); mesh(bg, mahogany, 'body', g)
    const tg = new THREE.ExtrudeGeometry(shape, { depth: 0.002, bevelEnabled: false, curveSegments: 1 })
    tg.scale(0.99, 0.99, 1); tg.translate(0, 0.002, 0.0485); mesh(tg, top, 'soundboard', g)
    const zf = 0.0512
    mesh(new THREE.CircleGeometry(0.056, 48), black, 'soundhole', g, 0, 0.36, zf).castShadow = false
    mesh(new THREE.RingGeometry(0.058, 0.066, 48), cream, 'rosette', g, 0, 0.36, zf + 0.0002).castShadow = false
    mesh(new THREE.RingGeometry(0.068, 0.0705, 48), rosewood, 'rosette_outer', g, 0, 0.36, zf + 0.0002).castShadow = false
    const pgS = new THREE.Shape([[0.068, 0.27], [0.115, 0.285], [0.128, 0.335], [0.118, 0.405], [0.085, 0.43], [0.068, 0.41]].map(p => new THREE.Vector2(...p)))
    mesh(new THREE.ShapeGeometry(pgS), black, 'pickguard', g, 0, 0, zf + 0.0004).castShadow = false
    mesh(box(0.15, 0.022, 0.012), rosewood, 'bridge', g, 0, 0.2, 0.0555)
    mesh(box(0.118, 0.0035, 0.0035), M(0xefe9dc, { name: 'saddle_bone' }), 'saddle', g, 0, 0.2 + 0.0052, 0.0625)
    mesh(box(0.05, 0.43, 0.0295), neckM, 'neck', g, 0, 0.675, 0.0345)
    mesh(box(0.054, 0.5, 0.006), rosewood, 'fretboard', g, 0, 0.61, 0.0525)
    const fretM = M(0xcfc9b8, { metalness: 0.9, roughness: 0.3, name: 'fret_wire' })
    for (let n = 1; n <= 19; n++) { const y = 0.86 - 0.645 * (1 - Math.pow(2, -n / 12)); mesh(box(0.054 - 0.0006 * (19 - n) * 0.3, 0.0016, 0.0012), fretM, 'fret_' + n, g, 0, y, 0.0558).castShadow = false }
    const dotM = M(0xe9e1cc, { name: 'inlay_pearl' })
    ;[3, 5, 7, 9, 15].forEach(n => { const y = 0.86 - 0.645 * (1 - Math.pow(2, -(n - 0.5) / 12)); const d = mesh(new THREE.CircleGeometry(0.0034, 14), dotM, 'inlay_' + n, g, 0, y, 0.0559); d.castShadow = false })
    ;[-0.009, 0.009].forEach((x, i) => { const y = 0.86 - 0.645 * (1 - Math.pow(2, -11.5 / 12)); mesh(new THREE.CircleGeometry(0.0034, 14), dotM, 'inlay_12_' + i, g, x, y, 0.0559).castShadow = false })
    mesh(box(0.046, 0.004, 0.007), M(0xefe9dc, { name: 'nut_bone' }), 'nut', g, 0, 0.862, 0.0555)
    const head = mesh(box(0.062, 0.13, 0.016), neckM, 'headstock', g, 0, 0.927, 0.04); head.rotation.x = 0.03
    mesh(box(0.058, 0.126, 0.002), rosewood, 'headstock_face', g, 0, 0.927, 0.0494)
    ;[0.89, 0.93, 0.97].forEach((y) => [-1, 1].forEach(s => {
      const p = mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.03, 10), chrome, 'tuner_post', g, s * 0.04, y, 0.04); p.rotation.z = Math.PI / 2
      mesh(box(0.014, 0.011, 0.006), M(0xe8e2d2, { roughness: 0.4, name: 'tuner_button' }), 'tuner_button', g, s * 0.057, y, 0.04)
      mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.004, 12), chrome, 'tuner_bush', g, 0, y, 0.0505).rotation.x = Math.PI / 2
    }))
    const sm = M(0xd9d9dc, { metalness: 1, roughness: 0.3, name: 'string_steel' })
    for (let i = 0; i < 6; i++) {
      const a = new THREE.Vector3(-0.0175 + i * 0.007, 0.862, 0.0585), b = new THREE.Vector3(-0.0525 + i * 0.0105, 0.2052, 0.0645)
      strand(a, b, i < 3 ? 0.0004 : 0.0007, sm, 'string_' + (i + 1), g).castShadow = false
    }
    for (let i = 0; i < 6; i++) mesh(new THREE.SphereGeometry(0.0025, 10, 8), M(0xf3eee2, { name: 'bridge_pin' }), 'bridge_pin', g, -0.0525 + i * 0.0105, 0.19, 0.0625).castShadow = false
    return g
  }
  const guitar = makeGuitar(); guitar.position.set(0.78, 0, -0.3); guitar.rotation.set(-0.1, 0, -0.1)
  if (links.track) guitar.userData.action = 'music'
  scene.add(guitar)

  /* ---------- room dressing: cork noticeboard, green bench, red stool ---------- */
  const stickies = []
  const dragListeners = []
  let hovered = null
  // materials painted the wall's colour (the nightstand): they follow it through looks and day / night
  const wallToned = []
  const wallTone = (mat, shade) => { mat.userData.shade = shade; wallToned.push(mat); return mat }
  {
    const bd = new THREE.Group(); bd.name = 'cork_board'; bd.position.set(-1.2, 1.38, -0.445); bd.rotation.z = 0.04; scene.add(bd)
    mesh(box(0.62, 0.5, 0.02), M(0xf6efe0, { name: 'board_mat' }), 'board_frame', bd, 0, 0, 0.01)
    // cork: warm tan base with fine dark and light granules, slightly darker toward the frame
    const boardTexture = canvasTex(1024, 800, (g, w, h) => {
      g.fillStyle = '#c69a66'; g.fillRect(0, 0, w, h)
      const tones = ['#8f6638', '#a87c48', '#b98c56', '#d8b07c', '#e4c090', '#7a5630']
      for (let i = 0; i < 14000; i++) {
        const big = Math.random() < 0.12
        g.globalAlpha = big ? 0.35 : 0.55
        g.fillStyle = tones[Math.random() * tones.length | 0]
        g.beginPath()
        g.ellipse(Math.random() * w, Math.random() * h, big ? 3 + Math.random() * 5 : 0.8 + Math.random() * 2.2, big ? 2 + Math.random() * 3 : 0.8 + Math.random() * 1.8, Math.random() * Math.PI, 0, 7)
        g.fill()
      }
      g.globalAlpha = 1
      const shade = g.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, w * 0.72)
      shade.addColorStop(0, 'rgba(60,35,10,0)'); shade.addColorStop(1, 'rgba(60,35,10,.22)')
      g.fillStyle = shade; g.fillRect(0, 0, w, h)
    })
    const zp = mesh(new THREE.PlaneGeometry(0.56, 0.44), new THREE.MeshStandardMaterial({ map: boardTexture, roughness: 0.95, name: 'cork_noticeboard' }), 'cork_noticeboard', bd, 0, 0, 0.0205); zp.castShadow = false
    bd.scale.setScalar(1.2)
    const stickyDefs = [
      ['in', 'LinkedIn', links.linkedin, 'stickyA', -0.1, 0.02],
      ['</>', 'GitHub', links.github, 'stickyB', 0.1, -0.02],
    ].filter(([, , url]) => url)
    stickyDefs.forEach(([glyph, label, url, key, x, r]) => {
      const col = () => '#' + lookTarget.objects[key].getHexString()
      // 512px and heavy type: on a phone the note is only a few dozen px wide
      const tex = canvasTex(512, 512, (g, w, h) => {
        g.fillStyle = col(); g.fillRect(0, 0, w, h)
        g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(0, 0, w, 40)
        g.fillStyle = '#2a1e33'; g.beginPath(); g.arc(w / 2, 175, 112, 0, 7); g.fill()
        g.fillStyle = '#fff'; g.font = '700 ' + (glyph.length > 2 ? 92 : 120) + 'px "Cormorant Garamond",Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(glyph, w / 2, 182)
        g.fillStyle = '#2a1e33'; g.font = '700 124px Caveat,"Bradley Hand",cursive'; g.fillText(label, w / 2, 378)
        g.font = '700 54px Caveat,"Bradley Hand",cursive'; g.fillStyle = 'rgba(42,30,51,.8)'; g.fillText('open ↗', w / 2, 466)
      })
      const n = mesh(box(0.165, 0.2, 0.004), null, 'sticky_' + label, bd, x, 0.0, 0.024)
      const edge = tone(M(0xffffff, { roughness: 0.85, name: 'sticky_edge_' + label }), key)
      n.material = [edge, edge, edge, edge, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, name: 'sticky_' + label }), edge]
      redrawOnLook.push(tex)
      n.rotation.z = r; n.userData = { url, r, h: 0, x, size: 1, label, focus: 'board' }; stickies.push(n)
    })
    const bench = new THREE.Group(); bench.name = 'green_bench'; bench.position.set(-1.42, 0, -0.27); scene.add(bench)
    mesh(box(0.6, 0.28, 0.32), wallTone(M(0xffffff, { roughness: 0.55, name: 'bench_body' }), 1), 'bench_body', bench, 0, 0.14, 0)
    ;[-0.15, 0.15].forEach((x, i) => mesh(box(0.26, 0.18, 0.01), wallTone(M(0xffffff, { roughness: 0.5, name: 'bench_drawer' }), 0.96), 'bench_drawer_' + i, bench, x, 0.14, 0.165))
    mesh(box(0.64, 0.025, 0.34), M(0xd9a35f, { roughness: 0.5, name: 'bench_top' }), 'bench_top', bench, 0, 0.2925, 0)
    mesh(new THREE.CylinderGeometry(0.035, 0.028, 0.06, 20), M(0xb5654a, { roughness: 0.85, name: 'plant_pot' }), 'plant_pot', bench, 0.14, 0.335, 0)
    const leafMats = [M(0x4d8a3c, { roughness: 0.7, name: 'plant_leaf' }), M(0x6a9e47, { roughness: 0.7, name: 'plant_leaf_light' })]
    for (let i = 0; i < 9; i++) {
      const ang = (i / 9) * Math.PI * 2, tilt = 0.55 + (i % 3) * 0.2, r = 0.012 + (i % 2) * 0.006
      const leaf = mesh(new THREE.SphereGeometry(0.018, 10, 8), leafMats[i % 2], 'leaf_' + i, bench, 0.14 + Math.cos(ang) * r, 0.4 + (i % 3) * 0.008, Math.sin(ang) * r)
      leaf.scale.set(1, 2.4, 0.3); leaf.rotation.set(Math.sin(ang) * tilt, 0, -Math.cos(ang) * tilt)
    }
    const stool = new THREE.Group(); stool.name = 'terracotta_stool'; stool.position.set(0.32, 0, 0.78); scene.add(stool)
    const red = tone(M(0xffffff, { roughness: 0.85, envMapIntensity: 0.3, name: 'stool_paint' }), 'stool'), chr = M(0xd4d4d8, { metalness: 1, roughness: 0.2, name: 'stool_chrome' })
    mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.05, 36), red, 'stool_seat', stool, 0, 0.5, 0)
    mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.48, 12), chr, 'stool_stem', stool, 0, 0.25, 0)
    mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.02, 36), red, 'stool_base', stool, 0, 0.01, 0)
  }

  /* ---------- couch ---------- */
  function rbox(w, h, d, r, mat, name, parent, x, y, z) {
    const b = Math.min(r * 0.6, 0.03), W = w - 2 * b, H = h - 2 * b, rs = Math.max(r - b, 0.005), x0 = -W / 2, y0 = -H / 2, s = new THREE.Shape()
    s.moveTo(x0 + rs, y0); s.lineTo(x0 + W - rs, y0); s.quadraticCurveTo(x0 + W, y0, x0 + W, y0 + rs); s.lineTo(x0 + W, y0 + H - rs); s.quadraticCurveTo(x0 + W, y0 + H, x0 + W - rs, y0 + H)
    s.lineTo(x0 + rs, y0 + H); s.quadraticCurveTo(x0, y0 + H, x0, y0 + H - rs); s.lineTo(x0, y0 + rs); s.quadraticCurveTo(x0, y0, x0 + rs, y0)
    const geo = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 4, curveSegments: 6 })
    geo.translate(0, 0, -(d - 2 * b) / 2); return mesh(geo, mat, name, parent, x, y, z)
  }
  const couch = new THREE.Group(); couch.name = 'couch'; couch.position.set(1.25, 0, 0.35); couch.rotation.y = -Math.PI / 2; scene.add(couch)
  {
    const cord = (key, name) => {
      const base = '#ececec', hi = '#ffffff', lo = '#c4c4c4'
      const t = canvasTex(64, 64, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 8) { const gr = g.createLinearGradient(x, 0, x + 8, 0); gr.addColorStop(0, lo); gr.addColorStop(0.5, hi); gr.addColorStop(1, lo); g.fillStyle = gr; g.fillRect(x, 0, 8, h) } g.fillStyle = 'rgba(0,0,0,.05)'; for (let i = 0; i < 400; i++) g.fillRect(Math.random() * w, Math.random() * h, 1, 1) })
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(21, 21); t.anisotropy = aniso
      return tone(new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 2.2, roughness: 1, name }), key)
    }
    const fab = cord('couch', 'couch_corduroy'), cush = cord('couchCushion', 'couch_cushion_corduroy')
    rbox(1.1, 0.2, 0.78, 0.04, fab, 'couch_base', couch, 0, 0.14, 0)
    rbox(0.39, 0.17, 0.64, 0.07, cush, 'seat_cushion_l', couch, -0.195, 0.325, 0.06)
    rbox(0.39, 0.17, 0.64, 0.07, cush, 'seat_cushion_r', couch, 0.195, 0.325, 0.06)
    ;[-0.255, 0.255].forEach((x, i) => { const b = rbox(0.5, 0.36, 0.14, 0.08, cush, 'back_cushion_' + i, couch, x, 0.55, -0.18); b.rotation.x = -0.18 })
    const bolster = mesh(new THREE.CapsuleGeometry(0.06, 0.2, 8, 16), tone(M(0xffffff, { roughness: 0.95, name: 'bolster' }), 'pillowSoft'), 'bolster', couch, 0.36, 0.5, 0.0); bolster.rotation.set(Math.PI / 2, 0, 0.1)
    const p3 = rbox(0.24, 0.24, 0.09, 0.05, tone(M(0xffffff, { roughness: 0.95, name: 'pillow_soft' }), 'pillowSoft'), 'pillow_cream', couch, -0.38, 0.5, 0.0); p3.rotation.set(-0.15, 0.35, 0.1)
    const knit = canvasTex(256, 256, (g, w, h) => { g.fillStyle = pal.throwBase; g.fillRect(0, 0, w, h); g.fillStyle = pal.throwStripe; for (let y = 0; y < h; y += 64) g.fillRect(0, y + 8, w, 20); g.strokeStyle = 'rgba(150,110,80,.25)'; g.lineWidth = 2; for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4, y + 8); g.lineTo(x + 8, y); g.stroke() } })
    const throwM = new THREE.MeshStandardMaterial({ map: knit, roughness: 1, name: 'knit_throw' })
    redrawOnLook.push(knit)
    const th1 = rbox(0.42, 0.035, 0.62, 0.02, throwM, 'throw_seat', couch, 0.2, 0.425, 0.1); th1.rotation.z = 0.05
    const th2 = rbox(0.04, 0.3, 0.55, 0.02, throwM, 'throw_drape', couch, 0.405, 0.3, 0.1); th2.rotation.z = 0.05
    rbox(1.1, 0.52, 0.2, 0.07, fab, 'couch_back', couch, 0, 0.5, -0.29)
    rbox(0.16, 0.36, 0.78, 0.06, fab, 'arm_l', couch, -0.47, 0.38, 0)
    rbox(0.16, 0.36, 0.78, 0.06, fab, 'arm_r', couch, 0.47, 0.38, 0)
    const p1 = rbox(0.27, 0.27, 0.09, 0.04, tone(M(0xffffff, { roughness: 0.9, name: 'pillow_a' }), 'pillowA'), 'pillow_lime', couch, -0.22, 0.52, -0.13); p1.rotation.set(-0.25, 0.1, 0.2)
    const p2 = rbox(0.27, 0.27, 0.09, 0.04, tone(M(0xffffff, { roughness: 0.9, name: 'pillow_b' }), 'pillowB'), 'pillow_pink', couch, 0.2, 0.5, -0.13); p2.rotation.set(-0.25, -0.12, -0.15)
    const ft = M(0x2a1a12, { roughness: 0.6, name: 'couch_feet' })
    ;[-1, 1].forEach(sx => [-1, 1].forEach(sz => mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.05, 12), ft, 'couch_foot', couch, sx * 0.48, 0.025, sz * 0.33)))
  }

  /* ---------- paper lanterns (the two ceiling lights), coloured by the look ---------- */
  const lanterns = [], lamps = []
  // cords run all the way up to the top of the walls (3.6) so they never end in mid-air
  // on tall phone screens; the shade still hangs at `hang - drop`
  const CORD_TOP = 3.6
  function lantern(x, z, hang, shadeDrop, color, name) {
    const drop = shadeDrop + (CORD_TOP - hang)
    const pivot = new THREE.Group(); pivot.name = name; pivot.position.set(x, CORD_TOP, z); scene.add(pivot)
    const mat = M(color, { emissive: color, emissiveIntensity: 0.2, roughness: 0.9, name: name + '_paper' })
    mat.userData.dayGlow = 0.2
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 32, 20), mat); ball.scale.y = 0.92; ball.position.y = -drop; ball.name = name + '_shade'; ball.castShadow = true; pivot.add(ball)
    // clicking a lantern flips the lights, like the wall switch
    ball.userData.action = 'night'
    const rib = M(new THREE.Color(color).multiplyScalar(0.45), { roughness: 0.8, name: name + '_rib' })
    ;[-0.07, -0.035, 0, 0.035, 0.07].forEach((dy, i) => { const r = Math.sqrt(0.11 * 0.11 - dy * dy) + 0.0012; const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0016, 6, 48), rib); t.rotation.x = Math.PI / 2; t.position.y = -drop + dy * 0.92; t.name = name + '_ring_' + i; pivot.add(t) })
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.0013, 0.0013, drop, 6), M(0x2a2024, { name: 'cord' })); cord.position.y = -drop / 2; pivot.add(cord)
    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.018, 24), M(0xf3eeee, { roughness: 0.5, name: 'ceiling_canopy' })); canopy.position.set(x, CORD_TOP - 0.009, z); canopy.name = name + '_canopy'; scene.add(canopy)
    const l = new THREE.PointLight(color, 0, 3.5, 2); l.position.y = -drop; l.visible = false; pivot.add(l)
    // paper, ribs and light ease toward the look's colour (see tick)
    lamps.push({ mats: [mat], l, rib, color: new THREE.Color(color), target: new THREE.Color(color) })
    // longer pendulum: scale the sway angle down so the shade moves as much as before
    lanterns.push({ pivot, ball, canopy, ph: Math.random() * 6, sway: shadeDrop / drop })
  }
  {
    const [left, right] = lookById(look).room.lanterns
    lantern(-0.45, -0.05, 2.15, 0.55, left, 'lantern_left')
    lantern(0.85, -0.02, 2.08, 0.5, right, 'lantern_right')
  }

  /* ---------- window onto the magic garden (day + night painters) ---------- */
  const mixHex = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()
  function drawGarden(g, top, isNight) {
    const W = 1024, H = 512; let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647
    const ell = (x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill() }
    const hill = (base, amp, f1, f2, ph, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 8) g.lineTo(x, base + amp * Math.sin(x / f1 + ph) + amp * 0.45 * Math.sin(x / f2 + ph * 2)); g.lineTo(W, H); g.fill() }
    const skyTop = isNight ? '#121230' : top
    function back() {
      const sk = g.createLinearGradient(0, 0, 0, H * 0.7)
      sk.addColorStop(0, skyTop); sk.addColorStop(1, isNight ? '#2c2c58' : mixHex(top, '#ffffff', 0.7))
      g.fillStyle = sk; g.fillRect(0, 0, W, H)
      if (isNight) {
        const moon = g.createRadialGradient(160, 90, 6, 160, 90, 120)
        moon.addColorStop(0, 'rgba(245,240,210,.95)'); moon.addColorStop(0.25, 'rgba(245,240,210,.5)'); moon.addColorStop(1, 'rgba(245,240,210,0)')
        g.fillStyle = moon; g.fillRect(0, 0, W, H)
        ell(160, 90, 34, 34, '#f5f0d2')
        g.fillStyle = 'rgba(200,190,160,.35)'; ell(150, 82, 8, 7, 'rgba(200,190,160,.35)'); ell(172, 98, 5, 5, 'rgba(200,190,160,.3)')
        for (let i = 0; i < 40; i++) { const sx = rnd() * W, sy = rnd() * H * 0.45, r = 1 + rnd() * 1.8; g.fillStyle = 'rgba(255,255,255,' + (0.4 + rnd() * 0.5) + ')'; g.fillRect(sx, sy, r * 2, r * 0.8); g.fillRect(sx + r * 0.6, sy - r * 0.6, r * 0.8, r * 2) }
        [[140, 70, 1], [470, 50, 0.8], [760, 105, 1.1], [980, 40, 0.7]].forEach(([x, y, k]) => { [[0, 0, 50], [45, -12, 42], [90, 2, 46], [-42, 8, 36], [130, 12, 32]].forEach(([dx, dy, r]) => ell(x + dx * k, y + dy * k, r * k, r * 0.62 * k, 'rgba(120,130,175,.45)')) })
      } else {
        const sun = g.createRadialGradient(900, 70, 4, 900, 70, 140)
        sun.addColorStop(0, 'rgba(255,250,200,.95)'); sun.addColorStop(1, 'rgba(255,250,200,0)')
        g.fillStyle = sun; g.fillRect(0, 0, W, H);
        [[140, 70, 1], [470, 50, 0.8], [760, 105, 1.1], [980, 40, 0.7]].forEach(([x, y, k]) => { [[0, 0, 50], [45, -12, 42], [90, 2, 46], [-42, 8, 36], [130, 12, 32]].forEach(([dx, dy, r]) => ell(x + dx * k, y + dy * k, r * k, r * 0.62 * k, 'rgba(255,255,255,.92)')) })
      }
      hill(300, 22, 150, 57, 1, isNight ? '#2f6b45' : '#a8dcae')
      const castleBody = isNight ? '#8a5a78' : '#f4b9de'
      const castleRoof = isNight ? '#4a2a70' : '#9d6ddb'
      const castleWin = isNight ? '#ffd97a' : '#8a5a2c'
      g.fillStyle = castleBody
      g.fillRect(588, 232, 64, 62); g.fillRect(568, 196, 24, 98); g.fillRect(648, 196, 24, 98); g.fillRect(606, 160, 28, 80)
      g.fillStyle = castleRoof
      ;[[580, 196, 30, 44], [660, 196, 30, 44], [620, 160, 34, 56], [620, 232, 70, 26]].forEach(([x, y, w, h]) => { g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x, y - h); g.lineTo(x + w / 2, y); g.fill() })
      g.fillStyle = castleWin
      ;[[580, 215], [660, 215], [620, 185], [606, 262], [634, 262]].forEach(([x, y]) => g.fillRect(x - 3, y, 6, 12))
      if (isNight) { g.fillStyle = 'rgba(255,217,122,.35)'; [[580, 221], [660, 221], [620, 191]].forEach(([x, y]) => ell(x, y, 14, 14, 'rgba(255,217,122,.3)')) }
      hill(335, 18, 120, 41, 3, isNight ? '#255538' : '#7fcb7f')
    }
    back()
    if (!isNight) {
      ['#ff6b8b', '#ffb04d', '#ffe35a', '#7bdc6e', '#5ab8ff', '#9a7bff'].forEach((c, i) => { g.strokeStyle = c; g.globalAlpha = 0.55; g.lineWidth = 11; g.beginPath(); g.arc(300, 400, 215 - i * 11, Math.PI * 1.06, Math.PI * 1.94); g.stroke() })
      g.globalAlpha = 1
    }
    const stone = isNight ? '#6a6a80' : '#bcbcc8'
    const mortar = isNight ? 'rgba(40,40,60,.55)' : 'rgba(110,110,130,.55)'
    g.fillStyle = stone; g.fillRect(420, 240, W - 420, 120)
    g.strokeStyle = mortar; g.lineWidth = 2
    for (let r = 0; r < 6; r++) { const y = 240 + r * 20; g.beginPath(); g.moveTo(420, y); g.lineTo(W, y); g.stroke(); for (let x = 420 + (r % 2) * 30; x < W; x += 60) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 20); g.stroke() } }
    g.save(); g.beginPath(); g.moveTo(650, 362); g.lineTo(650, 300); g.arc(715, 300, 65, Math.PI, 0); g.lineTo(780, 362); g.closePath(); g.clip(); back(); g.restore()
    g.strokeStyle = isNight ? '#9a98b0' : '#e4e2ec'; g.lineWidth = 9; g.beginPath(); g.moveTo(650, 362); g.lineTo(650, 300); g.arc(715, 300, 65, Math.PI, 0); g.lineTo(780, 362); g.stroke()
    const hedgeCols = isNight ? ['#2a4a3a', '#243f32', '#1e3428', '#2a4a3a'] : ['#ff5fae', '#ff8fc8', '#e0338a', '#ffb3d9']
    for (let x = 430; x < W; x += 15) { const c = hedgeCols[(x / 15 | 0) % 4]; ell(x, 236 + Math.sin(x) * 4, 11, 9, c); ell(x + 6, 244, 6, 5, isNight ? '#1e4a2a' : '#4aa84a') }
    const gr = g.createLinearGradient(0, 340, 0, H)
    gr.addColorStop(0, isNight ? '#1d4a2a' : '#6bcb62'); gr.addColorStop(1, isNight ? '#123018' : '#3da64a')
    g.fillStyle = gr; g.fillRect(0, 352, W, H)
    hill(372, 12, 90, 33, 5, isNight ? '#1a3f24' : '#58bd57'); g.fillStyle = gr; g.fillRect(0, 440, W, H)
    g.fillStyle = isNight ? '#8a8478' : '#ddd5c3'; g.beginPath(); g.moveTo(690, 362); g.lineTo(742, 362); g.lineTo(800, 440); g.lineTo(630, 440); g.fill()
    g.strokeStyle = isNight ? 'rgba(60,55,45,.5)' : 'rgba(140,130,110,.5)'; g.lineWidth = 2; for (let y = 372; y < 440; y += 14) { g.beginPath(); g.moveTo(660 + (y - 362) * -0.35 + 40, y); g.lineTo(770 + (y - 362) * 0.4 - 40, y); g.stroke() }
    g.strokeStyle = isNight ? '#1d3f6b' : '#4aa7ea'; g.lineWidth = 54; g.lineCap = 'round'; g.beginPath(); g.moveTo(-20, 462); g.bezierCurveTo(250, 420, 450, 505, 700, 462); g.bezierCurveTo(850, 440, 950, 455, 1050, 462); g.stroke()
    g.strokeStyle = isNight ? 'rgba(190,210,255,.35)' : 'rgba(255,255,255,.5)'; g.lineWidth = 3; for (let i = 0; i < 16; i++) { const x = rnd() * W, y = 450 + rnd() * 30; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 28, y + 2); g.stroke() }
    g.strokeStyle = isNight ? '#3a2810' : '#8a5a2e'; g.lineWidth = 16; g.lineCap = 'butt'; g.beginPath(); g.moveTo(640, 468); g.quadraticCurveTo(715, 408, 790, 468); g.stroke()
    g.strokeStyle = isNight ? '#5a3a18' : '#a8713f'; g.lineWidth = 4; g.beginPath(); g.moveTo(646, 452); g.quadraticCurveTo(715, 390, 784, 452); g.stroke()
    g.fillStyle = isNight ? '#3a2410' : '#7b4e2a'; g.beginPath(); g.moveTo(135, 460); g.quadraticCurveTo(168, 380, 150, 200); g.lineTo(240, 200); g.quadraticCurveTo(225, 380, 262, 460); g.fill()
    g.fillStyle = isNight ? '#4a2e14' : '#a86a3a'; g.beginPath(); g.moveTo(172, 440); g.lineTo(172, 385); g.arc(197, 385, 25, Math.PI, 0); g.lineTo(222, 440); g.fill()
    g.strokeStyle = isNight ? '#1e1208' : '#4d2f17'; g.lineWidth = 4; g.stroke(); ell(197, 330, 12, 12, isNight ? '#8a7a58' : '#f6e7c8')
    const willowCols = isNight ? ['#1e4a28', '#245530', '#2a5f38', '#183a20'] : ['#3f9a47', '#4fae4f', '#5cbd55', '#2f8a3f']
    willowCols.forEach((c) => { for (let k = 0; k < 7; k++) ell(40 + rnd() * 320, 60 + rnd() * 110, 70 + rnd() * 40, 34 + rnd() * 20, c) })
    const strandCols = isNight ? ['#183a20', '#1e4a28', '#245530', '#2a5f38'] : ['#2f8a3f', '#3f9a47', '#56b652', '#6fcb64']
    for (let i = 0; i < 170; i++) {
      const x = 10 + rnd() * 380, y = 80 + rnd() * 60, len = 120 + rnd() * 210, sw = (rnd() - 0.5) * 26
      g.strokeStyle = strandCols[i % 4]; g.lineWidth = 2.5 + rnd() * 3; g.globalAlpha = 0.9
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + sw, y + len * 0.5, x + sw * 0.6, y + len); g.stroke()
      if (i % 9 === 0 && !isNight) { g.globalAlpha = 1; ell(x + sw * 0.6, y + len, 5, 9, '#ffffff') }
      if (i % 14 === 0 && isNight) { g.globalAlpha = 1; ell(x + sw * 0.6, y + len, 4, 6, 'rgba(190,255,170,.8)') }
    }
    g.globalAlpha = 1
    const flower = (x, y, r, pc, cc) => { for (let p = 0; p < 9; p++) { const a = p * Math.PI * 2 / 9; ell(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.42, r * 0.24, pc) } ell(x, y, r * 0.3, r * 0.3, cc) }
    const petalA = isNight ? '#8a3a62' : '#ff6fb2'
    const petalB = isNight ? '#7a3058' : '#ff4f9a'
    const center = isNight ? '#8a5a20' : '#ff9a2e'
    ;[[840, 400, 30], [930, 380, 38], [985, 430, 26], [870, 462, 22], [40, 470, 26], [320, 486, 20], [520, 490, 24], [450, 410, 16], [1000, 322, 22]].forEach(([x, y, r], i) => flower(x, y, r, i % 2 ? petalA : petalB, center))
    const dotCols = isNight ? ['#8a5a20', '#8a7020', '#c8c0a0', '#8a4a68'] : ['#ff9a2e', '#ffd23f', '#ffffff', '#ff7ac0']
    for (let i = 0; i < 90; i++) { const x = rnd() * W, y = 390 + rnd() * 120; if (y > 440 && y < 490 && x < 700) continue; ell(x, y, 4, 4, dotCols[i % 4]) }
    if (isNight) { g.fillStyle = 'rgba(255,235,160,.9)'; for (let i = 0; i < 18; i++) { const x = rnd() * W, y = 360 + rnd() * 140; ell(x, y, 2.5, 2.5, 'rgba(255,235,160,.9)') } }
    else { g.fillStyle = '#fff'; for (let i = 0; i < 26; i++) { const x = rnd() * W, y = rnd() * 330, r = 3 + rnd() * 4; g.fillRect(x - r, y - 1, r * 2, 2); g.fillRect(x - 1, y - r, 2, r * 2) } }
  }
  const gardenCv = document.createElement('canvas'); gardenCv.width = 1024; gardenCv.height = 512
  const gardenCtx = gardenCv.getContext('2d')
  drawGarden(gardenCtx, TW.sky, night)
  const gardenTexP = new THREE.CanvasTexture(gardenCv); gardenTexP.colorSpace = THREE.SRGBColorSpace; gardenTexP.anisotropy = aniso
  const gardenMat = new THREE.MeshBasicMaterial({ map: gardenTexP, toneMapped: false, name: 'magic_garden' })
  let windowLight
  {
    const win = new THREE.Group(); win.name = 'window'; scene.add(win)
    const W = 1.5, H = 0.75, cx = 0.42, cy = 1.16, wz = -0.447
    const garden = mesh(new THREE.PlaneGeometry(W, H), gardenMat, 'garden_view', win, cx, cy, wz); garden.castShadow = garden.receiveShadow = false
    const frame = M(0xf6eee2, { roughness: 0.5, name: 'window_frame_cream' }), t = 0.04, d = 0.05
    mesh(box(W + 2 * t, t, d), frame, 'frame_top', win, cx, cy + H / 2 + t / 2, wz + d / 2)
    mesh(box(W + 2 * t, t, d), frame, 'frame_bottom', win, cx, cy - H / 2 - t / 2, wz + d / 2)
    mesh(box(t, H, d), frame, 'frame_left', win, cx - W / 2 - t / 2, cy, wz + d / 2)
    mesh(box(t, H, d), frame, 'frame_right', win, cx + W / 2 + t / 2, cy, wz + d / 2)
    mesh(box(0.014, H, 0.03), frame, 'mullion_v', win, cx, cy, wz + 0.02)
    mesh(box(W, 0.014, 0.03), frame, 'mullion_h', win, cx, cy, wz + 0.02)
    mesh(box(W + 0.16, 0.025, 0.1), frame, 'sill', win, cx, cy - H / 2 - t - 0.012, wz + 0.05)
    const hl = canvasTex(256, 128, (g, w, h) => { const l = g.createLinearGradient(0, h, w, 0); l.addColorStop(0.25, 'rgba(255,255,255,0)'); l.addColorStop(0.4, 'rgba(255,255,255,.35)'); l.addColorStop(0.5, 'rgba(255,255,255,0)'); l.addColorStop(0.62, 'rgba(255,255,255,.22)'); l.addColorStop(0.7, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, w, h) })
    const gl = mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: hl, transparent: true, depthWrite: false, toneMapped: false, name: 'window_glass' }), 'window_glass', win, cx, cy, wz + 0.03); gl.castShadow = gl.receiveShadow = false
    windowLight = new THREE.PointLight(0xfff0d0, 0.9, 3.2, 2); windowLight.position.set(cx, cy, -0.1); scene.add(windowLight)
  }

  /* wall pieces that block the sun everywhere except the window opening */
  {
    const occ = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, name: 'sun_occluder' })
    const cx = 0.42, cy = 1.16, hw = 0.79, hh = 0.415, z = -0.43
    const piece = (x0, x1, y0, y1) => { const m = new THREE.Mesh(box(x1 - x0, y1 - y0, 0.02), occ); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z); m.castShadow = true; m.name = 'sun_occluder'; scene.add(m) }
    piece(-5, 5, 0, cy - hh); piece(-5, 5, cy + hh, 3.6); piece(-5, cx - hw, cy - hh, cy + hh); piece(cx + hw, 5, cy - hh, cy + hh)
  }

  /* ---------- light switch (day / night) ---------- */
  const switchG = new THREE.Group(); switchG.name = 'light_switch'; switchG.position.set(1.42, 1.05, -0.44); switchG.userData.action = 'night'; scene.add(switchG)
  mesh(box(0.075, 0.115, 0.012), M(0xf2ece0, { roughness: 0.5, name: 'switch_plate' }), 'switch_plate', switchG, 0, 0, 0.006)
  mesh(box(0.055, 0.09, 0.004), M(0xe2dac8, { roughness: 0.6, name: 'switch_inset' }), 'switch_inset', switchG, 0, 0, 0.011)
  const switchNub = mesh(box(0.03, 0.042, 0.016), M(0xfaf6ee, { roughness: 0.35, name: 'switch_nub' }), 'switch_nub', switchG, 0, night ? -0.02 : 0.02, 0.016)

  /* ---------- camera, resize, loop ---------- */
  // the camera eases from `view` toward `goal`; goal is the room overview or a focused spot
  const view = { look: new THREE.Vector3(0.0, 0.8, 0.1), eye: new THREE.Vector3(0.0, 1.35, 2.6) }
  const goal = { look: view.look.clone(), eye: view.eye.clone() }
  let focused = null
  // distance from which a (halfW × halfH) area fills the screen
  const fitDist = (halfW, halfH) => {
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    return Math.max(halfW / (tan * camera.aspect), halfH / tan)
  }
  const focusSpot = (key) => {
    if (key === 'board') {
      const bd = stickies.find((n) => n.userData.focus === 'board')?.parent
      return bd && { at: bd.localToWorld(new THREE.Vector3(0, 0, 0.03)), halfW: 0.44, halfH: 0.36, rise: 0.06 }
    }
    return null
  }
  // phones and other portrait screens get their own arrangement: the wide room would have to shrink
  // into a thin strip, so the board hangs beside the window above the laptop, the guitar and lanterns move in, and the couch leaves
  let portraitLayout = null
  function arrange(portrait) {
    if (portraitLayout === portrait) return
    portraitLayout = portrait
    if (portrait && focused) setFocus(null)
    const board = scene.getObjectByName('cork_board')
    board.position.set(portrait ? -0.735 : -1.2, portrait ? 1.52 : 1.38, -0.445)
    board.scale.setScalar(portrait ? 0.94 : 1.2)
    // the smaller board keeps notes big enough for a finger
    stickies.forEach((n) => {
      n.userData.size = portrait ? 1.3 : 1
      n.position.x = n.userData.x * (portrait ? 1.22 : 1)
    })
    board.updateWorldMatrix(true, true)
    couch.visible = !portrait
    guitar.position.x = portrait ? 0.74 : 0.78
    scene.getObjectByName('terracotta_stool').position.x = portrait ? -0.2 : 0.32
    const spots = portrait ? [[-0.72, 1.0], [0.72, 0.93]] : [[-0.45, 0], [0.85, 0]]
    lanterns.forEach(({ pivot, canopy }, i) => {
      const [x, lift] = spots[i]
      // the extra cord disappears behind the ceiling
      pivot.position.x = canopy.position.x = x
      pivot.position.y = CORD_TOP + lift
    })
  }
  function updateGoal() {
    const spot = focused && focusSpot(focused)
    if (spot) {
      const d = fitDist(spot.halfW, spot.halfH)
      goal.look.copy(spot.at)
      goal.eye.set(spot.at.x, spot.at.y + spot.rise, spot.at.z + d)
      return
    }
    if (camera.aspect < 1) {
      goal.look.set(0, 1.3, 0.1)
      goal.eye.set(0, 1.5, 0.1 + fitDist(0.98, 1.4))
      return
    }
    goal.look.set(0, 0.8, 0.1)
    goal.eye.set(0, 1.35, Math.max(1.9, fitDist(1.45, 0.55)))
  }
  function setFocus(key) {
    if (focused === key) return
    focused = key
    updateGoal()
    if (onFocusChange) onFocusChange(!!key)
  }
  let firstResize = true

  // where each lantern's lower rim sits on screen, for the light rays drawn over the canvas (LanternRays.jsx)
  const rimP = new THREE.Vector3()
  let lightsSent = ''
  function reportLights() {
    if (!onLights) return
    const r = canvas.getBoundingClientRect()
    const spots = lanterns.map(({ ball }) => {
      ball.getWorldPosition(rimP); rimP.y -= 0.085; rimP.project(camera)
      return { x: (rimP.x + 1) / 2 * r.width + r.left, y: (1 - rimP.y) / 2 * r.height + r.top }
    })
    const on = Math.round(nightK * 50) / 50
    const key = on + spots.map(p => Math.round(p.x) + ',' + Math.round(p.y)).join(';')
    if (key === lightsSent) return
    lightsSent = key
    onLights({ on, spots })
  }
  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight
    // phone screens are denser than 2x; capping there looked soft
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, w < 640 ? 3 : 2))
    renderer.setSize(w, h, false)
    camera.aspect = w / h; camera.updateProjectionMatrix()
    arrange(camera.aspect < 1)
    updateGoal()
    if (firstResize) { firstResize = false; view.look.copy(goal.look); view.eye.copy(goal.eye) }
  }
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 }
  const onPointerMoveMouse = (e) => { const r = canvas.getBoundingClientRect(); mouse.x = (e.clientX - r.left) / r.width * 2 - 1; mouse.y = (e.clientY - r.top) / r.height * 2 - 1 }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const clock = new THREE.Clock(); let lastScr = -1; let rafId = 0
  const L = (a, b) => a + (b - a) * nightK
  function tick() {
    if (disposed) return
    rafId = requestAnimationFrame(tick)
    // reduced motion (Android battery saver can switch it on too) stops the camera and the swaying lanterns;
    // the typing on the laptop and the steam are small and stay in place, so they keep running on `now`
    const now = clock.getElapsedTime(), t = reduce ? 0 : now
    // ease the day/night factor
    nightK += ((night ? 1 : 0) - nightK) * 0.06
    if (Math.abs((night ? 1 : 0) - nightK) < 0.002) nightK = night ? 1 : 0
    mouse.sx += (mouse.x - mouse.sx) * 0.04; mouse.sy += (mouse.y - mouse.sy) * 0.04
    const ease = reduce ? 1 : 0.07
    view.look.lerp(goal.look, ease); view.eye.lerp(goal.eye, ease)
    // drift and parallax would swing a close-up around, so calm them while focused
    const calm = focused ? 0.2 : 1
    const dr = (TW.drift ? 1 : 0) * calm, px = TW.parallax * calm
    camera.position.set(view.eye.x + mouse.sx * 0.14 * px + Math.sin(t * 0.13) * 0.1 * dr, view.eye.y - mouse.sy * 0.05 * px + Math.sin(t * 0.19) * 0.03 * dr, view.eye.z)
    camera.lookAt(view.look)
    // day / night lighting
    // the lanterns hang higher in the portrait layout, so the room below needs more light
    hemi.intensity = L(0.5, portraitLayout ? 0.3 : 0.1)
    key.intensity = L(0.5, 0.06)
    sun.intensity = L(3.0, 0.0)
    rim.intensity = L(0.5, 0.12)
    scene.environmentIntensity = L(0.4, 0.08)
    renderer.toneMappingExposure = L(1.08, 0.8)
    const lk = reduce ? 1 : 0.06
    bgDay.lerp(lookTarget.bgDay, lk); bgNight.lerp(lookTarget.bgNight, lk)
    wallDay.lerp(lookTarget.wall, lk); wallNite.lerp(lookTarget.wallNight, lk)
    themed.forEach(o => o.mat.color.lerp(lookTarget.objects[o.key], lk))
    scene.background.copy(bgDay).lerp(bgNight, nightK)
    wallMat.color.copy(wallDay).lerp(wallNite, nightK)
    wallToned.forEach(m => m.color.copy(wallMat.color).multiplyScalar(m.userData.shade))
    windowLight.intensity = L(0.9, 0.04)
    lamps.forEach(o => {
      o.color.lerp(o.target, lk)
      o.mats.forEach(m => { m.color.copy(o.color); m.emissive.copy(o.color); m.emissiveIntensity = L(m.userData.dayGlow ?? 0.1, 0.95) })
      o.rib.color.copy(o.color).multiplyScalar(0.45); o.l.color.copy(o.color)
      o.l.intensity = nightK * (portraitLayout ? 2.2 : 1.3)
      o.l.visible = nightK > 0.02
    })
    switchNub.position.y = L(0.02, -0.02)
    lanterns.forEach(l => { l.pivot.rotation.z = Math.sin(t * 0.6 + l.ph) * 0.035 * l.sway; l.pivot.rotation.x = Math.cos(t * 0.45 + l.ph) * 0.02 * l.sway })
    steam.forEach(s => {
      const u = (now * 0.16 + s.userData.p) % 1
      s.position.set(Math.sin(now * 0.9 + s.userData.ph + u * 5) * 0.012 * u * 3, 0.06 + u * 0.26, 0)
      s.scale.setScalar(0.025 + u * 0.085); s.material.opacity = Math.sin(Math.PI * u) * 0.3
    })
    if (now - lastScr > 0.08) { lastScr = now; drawScreen(now) }
    stickies.forEach(n => { const u = n.userData; u.h += ((n === hovered && n.userData.url ? 1 : 0) - u.h) * 0.18; if (u.group) { u.group.scale.setScalar(1 + u.h * 0.04); return } n.position.z = 0.024 + u.h * 0.035; n.scale.setScalar(u.size * (1 + u.h * 0.03)); n.rotation.z = u.r * (1 - u.h) })
    const lapHov = laptopHover ? 1 : 0
    laptopHoverK += (lapHov - laptopHoverK) * 0.12
    laptop.scale.setScalar(LAPTOP_SCALE * (1 + laptopHoverK * 0.008))
    renderer.render(scene, camera)
    reportLights()
  }

  /* ---------- interactions: hover + click ---------- */
  let laptopHover = false, laptopHoverK = 0
  const ray = new THREE.Raycaster(), v = new THREE.Vector2()
  const interactive = [...stickies, laptop, switchG, notebookStack.g, ...lanterns.map(l => l.pivot)]
  if (guitar.userData.action) interactive.push(guitar)
  if (cup.userData.action) interactive.push(cup)
  // raycast one screen point; returns the nearest interactive object and its distance
  function pickAt(clientX, clientY) {
    const r = canvas.getBoundingClientRect()
    v.set((clientX - r.left) / r.width * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(v, camera)
    const hit = ray.intersectObjects(interactive, true)[0]
    if (!hit) return null
    let o = hit.object
    while (o && !o.userData.url && !o.userData.action) o = o.parent
    return o ? { object: o, distance: hit.distance } : null
  }
  // fingers are ~40px wide while stickies can be a few px on a phone:
  // when the exact point misses, sample a ring around it
  function pickNear(clientX, clientY) {
    // inner ring first, so the closest hit to the finger wins
    for (const radius of [10, 20]) {
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2
        const hit = pickAt(clientX + Math.cos(a) * radius, clientY + Math.sin(a) * radius)
        if (hit) return hit
      }
    }
    return null
  }
  function pick(e) {
    const hit = pickAt(e.clientX, e.clientY) || (e.pointerType !== 'mouse' ? pickNear(e.clientX, e.clientY) : null)
    return hit ? hit.object : null
  }
  const setHover = (hit) => {
    hovered = hit && hit.userData.url ? hit : null
    laptopHover = !!(hit && hit.userData.action === 'desktop')
  }
  const onPointerMovePick = (e) => {
    if (disposed) return
    if (e.target !== canvas || e.pointerType !== 'mouse') return
    const hit = pick(e)
    setHover(hit)
    canvas.style.cursor = hit ? 'pointer' : ''
  }
  // our own tap detection: `click` gets dropped on mobile when the finger drifts slightly
  let down = null
  const onPointerDown = (e) => {
    if (disposed || !e.isPrimary) return
    down = { x: e.clientX, y: e.clientY, t: performance.now() }
    if (e.pointerType !== 'mouse') setHover(pick(e)) // visual feedback on touch
  }
  const onPointerUp = (e) => {
    if (disposed || !down || !e.isPrimary) return
    const tap = Math.hypot(e.clientX - down.x, e.clientY - down.y) < 12 && performance.now() - down.t < 600
    down = null
    if (e.pointerType !== 'mouse') setTimeout(() => setHover(null), 220)
    if (tap) activate(e)
  }
  const onPointerCancel = () => { down = null; setHover(null) }
  const activate = (e) => {
    const hit = pick(e)
    if (e.pointerType !== 'mouse') {
      // touch: small things (board notes, projects box) zoom in first, the next tap opens;
      // tapping empty space while zoomed goes back to the room
      if (!hit) { if (focused) setFocus(null); return }
      const spot = hit.userData.focus
      // (in the portrait layout the notes are already big enough to open on the first tap)
      if (spot && !portraitLayout && focused !== spot) { setFocus(spot); return }
    }
    if (!hit) return
    const { url, action } = hit.userData
    if (url) window.open(url, '_blank', 'noopener')
    else if (action === 'desktop') { if (onOpenDesktop) onOpenDesktop() }
    else if (action === 'night') toggleNight()
    else if (action === 'email') window.location.href = links.email
    else if (action === 'music' && onTrackPlay) onTrackPlay()
    else if (action === 'medium' && links.medium) window.open(links.medium, '_blank', 'noopener')
    else if (action === 'hobby' && links.hobby) window.open(links.hobby, '_blank', 'noopener')
  }
  function toggleNight() {
    night = !night
    drawGarden(gardenCtx, TW.sky, night)
    gardenTexP.needsUpdate = true
  }
  addEventListener('resize', resize)
  addEventListener('pointermove', onPointerMoveMouse)
  addEventListener('pointermove', onPointerMovePick)
  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointerup', onPointerUp)
  canvas.addEventListener('pointercancel', onPointerCancel)
  // mobile address bar showing/hiding resizes the visual viewport without always firing window resize
  window.visualViewport?.addEventListener('resize', resize)
  resize()
  // fonts land after first paint; redraw the canvas textures that use them
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (disposed) return
      stickies.forEach(n => { const t = n.material[4]; if (t && t.map) redraw(t.map) })
    })
  }
  tick()

  // nothing is drawn while something covers the whole room (the open desktop)
  function setPaused(paused) {
    cancelAnimationFrame(rafId)
    if (!paused && !disposed) rafId = requestAnimationFrame(tick)
  }

  /* ---------- teardown ---------- */
  function dispose() {
    disposed = true
    cancelAnimationFrame(rafId)
    removeEventListener('resize', resize)
    removeEventListener('pointermove', onPointerMoveMouse)
    removeEventListener('pointermove', onPointerMovePick)
    dragListeners.forEach(([type, fn]) => removeEventListener(type, fn))
    canvas.removeEventListener('pointerdown', onPointerDown)
    canvas.removeEventListener('pointerup', onPointerUp)
    canvas.removeEventListener('pointercancel', onPointerCancel)
    window.visualViewport?.removeEventListener('resize', resize)
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose()
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []
      mats.forEach((m) => {
        for (const k of ['map', 'alphaMap', 'bumpMap']) if (m[k]) m[k].dispose()
        m.dispose()
      })
    })
    screenTexs.forEach((t) => t.dispose())
    if (scene.environment) scene.environment.dispose()
    pmrem.dispose()
    renderer.dispose()
    canvas.remove()
  }

  const setLook = (id) => {
    lookTarget = tint(id)
    buildEnv(id)
    pal = lookById(id).room.objects
    // painted textures (sticky notes, knit throw) redraw at once; the screen redraws every few frames
    redrawOnLook.forEach(redraw)
    screenGlow?.color.set(pal.screen.wall[1])
    lookById(id).room.lanterns.forEach((c, i) => lamps[i]?.target.set(c))
  }

  return { dispose, setPaused, toggleNight, setLook, isNight: () => night, unfocus: () => setFocus(null) }
}
