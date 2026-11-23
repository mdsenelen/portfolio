import { useEffect, useState } from 'react'
import { tracks } from '../content.js'

const formatTime = (seconds) => {
  if (!Number.isFinite(seconds)) return '0:00'
  const whole = Math.floor(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

// An iPod-style mini player. The <audio> element is always mounted but preload="none",
// so the mp3 is only downloaded once someone clicks the guitar.
export default function MusicPlayer({ audioRef, open, onClose }) {
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const track = tracks[index]

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    const sync = () => {
      setTime(audio.currentTime)
      setDuration(audio.duration)
    }
    const onEnded = () => {
      setPlaying(false)
      if (index < tracks.length - 1) {
        setIndex(index + 1)
      }
    }
    const onPlay = () => setPlaying(true)
    const onPause = () => setPlaying(false)
    audio.addEventListener('timeupdate', sync)
    audio.addEventListener('loadedmetadata', sync)
    audio.addEventListener('ended', onEnded)
    audio.addEventListener('play', onPlay)
    audio.addEventListener('pause', onPause)
    return () => {
      audio.removeEventListener('timeupdate', sync)
      audio.removeEventListener('loadedmetadata', sync)
      audio.removeEventListener('ended', onEnded)
      audio.removeEventListener('play', onPlay)
      audio.removeEventListener('pause', onPause)
    }
  }, [audioRef, index])

  // when the queue moves on to the next song, start it
  useEffect(() => {
    if (index > 0) audioRef.current?.play().catch(() => undefined)
  }, [audioRef, index])

  const stop = () => {
    const audio = audioRef.current
    if (!audio) return
    audio.pause()
    audio.currentTime = 0
    setTime(0)
  }

  const togglePlay = () => {
    const audio = audioRef.current
    if (!audio) return
    if (playing) audio.pause()
    else audio.play().catch(() => undefined)
  }

  const close = () => {
    stop()
    onClose()
  }

  if (!track) return null

  return (
    <>
      <audio ref={audioRef} src={track.src} preload="none" />
      {open && (
        <aside className="room__music-player" aria-label="Music player">
          <div className="room__music-screen">
            <div className="room__music-screen-top">
              <span>{playing ? '▶ Now playing' : 'Paused'}</span>
              <button type="button" className="room__music-close" aria-label="Close music player" onClick={close}>×</button>
            </div>
            <p className="room__music-title">{track.title}</p>
            <p className="room__music-kind">{track.kind}</p>
            <input
              className="room__music-progress"
              type="range"
              aria-label="Seek"
              min="0"
              max={Number.isFinite(duration) && duration > 0 ? duration : 0}
              step="0.1"
              value={time}
              onChange={(event) => {
                const next = Number(event.target.value)
                if (audioRef.current) audioRef.current.currentTime = next
                setTime(next)
              }}
            />
            <div className="room__music-times">
              <span>{formatTime(time)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>
          <div className="room__music-controls">
            <button type="button" aria-label={playing ? 'Pause' : 'Play'} onClick={togglePlay}>{playing ? '❚❚' : '▶'}</button>
            <button type="button" aria-label="Stop" onClick={stop}>■</button>
          </div>
        </aside>
      )}
    </>
  )
}
