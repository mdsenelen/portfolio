import { useEffect, useRef, useState } from 'react'
import Dock from './reactbits/Dock.jsx'
import DesktopSky from './DesktopSky.jsx'
import ProjectShots from './ProjectShots.jsx'
import LookPicker from './LookPicker.jsx'
import Iridescence from './reactbits/Iridescence.jsx'
import { lookById } from '../looks.js'

const hrefOf = (profile, label) => profile.links.find((l) => l.label === label)?.href || ''

const ICONS = [
  { id: 'projects', label: 'Projects', glyph: '📁' },
  { id: 'experience', label: 'Experience', glyph: '🧑‍💻' },
  { id: 'readme', label: 'README.txt', glyph: '📝' },
  { id: 'resume', label: 'Resume', glyph: '📄' },
  { id: 'github', label: 'GitHub', glyph: '🐙' },
  { id: 'linkedin', label: 'LinkedIn', glyph: '💼' },
  { id: 'mail', label: 'Mail', glyph: '✉️' },
]

// phones show windows as full-width sheets, so dragging is switched off there
const SHEET_QUERY = '(max-width: 640px)'
// on touch screens the wallpaper stands still behind an open window, so scrolling stays smooth
const TOUCH_QUERY = '(pointer: coarse)'

const TITLES = {
  projects: 'Projects',
  experience: 'Experience',
  readme: 'README.txt',
  resume: 'Resume',
  github: 'GitHub',
  linkedin: 'LinkedIn',
  mail: 'Mail',
}

function Clock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(id)
  }, [])
  return (
    <span className="desktop__clock">
      {now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}
      {' '}
      {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
    </span>
  )
}

