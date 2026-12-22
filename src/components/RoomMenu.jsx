import { useEffect, useRef, useState } from 'react'

// The three-line menu on phones: a direct way to everything that is clickable in the room.
// styles.css shows it only on narrow or portrait screens.
export default function RoomMenu({ items, onOpen }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const toggleRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      toggleRef.current?.focus()
    }
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const toggle = () => {
    if (!open) onOpen?.()
    setOpen(!open)
  }

  return (
    <nav ref={rootRef} className="room__menu" aria-label="Menu">
      <button
        ref={toggleRef}
        type="button"
        className="room__menu-toggle"
        aria-label={open ? 'Close menu' : 'Open menu'}
        aria-expanded={open}
        onClick={toggle}
      >
        <span /><span /><span />
      </button>
      {open && (
        <ul className="room__menu-list">
          {items.filter((item) => item.href || item.onSelect).map(({ label, href, onSelect, divider }) => (
            <li key={label} className={divider ? 'room__menu-divider' : undefined}>
              {href ? (
                <a
                  href={href}
                  target={href.startsWith('http') ? '_blank' : undefined}
                  rel="noreferrer"
                  onClick={() => setOpen(false)}
                >
                  {label}
                </a>
              ) : (
                <button type="button" onClick={() => { setOpen(false); onSelect() }}>{label}</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </nav>
  )
}
