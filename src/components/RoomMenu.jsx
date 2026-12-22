import { useRef, useState } from 'react'

// The three-line menu on phones: a full-page list of everything that is clickable in the room.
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
        className="room__menu-toggle"
        aria-label="Open menu"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={show}
      >
        <span /><span /><span />
      </button>
      <dialog ref={dialogRef} className="room__menu" aria-label="Menu" onClose={() => setOpen(false)}>
        <button type="button" className="room__menu-toggle room__menu-close" aria-label="Close menu" onClick={hide}>
          <span /><span />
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
