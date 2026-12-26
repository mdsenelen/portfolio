import { useEffect, useRef, useState } from 'react'
import { createRoom } from '../room/scene.js'
import { about, experience, githubProjects, profile, projects, skills, tracks } from '../content.js'
import Desktop from './Desktop.jsx'
import MusicPlayer from './MusicPlayer.jsx'
import LanternRays from './LanternRays.jsx'
import RoomMenu from './RoomMenu.jsx'

const ROOM_LOOK = 'night'
const hrefOf = (label) => profile.links.find((link) => link.label === label)?.href || ''
const selectedProjects = githubProjects.filter((project) => project.cardOnHover)
export default function Room() {
  const stageRef = useRef(null)
  const roomRef = useRef(null)
  const audioRef = useRef(null)
  const raysRef = useRef(null)
  const [desktopOpen, setDesktopOpen] = useState(false)
  // the menu's Projects opens the desktop with its Projects window; the laptop opens it empty
  const [desktopStart, setDesktopStart] = useState(null)
  const [projectsOpen, setProjectsOpen] = useState(false)
  const [projectDetails, setProjectDetails] = useState({})
  const [musicOpen, setMusicOpen] = useState(false)
  const [touched, setTouched] = useState(false)
  const [zoomed, setZoomed] = useState(false)
  // the room is always night; only the laptop's desktop lets the visitor pick a look
  // the desktop always opens in sky; a switch to night lasts until the page reloads
  const [deskLook, setDeskLook] = useState('sky')
  const chooseDeskLook = (id) => {
    setDeskLook(id)
  }

  const openProjects = () => {
    setDesktopStart('projects')
    setDesktopOpen(true)
    setTouched(true)
  }
  const playMusic = () => {
    setMusicOpen(true)
    // play() has to run inside the click that triggered it, or browsers block it
    audioRef.current?.play().catch(() => undefined)
  }
  const menuItems = [
    { label: 'Projects', onSelect: openProjects },
    { label: 'Music', onSelect: tracks.length > 0 ? playMusic : null },
    { label: 'Medium', href: profile.mediumHref },
    { label: 'Lights on / off', onSelect: () => roomRef.current?.toggleNight() },
  ]
  const menuContact = [
    { label: 'Resume', href: profile.resumeHref },
    { label: 'Email', href: profile.email && `mailto:${profile.email}` },
    { label: 'GitHub', href: hrefOf('GitHub') },
    { label: 'LinkedIn', href: hrefOf('LinkedIn') },
  ]

  useEffect(() => {
    if (!projectsOpen) return
    let active = true
    Promise.all(selectedProjects.map(async (project) => {
      try {
        const response = await fetch(`https://api.github.com/repos/mdsenelen/${encodeURIComponent(project.id)}`, {
          headers: { Accept: 'application/vnd.github+json' },
        })
        if (!response.ok) throw new Error('GitHub project details unavailable')
        const repo = await response.json()
        const languageResponse = await fetch(repo.languages_url, {
          headers: { Accept: 'application/vnd.github+json' },
        }).catch(() => null)
        const languageData = languageResponse?.ok ? await languageResponse.json().catch(() => ({})) : {}
        return {
          ...project,
          name: project.name || repo.name,
          description: repo.description || project.description,
          language: repo.language || project.language,
          languages: Object.keys(languageData),
          href: repo.html_url || project.href,
          live: repo.homepage || project.live,
        }
      } catch {
        return project
      }
    })).then((details) => {
      if (!active) return
      setProjectDetails((current) => ({
        ...current,
        ...Object.fromEntries(details.map((project) => [project.id, project])),
      }))
    })
    return () => { active = false }
  }, [projectsOpen])

  useEffect(() => {
    if (!projectsOpen) return
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setProjectsOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [projectsOpen])

  useEffect(() => {
    // let open dialogs take Escape first
    if (!zoomed || projectsOpen || desktopOpen) return
    const onKeyDown = (event) => {
      if (event.key === 'Escape') roomRef.current?.unfocus()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [zoomed, projectsOpen, desktopOpen])

  useEffect(() => {
    const room = createRoom({
      container: stageRef.current,
      profile: { name: profile.name, role: profile.role, skills },
      look: ROOM_LOOK,
      links: {
        github: hrefOf('GitHub'),
        linkedin: hrefOf('LinkedIn'),
        email: profile.email ? `mailto:${profile.email}` : '',
        hobby: profile.hobby?.href || '',
        medium: profile.mediumHref,
        track: tracks.length > 0,
      },
      onLights: (l) => raysRef.current?.update(l),
      onTrackPlay: () => {
        setMusicOpen(true)
        // play() has to run inside the click that triggered it, or browsers block it
        audioRef.current?.play().catch(() => undefined)
      },
      onOpenDesktop: () => {
        setDesktopOpen(true)
        setTouched(true)
      },
      onFocusChange: (isZoomed) => {
        setZoomed(isZoomed)
        setTouched(true)
      },
    })
    roomRef.current = room
    return () => {
      room.dispose()
      roomRef.current = null
    }
  }, [])

  // the desktop covers the room completely; drawing it anyway made scrolling lag on phones
  useEffect(() => {
    roomRef.current?.setPaused(desktopOpen)
  }, [desktopOpen])

  return (
    <div className="room" data-look={ROOM_LOOK}>
      <div
        ref={stageRef}
        className="room__stage"
        role="img"
        aria-label="A 3D room with a desk, a laptop that opens a desktop with projects, a guitar that opens a music player, sticky notes on a cork board and a window onto a garden."
      />
      <LanternRays apiRef={raysRef} hidden={desktopOpen} />
      {!touched && (
        <p className="room__hint">
          <span className="room__hint-wide">laptop: desktop & projects · notebooks: Medium · guitar: music</span>
          <span className="room__hint-phone">tap the laptop, guitar or notes</span>
        </p>
      )}
      <RoomMenu items={menuItems} contact={menuContact} onOpen={() => setTouched(true)} />
      {zoomed && (
        <button type="button" className="room__back" onClick={() => roomRef.current?.unfocus()}>
          ← back to room
        </button>
      )}
      {projectsOpen && (
        <div className="room__projects-overlay" onClick={() => setProjectsOpen(false)}>
          <section
            className="room__projects-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="selected-projects-title"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="room__projects-header">
              <div>
                <span className="room__project-source">Portfolio</span>
                <h1 id="selected-projects-title">Selected projects</h1>
              </div>
              <button type="button" aria-label="Close projects" onClick={() => setProjectsOpen(false)}>×</button>
            </header>
            <div className="room__projects-list" tabIndex="0" aria-label="Project list">
              {selectedProjects.map((project) => {
                const details = projectDetails[project.id] || project
                return (
                  <article className="room__project-item" key={project.id}>
                    <h2>{details.name}</h2>
                    <p>{details.description}</p>
                    <ul className="room__project-tech" aria-label={`${details.name} technologies`}>
                      {[...new Set([...(details.languages || [details.language]), ...details.technologies])].map((technology) => (
                        <li key={technology}>{technology}</li>
                      ))}
                    </ul>
                    <div className="room__project-footer">
                      <a href={details.href} target="_blank" rel="noreferrer">GitHub ↗</a>
                      {details.live && <a href={details.live} target="_blank" rel="noreferrer">Live demo ↗</a>}
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        </div>
      )}
      <MusicPlayer audioRef={audioRef} open={musicOpen} onClose={() => setMusicOpen(false)} />
      <nav className="sr-only" aria-label="Portfolio links">
        <ul>
          {hrefOf('GitHub') && <li><a href={hrefOf('GitHub')} target="_blank" rel="noreferrer">GitHub</a></li>}
          {githubProjects.map((project) => (
            <li key={project.id}><a href={project.bookHref} target="_blank" rel="noreferrer">{project.name}</a></li>
          ))}
          {profile.mediumHref && <li><a href={profile.mediumHref} target="_blank" rel="noreferrer">Medium</a></li>}
          {hrefOf('LinkedIn') && <li><a href={hrefOf('LinkedIn')} target="_blank" rel="noreferrer">LinkedIn</a></li>}
          {profile.resumeHref && <li><a href={profile.resumeHref}>Resume (PDF)</a></li>}
          {profile.email && <li><a href={`mailto:${profile.email}`}>Email {profile.name}</a></li>}
          {profile.hobby?.href && <li><a href={profile.hobby.href} target="_blank" rel="noreferrer">{profile.hobby.label}</a></li>}
          <li><button type="button" onClick={() => roomRef.current?.toggleNight()}>Toggle day / night mode</button></li>
          <li><button type="button" onClick={() => setProjectsOpen(true)}>Open selected projects</button></li>
          <li><button type="button" onClick={() => { setDesktopOpen(true); setTouched(true) }}>Open desktop with projects and links</button></li>
        </ul>
      </nav>
      {desktopOpen && (
        <Desktop
          profile={profile}
          about={about}
          skills={skills}
          projects={projects}
          experience={experience}
          lookId={deskLook}
          startWith={desktopStart}
          onLook={chooseDeskLook}
          onClose={() => {
            setDesktopOpen(false)
            setDesktopStart(null)
          }}
        />
      )}
    </div>
  )
}