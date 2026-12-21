// The three looks visitors can pick, shared by the 3D room and the laptop desktop.
// CSS colours live under [data-look] in styles.css; the canvas dust and the 3D room
// need their colours as values, so those are here.

export const LOOKS = [
  {
    id: 'sky',
    label: 'Sky',
    dock: 'light',
    palette: { dust: '16, 54, 99', light: '240, 246, 255', dustAlpha: 0.42, lightAlpha: 0.5 },
    // room: wall paint, background behind the room by day and by night, wall tint at night,
    // the two paper lanterns' colours, and the furniture, notes and laptop screen (objects)
    room: { wall: '#b9cfe9', bgDay: 0xcfe0f5, bgNight: 0x1c2843, wallNight: 0x7f9cc4, lanterns: [0x8fb8ea, 0xf3e7c9],
      objects: {
        stool: '#e4d5b9', bench: '#4f74a3', benchDrawer: '#6a8fbe',
        couch: '#d8c6a5', couchCushion: '#e2d2b4', pillowA: '#f3e7c9', pillowB: '#9cc4f0', pillowSoft: '#f7f4ee',
        stickyA: '#cfe0f5', stickyB: '#f3e7c9', throwBase: '#f7f4ee', throwStripe: '#7fa6d6',
        screen: { wall: ['#9cc4f0', '#6f90d8', '#3f5fa8'], term: '#16223a', bar: '#1f2e4a', lineNo: '#4f6488', comment: '#7f9cc4', string: '#bfe0ff', text: '#e6efff' },
      },
    },
  },
  {
    id: 'night',
    label: 'Night',
    dock: 'dark',
    palette: { dust: '255, 222, 168', light: '255, 205, 140', dustAlpha: 0.6, lightAlpha: 0.16 },
    room: { wall: '#564a8c', bgDay: 0x2b2452, bgNight: 0x120f26, wallNight: 0x9a8fc4, lanterns: [0xe0a94e, 0xa58ae0],
      objects: {
        stool: '#e4d5b9', bench: '#4a3f86', benchDrawer: '#5c509c',
        couch: '#d8c6a5', couchCushion: '#e2d2b4', pillowA: '#e0a94e', pillowB: '#a58ae0', pillowSoft: '#efe6d6',
        stickyA: '#e8cf8a', stickyB: '#c5b3ef', throwBase: '#efe6d6', throwStripe: '#a58ae0',
        screen: { wall: ['#a58ae0', '#5b4f9c', '#2b2452'], term: '#14112a', bar: '#211c40', lineNo: '#55508a', comment: '#8a80b8', string: '#ffd89a', text: '#efe9ff' },
      },
    },
  },
]

const KEY = 'desktop-look'

export const lookById = (id) => LOOKS.find((l) => l.id === id) || LOOKS[0]

export function readLook() {
  try { return lookById(localStorage.getItem(KEY)).id } catch { return LOOKS[0].id }
}

export function saveLook(id) {
  try { localStorage.setItem(KEY, id) } catch { /* private mode: the choice just isn't kept */ }
}
