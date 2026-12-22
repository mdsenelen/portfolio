import { useRef, useState } from 'react'

// The exit button on phones: leaving the room shows a full-page list of everything that is clickable in the room.
// styles.css shows the button only on narrow or portrait screens. A modal <dialog> keeps focus
// inside the page while it is open and closes on Escape or the phone's back gesture.
function Item({ item, onPick }) {
  const { label, href, onSelect } = item
  if (!href) return <button type="button" onClick={() => { onPick(); onSelect() }}>{label}</button>
  return (
    <a href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" onClick={onPick}>
      {label}
    </a>
  )
}

// a little door with an arrow: out of the room, or (flipped) back into it
function Door({ back }) {
  return (
    <svg className="exit-btn__door" viewBox="0 0 20 16" aria-hidden="true" style={back ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M9 1.5H2.5v13H9" />
      <path d="M7 8h10M13.5 4.5 17 8l-3.5 3.5" />
    </svg>
  )
}

export default function RoomMenu({ items, contact, onOpen }) {
  const [open, setOpen] = useState(false)
  const dialogRef = useRef(null)
  const usable = (item) => item.href || item.onSelect

  const show = () => {
    dialogRef.current?.showModal()
    setOpen(true)
    onOpen?.()
  }
  const hide = () => dialogRef.current?.close()

  return (
    <>
      <button
        type="button"
        className="exit-btn exit-btn--room"
        aria-label="Exit room, open menu"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={show}
      >
        <span className="exit-btn__gel">exit<Door /></span>
      </button>
      <dialog ref={dialogRef} className="room__menu" aria-label="Menu" onClose={() => setOpen(false)}>
        <button type="button" className="exit-btn" onClick={hide}>
          <span className="exit-btn__gel"><Door back />back to room</span>
        </button>
        <nav className="room__menu-page" aria-label="Menu">
          <ul className="room__menu-main">
            {items.filter(usable).map((item) => (
              <li key={item.label}><Item item={item} onPick={hide} /></li>
            ))}
          </ul>
          <ul className="room__menu-contact" aria-label="Contact">
            {contact.filter(usable).map((item) => (
              <li key={item.label}><Item item={item} onPick={hide} /></li>
            ))}
          </ul>
        </nav>
      </dialog>
    </>
  )
}
