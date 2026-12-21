import { useEffect, useRef } from 'react'

// Living wallpaper for the laptop desktop: a dot grid lights up as dust behind the
// cursor, a soft light trails it (stretched along its motion), and a click sends a
// ring of dots out from where it landed. Idle frames stop the loop entirely.

const CELL = 12 // grid pitch in CSS px
const DOT = 2 // dot size in CSS px
const LIFE = 900 // ms a dust cell takes to fade

const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5

// Outside events (windows, dock, menu bar) keep their own clicks.
const IGNORE = '.window, .dock, .desktop__bar, .desk-file, .look-picker, button, a'

// palette: { dust: 'r, g, b', light: 'r, g, b', dustAlpha, lightAlpha } from the chosen look
export default function DesktopSky({ hostRef, palette }) {
  const canvasRef = useRef(null)
  const paletteRef = useRef(palette)
  // a look change recolours the next frame without restarting the loop
  useEffect(() => { paletteRef.current = palette }, [palette])

  useEffect(() => {
    const host = hostRef.current
    const cv = canvasRef.current
    if (!host || !cv) return undefined
    const cx = cv.getContext('2d')
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const cells = new Map()
    const blobs = []
    const pulses = []
    let dpr = 1
    let target = null
    let em = null // emitter eases toward the cursor so the trail has weight
    let raf = 0
    let prev = 0

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1)
      cv.width = host.clientWidth * dpr
      cv.height = host.clientHeight * dpr
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(host)

    const light = (x, y, spread, n, base) => {
      for (let i = 0; i < n; i++) {
        const gx = Math.round((x + gauss() * spread) / CELL)
        const gy = Math.round((y + gauss() * spread) / CELL)
        const key = gx * 8192 + gy
        const c = cells.get(key)
        if (c) c.l = Math.min(1, c.l + 0.3)
        else cells.set(key, { x: gx, y: gy, l: base + Math.random() * (1 - base) })
      }
    }

    const frame = (t) => {
      const dt = prev ? Math.min(48, t - prev) : 16.7
      prev = t
      const k = dt / 16.7

      if (target && em) {
        const vx = (target.x - em.x) * 0.22 * k
        const vy = (target.y - em.y) * 0.22 * k
        em.x += vx
        em.y += vy
        const speed = Math.hypot(vx, vy)
        if (speed > 0.4) {
          light(em.x, em.y, 18 + speed * 1.2, Math.min(14, 2 + speed * 0.6), 0.45)
          const last = blobs[blobs.length - 1]
          if (!last || Math.hypot(last.x - em.x, last.y - em.y) > 26) {
            blobs.push({ x: em.x, y: em.y, vx: vx * 0.5, vy: vy * 0.5, r: 70, l: 0.9 })
            if (blobs.length > 24) blobs.shift()
          }
        }
      }

      cx.clearRect(0, 0, cv.width, cv.height)
      const { dust: INK, light: LIGHT, dustAlpha = 0.5, lightAlpha = 0.32 } = paletteRef.current

      // light first, so the dust sits on top of it
      for (let i = blobs.length - 1; i >= 0; i--) {
        const o = blobs[i]
        o.x += o.vx * k
        o.y += o.vy * k
        o.vx *= Math.pow(0.93, k)
        o.vy *= Math.pow(0.93, k)
        o.r += 1.6 * k
        o.l -= dt / 1100
        if (o.l <= 0) { blobs.splice(i, 1); continue }
        const stretch = 1 + Math.min(1.4, Math.hypot(o.vx, o.vy) * 0.12)
        cx.save()
        cx.translate(o.x * dpr, o.y * dpr)
        cx.rotate(Math.atan2(o.vy, o.vx))
        cx.scale(stretch, 1 / Math.sqrt(stretch))
        const g = cx.createRadialGradient(0, 0, 0, 0, 0, o.r * dpr)
        g.addColorStop(0, `rgba(${LIGHT}, ${(o.l * o.l * lightAlpha).toFixed(3)})`)
        g.addColorStop(0.6, `rgba(${LIGHT}, ${(o.l * o.l * lightAlpha * 0.38).toFixed(3)})`)
        g.addColorStop(1, `rgba(${LIGHT}, 0)`)
        cx.fillStyle = g
        cx.beginPath()
        cx.arc(0, 0, o.r * dpr, 0, Math.PI * 2)
        cx.fill()
        cx.restore()
      }

      cx.fillStyle = `rgb(${INK})`
      for (const [key, c] of cells) {
        c.l -= dt / LIFE
        if (c.l <= 0) { cells.delete(key); continue }
        // dots pulse gently, out of step with each other
        cx.globalAlpha = c.l * dustAlpha * (0.72 + 0.28 * Math.sin(t * 0.011 + c.x * 0.9 + c.y * 1.3))
        cx.fillRect(c.x * CELL * dpr, c.y * CELL * dpr, DOT * dpr, DOT * dpr)
      }

      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i]
        const q = (t - p.t0) / 720
        if (q >= 1) { pulses.splice(i, 1); continue }
        // reduced motion keeps the ring as acknowledgement, without the spread
        const r = reduce ? 28 : 6 + (1 - Math.pow(1 - q, 3)) * 110
        const steps = Math.max(10, Math.round((2 * Math.PI * r) / CELL))
        const seen = new Set()
        cx.globalAlpha = (1 - q) * dustAlpha * 1.1
        for (let s = 0; s < steps; s++) {
          const v = Math.sin(s * 12.9898 + p.seed) * 43758.5453
          if (v - Math.floor(v) < 0.25) continue // a few gaps keep it hand-made
          const a = (s / steps) * Math.PI * 2
          const gx = Math.round((p.x + Math.cos(a) * r) / CELL)
          const gy = Math.round((p.y + Math.sin(a) * r) / CELL)
          const key = gx * 8192 + gy
          if (seen.has(key)) continue
          seen.add(key)
          cx.fillRect(gx * CELL * dpr, gy * CELL * dpr, DOT * dpr, DOT * dpr)
        }
      }
      cx.globalAlpha = 1

      const moving = target && em && Math.hypot(target.x - em.x, target.y - em.y) > 0.5
      if (cells.size || blobs.length || pulses.length || moving) raf = requestAnimationFrame(frame)
      else { raf = 0; prev = 0 }
    }
    const wake = () => { if (!raf) raf = requestAnimationFrame(frame) }

    const local = (e) => {
      const r = host.getBoundingClientRect()
      return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height }
    }

    const onMove = (e) => {
      if (e.pointerType !== 'mouse') return
      if (reduce) return
      const p = local(e)
      target = { x: p.x, y: p.y }
      if (!em) em = { ...target }
      wake()
    }
    const onLeave = () => {
      target = null
      em = null
    }
    const onDown = (e) => {
      if (e.button || e.target.closest(IGNORE)) return
      const p = local(e)
      pulses.push({ x: p.x, y: p.y, t0: performance.now(), seed: Math.random() * 99 })
      if (!reduce) {
        blobs.push({ x: p.x, y: p.y, vx: 0, vy: 0, r: 60, l: 0.9 })
        light(p.x, p.y, 26, 40, 0.5)
      }
      wake()
    }

    host.addEventListener('pointermove', onMove, { passive: true })
    host.addEventListener('pointerleave', onLeave)
    host.addEventListener('pointerdown', onDown)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      host.removeEventListener('pointermove', onMove)
      host.removeEventListener('pointerleave', onLeave)
      host.removeEventListener('pointerdown', onDown)
    }
  }, [hostRef])

  return <canvas ref={canvasRef} className="desktop__sky" aria-hidden="true" />
}
