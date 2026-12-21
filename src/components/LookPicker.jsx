import { LOOKS } from '../looks.js'

// Segmented control for the visitor's colour look. Arrow keys move between options,
// as a radio group should.
export default function LookPicker({ value, onChange, className = '' }) {
  const onKeyDown = (e) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const i = LOOKS.findIndex((l) => l.id === value)
    const next = LOOKS[(i + step + LOOKS.length) % LOOKS.length]
    onChange(next.id)
    e.currentTarget.querySelector(`[data-look-opt="${next.id}"]`)?.focus()
  }

  return (
    <div className={`look-picker ${className}`} role="radiogroup" aria-label="Colour theme" onKeyDown={onKeyDown}>
      <span className="look-picker__label" aria-hidden="true">Theme</span>
      {LOOKS.map((l) => (
        <button
          key={l.id}
          type="button"
          role="radio"
          aria-checked={l.id === value}
          tabIndex={l.id === value ? 0 : -1}
          data-look-opt={l.id}
          className={`look-picker__opt look-picker__opt--${l.id}`}
          onClick={() => onChange(l.id)}
        >
          <span className="look-picker__swatch" aria-hidden="true" />
          {l.label}
        </button>
      ))}
    </div>
  )
}
