import { useEffect, useRef, useState } from 'react'

// Projects scattered on the wallpaper as Finder-style files: drag them around, click to
// select, double-click (or tap, or Enter) to open, hover for a Quick Look preview.

// a loose constellation around the centre of the screen, in % of the desktop
const SPOTS = [
  [36, 30],
  [61, 26],
  [70, 52],
  [31, 57],
  [51, 64],
]

function FolderIcon() {
  return (
    <svg className="desk-file__svg" viewBox="0 0 64 52" aria-hidden="true">
      <path className="desk-file__back" d="M4 8a5 5 0 0 1 5-5h14.2a5 5 0 0 1 3.6 1.5L30.6 8H55a5 5 0 0 1 5 5v4H4z" />
      <rect className="desk-file__paper" x="10" y="11" width="44" height="22" rx="2" />
      <path className="desk-file__front" d="M4 17h56v27a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" />
      <path className="desk-file__shine" d="M4 17h56v3H4z" />
    </svg>
  )
}

export default function DesktopFiles({ projects, onOpen }) {
  const [offsets, setOffsets] = useState({})
  const [selected, setSelected] = useState(null)
  const [peek, setPeek] = useState(null)
  const dragRef = useRef(null)
  const peekTimer = useRef(0)

  useEffect(() => () => clearTimeout(peekTimer.current), [])

  const onPointerDown = (e, id) => {
    if (e.button !== 0) return
    const o = offsets[id] || { x: 0, y: 0 }
    dragRef.current = { id, sx: e.clientX, sy: e.clientY, ox: o.x, oy: o.y, moved: false, type: e.pointerType }
  }

  const onPointerMove = (e) => {
    const d = dragRef.current
    if (!d || d.type !== 'mouse') return
    const dx = e.clientX - d.sx
    const dy = e.clientY - d.sy
    if (!d.moved) {
      if (Math.hypot(dx, dy) < 4) return
      d.moved = true
      e.currentTarget.setPointerCapture(e.pointerId)
      setSelected(d.id)
      setPeek(null)
    }
    setOffsets((cur) => ({ ...cur, [d.id]: { x: d.ox + dx, y: d.oy + dy } }))
  }

  // keep the gesture until click fires, so the click knows whether it was a drag and from which pointer
  const onPointerUp = () => {
    if (dragRef.current) dragRef.current.released = true
  }

  const onClick = (e, id) => {
    const d = dragRef.current
    dragRef.current = null
    if (d?.moved) return // that was a drag, not a click
    // keyboard (detail 0) and touch open straight away; a mouse selects, double-click opens
    if (e.detail === 0 || (d && d.type !== 'mouse')) { onOpen(id); return }
    setSelected(id)
  }

  const showPeek = (id) => {
    clearTimeout(peekTimer.current)
    peekTimer.current = setTimeout(() => setPeek(id), 260)
  }
  const hidePeek = () => {
    clearTimeout(peekTimer.current)
    setPeek(null)
  }

  return (
    <ul className="desk-files" aria-label="Projects">
      {projects.map((p, i) => {
        const [x, y] = SPOTS[i % SPOTS.length]
        const o = offsets[p.id] || { x: 0, y: 0 }
        const flip = x > 55
        return (
          <li
            key={p.id}
            className="desk-file"
            data-selected={selected === p.id ? '' : undefined}
            style={{ '--x': `${x}%`, '--y': `${y}%`, '--dx': `${o.x}px`, '--dy': `${o.y}px`, '--i': i }}
          >
            <button
              type="button"
              className="desk-file__btn"
              onPointerDown={(e) => onPointerDown(e, p.id)}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onClick={(e) => onClick(e, p.id)}
              onDoubleClick={() => onOpen(p.id)}
              onMouseEnter={() => showPeek(p.id)}
              onMouseLeave={hidePeek}
              onFocus={() => setSelected(p.id)}
              aria-label={`${p.title}, ${p.year}. Open project details`}
            >
              <span className="desk-file__icon"><FolderIcon /></span>
              <span className="desk-file__label"><span className="desk-file__label-text">{p.title}</span></span>
            </button>
            <div className="desk-peek" data-on={peek === p.id ? '' : undefined} data-flip={flip ? '' : undefined} aria-hidden="true">
              <div className="desk-peek__head">
                <strong>{p.title}</strong>
                <span>{p.year}</span>
              </div>
              <p className="desk-peek__line">{p.summary}</p>
              <p className="desk-peek__tech">{p.tech.slice(0, 4).join(' · ')}</p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
