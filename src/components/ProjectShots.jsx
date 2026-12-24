import { useRef, useState } from 'react'

const src = (shot, small) => `/projects/${shot.file}${small ? '-small' : ''}.webp`

// Screenshots of one project: pick one from the row, click the large one to see it full screen.
export default function ProjectShots({ title, shots }) {
  const [index, setIndex] = useState(0)
  const fullRef = useRef(null)
  const shot = shots[index]
  const step = (by) => setIndex((i) => (i + by + shots.length) % shots.length)

  const onKeyDown = (e) => {
    if (e.key === 'ArrowRight') step(1)
    if (e.key === 'ArrowLeft') step(-1)
    // Escape closes only the picture, not the desktop behind it
    if (e.key === 'Escape') e.stopPropagation()
  }

  return (
    <div className="shots">
      <button
        type="button"
        className="shots__main"
        aria-label={`${title}, ${shot.label} page. View larger`}
        onClick={() => fullRef.current?.showModal()}
      >
        <img src={src(shot)} width="1600" height="813" alt="" />
      </button>
      <div className="shots__row" role="group" aria-label={`${title} screenshots`}>
        {shots.map((s, i) => (
          <button key={s.file} type="button" className="shots__pick" aria-pressed={i === index} onClick={() => setIndex(i)}>
            <img src={src(s, true)} width="280" height="142" alt="" />
            <span>{s.label}</span>
          </button>
        ))}
      </div>
      <dialog
        ref={fullRef}
        className="shots__full"
        aria-label={`${title} screenshots`}
        onKeyDown={onKeyDown}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div key={shot.file} className="shots__stage" onClick={() => fullRef.current?.close()}>
          <img src={src(shot)} width="1600" height="813" alt={`${title}, ${shot.label} page`} />
        </div>
        <div className="shots__bar">
          <button type="button" aria-label="Previous screenshot" onClick={() => step(-1)}>←</button>
          <span aria-live="polite">{shot.label}, {index + 1} / {shots.length}</span>
          <button type="button" aria-label="Next screenshot" onClick={() => step(1)}>→</button>
          <button type="button" onClick={() => fullRef.current?.close()}>Close</button>
        </div>
      </dialog>
    </div>
  )
}