function WindowBody({ id, profile, about, skills, projects, experience }) {
  if (id === 'projects') {
    return (
      <ul className="win__projects">
        {projects.map((p) => (
          <li key={p.id} className="win__project">
            <div className="win__project-head">
              <strong>{p.title}</strong>
              <span className="win__year">{p.year}</span>
            </div>
            <p>{p.summary}</p>
            {p.shots && <ProjectShots title={p.title} shots={p.shots} />}
            <div className="win__meta">
              <span className="win__tech">{p.tech.join(' · ')}</span>
              <span className="win__links">
                {p.repo && <a href={p.repo} target="_blank" rel="noreferrer">repo ↗</a>}
                {p.live && <a href={p.live} target="_blank" rel="noreferrer">live ↗</a>}
              </span>
            </div>
          </li>
        ))}
      </ul>
    )
  }
  if (id === 'experience') {
    return (
      <ul className="win__projects">
        {experience.filter((job) => job.kind === 'role').map((job) => (
          <li key={job.id} className="win__project">
            <div className="win__project-head">
              <strong>{job.title}</strong>
              <span className="win__year win__period">{job.period}</span>
            </div>
            <div className="win__org">{job.org}</div>
            <ul className="win__points">
              {job.points.map((point) => <li key={point}>{point}</li>)}
            </ul>
            <div className="win__meta">
              <span className="win__tech">{job.tech.join(' · ')}</span>
            </div>
          </li>
        ))}
      </ul>
    )
  }
  if (id === 'resume') {
    return (
      <div className="win__link">
        <p>My CV, one page (PDF)</p>
        <a className="win__big" href={profile.resumeHref} target="_blank" rel="noreferrer">open resume ↗</a>
        <a className="win__alt" href={profile.resumeHref} download>download</a>
      </div>
    )
  }
  if (id === 'readme') {
    return (
      <div className="win__readme">
        <h2>{profile.name}</h2>
        {about.map((para, i) => <p key={i}>{para}</p>)}
        {[
          ['GitHub', hrefOf(profile, 'GitHub')],
          ['Portfolio', profile.portfolioHref],
        ].filter(([, url]) => url).map(([label, url]) => (
          <p key={label}>
            {label}: <a href={url} target="_blank" rel="noreferrer">{url.replace(/^https?:\/\//, '')}</a>
          </p>
        ))}
        <ul className="win__skills">
          {skills.map((s) => <li key={s}>{s}</li>)}
        </ul>
      </div>
    )
  }
  if (id === 'github' || id === 'linkedin') {
    const url = hrefOf(profile, id === 'github' ? 'GitHub' : 'LinkedIn')
    return (
      <div className="win__link">
        <a className="win__big" href={url} target="_blank" rel="noreferrer">
          open {url.replace(/^https?:\/\//, '')} ↗
        </a>
      </div>
    )
  }
  if (id === 'mail') {
    return (
      <div className="win__link">
        <p>Coffee, a role, a project, or just to say hi</p>
        <a className="win__big" href={`mailto:${profile.email}`}>{profile.email}</a>
      </div>
    )
  }
  return null
}

// the wallpaper's moving iridescent folds, one tuning per desktop look: soft and slow so icons stay readable
const IRIDESCENCE = {
  sky: { color: '#b9d0f2', brightness: 1.25, saturation: 0.65, contrast: 0.7 },
  night: { color: '#7c6bc9', brightness: 0.62, saturation: 0.8, contrast: 0.85 },
}

// where the nth opened window starts
const placeWindow = (id, n, z) => {
  // the wide Projects window (see .window--projects) must not run off a narrower screen
  const width = id === 'projects' ? 720 : 440
  const x = Math.max(12, Math.min(150 + n * 32, window.innerWidth - width - 12))
  return { id, x, y: 88 + n * 28, z }
}

// startWith: id of a window that is already open when the desktop appears
export default function Desktop({ profile, about, skills, projects, experience, lookId, startWith, onLook, onClose }) {
  const [wins, setWins] = useState(() => (startWith ? [placeWindow(startWith, 0, 20)] : []))
  const topRef = useRef(20)
  const dragRef = useRef(null)
  const deskRef = useRef(null)
  const look = lookById(lookId)

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const open = (id) => {
    setWins((ws) => {
      if (ws.some((w) => w.id === id)) {
        topRef.current += 1
        return ws.map((w) => (w.id === id ? { ...w, z: topRef.current } : w))
      }
      topRef.current += 1
      return [...ws, placeWindow(id, ws.length, topRef.current)]
    })
  }

  const closeWin = (id) => setWins((ws) => ws.filter((w) => w.id !== id))

  const raise = (id) => {
    // already on top: nothing to redraw, which matters when every scroll starts with a touch
    if (wins.every((w) => w.id === id || w.z < wins.find((x) => x.id === id).z)) return
    topRef.current += 1
    const z = topRef.current
    setWins((ws) => ws.map((w) => (w.id === id ? { ...w, z } : w)))
  }

  const onTitlePointerDown = (e, win) => {
    raise(win.id)
    dragRef.current = { id: win.id, dx: e.clientX - win.x, dy: e.clientY - win.y }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onTitlePointerMove = (e) => {
    const d = dragRef.current
    if (!d || window.matchMedia(SHEET_QUERY).matches) return
    const x = Math.min(Math.max(e.clientX - d.dx, -40), window.innerWidth - 120)
    const y = Math.min(Math.max(e.clientY - d.dy, 34), window.innerHeight - 60)
    setWins((ws) => ws.map((w) => (w.id === d.id ? { ...w, x, y } : w)))
  }
  const onTitlePointerUp = () => { dragRef.current = null }

  return (
    <div ref={deskRef} className="desktop" data-look={look.id} role="dialog" aria-modal="true" aria-label="Desktop with projects and links">
      <div className="desktop__wallpaper" aria-hidden="true">
        <Iridescence {...(IRIDESCENCE[look.id] || IRIDESCENCE.sky)} speed={0.35} scale={1.3} detail={7} amplitude={0.06} stir={0.35} sheen={0.25} paused={wins.length > 0 && window.matchMedia(TOUCH_QUERY).matches} />
      </div>
      <DesktopSky hostRef={deskRef} palette={look.palette} />
      <LookPicker value={look.id} onChange={onLook} className="look-picker--desktop" />
      <header className="desktop__bar">
        <button type="button" className="desktop__brand" onClick={onClose} aria-label={`${profile.name}, back to room`}>⌂ {profile.name}</button>
        <span className="desktop__menu" aria-hidden="true">File&nbsp;&nbsp;Edit&nbsp;&nbsp;View&nbsp;&nbsp;Go</span>
        <span className="desktop__bar-right">
          <Clock />
          <button type="button" className="desktop__back" onClick={onClose}>← back to room</button>
        </span>
      </header>
      <Dock
        className="desktop__dock"
        theme={look.dock}
        baseItemSize={54}
        magnification={78}
        panelHeight={70}
        items={ICONS.map((ic) => ({
          label: ic.label,
          icon: <span className="desktop__glyph" aria-hidden="true">{ic.glyph}</span>,
          active: wins.some((w) => w.id === ic.id),
          onClick: () => open(ic.id),
        }))}
      />
      {wins.map((w) => (
        <div
          key={w.id}
          className={`window window--${w.id}`}
          style={{ left: w.x, top: w.y, zIndex: w.z }}
          onPointerDown={() => raise(w.id)}
        >
          <div
            className="window__title"
            onPointerDown={(e) => onTitlePointerDown(e, w)}
            onPointerMove={onTitlePointerMove}
            onPointerUp={onTitlePointerUp}
          >
            <span className="window__dots" aria-hidden="true">
              <i className="window__dot window__dot--close" />
              <i className="window__dot window__dot--min" />
            </span>
            <span className="window__name">{TITLES[w.id]}</span>
            <button
              type="button"
              className="window__x"
              aria-label={`Close ${TITLES[w.id]}`}
              onPointerDown={(e) => { e.stopPropagation(); raise(w.id) }}
              onClick={() => closeWin(w.id)}
            >✕</button>
          </div>
          <div className="window__body">
            <WindowBody id={w.id} profile={profile} about={about} skills={skills} projects={projects} experience={experience} />
          </div>
        </div>
      ))}
    </div>
  )
}
