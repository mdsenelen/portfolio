import { useEffect, useRef } from 'react'
import ParticleRays from './reactbits/ParticleRays.jsx'
import { lookById } from '../looks.js'

// Soft light filtering down from the two paper lanterns: React Bits' ParticleRays (rays only),
// one per lantern, screened over the room and kept faint so everything underneath stays readable.
// Inside each beam, fairy sparkles: little four-point glints that twinkle and drift down.
// The scene reports each lantern's lower rim on screen (and how far night has come); positions
// go straight into CSS variables and a ref so the lanterns' sway doesn't re-render React.
const hex = (n) => '#' + n.toString(16).padStart(6, '0')
const lanternColors = lookById('night').room.lanterns
const tints = lanternColors.map(hex)
const OPACITY = 0.75 // at full night
const SPARK_ALPHA = 0.8 // overall brightness of the sparkles
const PER_LANTERN = 14
const SPARK_COLORS = [[255, 244, 214], [255, 255, 255], ...lanternColors.map((n) => [(n >> 16) & 255, (n >> 8) & 255, n & 255])]

// a sparkle lives in beam space: u across (-1..1, the cone widens as it falls), v down (0..1)
function spawn(fresh) {
  return {
    u: (Math.random() * 2 - 1) * 0.9,
    v: fresh ? Math.random() : Math.random() * 0.15,
    fall: 0.018 + Math.random() * 0.03, // beam heights per second
    sway: 0.3 + Math.random() * 0.7,
    phase: Math.random() * Math.PI * 2,
    rate: 1.2 + Math.random() * 2.2, // twinkles per second-ish
    size: 0.8 + Math.random() * 0.9,
    color: SPARK_COLORS[(Math.random() * SPARK_COLORS.length) | 0],
  }
}

function drawSparkle(g, x, y, r, [cr, cg, cb], a) {
  // soft halo
  const halo = g.createRadialGradient(x, y, 0, x, y, r * 4)
  halo.addColorStop(0, `rgba(${cr},${cg},${cb},${0.35 * a})`)
  halo.addColorStop(1, `rgba(${cr},${cg},${cb},0)`)
  g.fillStyle = halo
  g.beginPath(); g.arc(x, y, r * 4, 0, Math.PI * 2); g.fill()
  // four-point star: two thin diamonds
  g.fillStyle = `rgba(255,255,255,${a})`
  const long = r * 3, thin = r * 0.5
  g.beginPath()
  g.moveTo(x, y - long); g.lineTo(x + thin, y); g.lineTo(x, y + long); g.lineTo(x - thin, y); g.closePath()
  g.moveTo(x - long * 0.8, y); g.lineTo(x, y + thin); g.lineTo(x + long * 0.8, y); g.lineTo(x, y - thin); g.closePath()
  g.fill()
}

// hidden: something covers the room, so the beams and sparkles stop drawing
export default function LanternRays({ apiRef, hidden }) {
  const rootRef = useRef(null)
  const sparkRef = useRef(null)
  const stateRef = useRef({ on: 0, spots: [] })

  useEffect(() => {
    apiRef.current = {
      update({ on, spots }) {
        const el = rootRef.current
        if (!el) return
        stateRef.current = { on, spots }
        el.style.opacity = String(on * OPACITY)
        spots.forEach((p, i) => {
          const ray = el.querySelectorAll('.lantern-rays__ray')[i]
          if (!ray) return
          ray.style.setProperty('--lx', `${Math.round(p.x)}px`)
          ray.style.setProperty('--ly', `${Math.round(p.y)}px`)
        })
      },
    }
    return () => { apiRef.current = null }
  }, [apiRef])

  useEffect(() => {
    if (hidden) return undefined
    const canvas = sparkRef.current
    const g = canvas.getContext('2d')
    // reduced motion slows the sparkles down instead of freezing them
    const pace = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.6 : 1
    const beams = tints.map(() => Array.from({ length: PER_LANTERN }, () => spawn(true)))
    let raf = 0, last = performance.now(), t = 0
    const fit = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    fit()
    addEventListener('resize', fit)
    const frame = (now) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - last) / 1000) * pace; last = now
      const { on, spots } = stateRef.current
      g.clearRect(0, 0, innerWidth, innerHeight)
      if (on <= 0.01 || !spots.length) return
      t += dt
      const beamH = innerHeight * 0.6, beamW = Math.min(720, innerWidth * 0.72) * 0.3
      beams.forEach((sparks, i) => {
        const s = spots[i]
        if (!s) return
        sparks.forEach((p, k) => {
          p.v += p.fall * dt
          if (p.v > 1) sparks[k] = p = spawn(false)
          const spread = 0.25 + p.v // the cone opens as the light falls
          const x = s.x + (p.u * spread + Math.sin(t * p.sway + p.phase) * 0.06) * beamW
          const y = s.y + p.v * beamH
          // twinkle: mostly dim, with short bright flashes; fades in at the lantern and out at the floor
          const tw = Math.pow(0.5 + 0.5 * Math.sin(t * p.rate * 2 + p.phase), 6)
          const edge = Math.min(1, p.v / 0.08) * (1 - Math.max(0, (p.v - 0.7) / 0.3))
          const a = (0.08 + 0.47 * tw) * edge * SPARK_ALPHA
          if (a > 0.02) drawSparkle(g, x, y, p.size * (0.7 + 0.3 * tw), p.color, a)
        })
      })
    }
    raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', fit) }
  }, [hidden])

  return (
    <div ref={rootRef} className="lantern-rays" aria-hidden="true" style={{ opacity: 0 }}>
      {tints.map((tint) => (
        // display: none is what makes ParticleRays stop its own loop
        <div key={tint} className="lantern-rays__ray" style={{ display: hidden ? 'none' : undefined }}>
          <ParticleRays
            color={tint}
            particleColor="#fff4dc"
            intensity={0.6}
            spread={0.55}
            length={0.62}
            rayCount={8}
            particleCount={0}
            speed={0.6}
            sparkle={0}
            rippleStrength={0}
            introDuration={2.2}
            ambient
          />
        </div>
      ))}
      <canvas ref={sparkRef} className="lantern-rays__sparkles" />
    </div>
  )
}
