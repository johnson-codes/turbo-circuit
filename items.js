import * as T from 'three'
import { scene, put, random, elevation } from './world.js'
import * as audio from './audio.js'

const catalog = {
  Slick: [
    'Spin out pursuers',
    '#c19aff',
    'M12 2C10 6 5 11 5 15a7 7 0 0014 0c0-4-5-9-7-13ZM8 15q0 3 3 4',
  ],
  Disc: [
    'Auto-chase a rival',
    '#ff8960',
    'M2 14a10 5 -20 1 0 20 -5a10 5 -20 1 0 -20 5M9 13a3 2 -20 1 0 6 -2a3 2 -20 1 0 -6 2M2 18l4 -1M5 21l5 -2',
  ],
  Dash: [
    'Shield + turbo',
    '#43ecff',
    'M12 2L3 6v6q1 6 9 10q8-4 9-10V6ZM13 6l-4 6h6l-4 6',
  ],
}
let deck = [],
  last = '',
  previous = ''
const slot = document.querySelector('#item')
export function draw() {
  if (!deck.length) {
    deck = Object.keys(catalog)
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      ;[deck[i], deck[j]] = [deck[j], deck[i]]
    }
    if (deck.at(-1) === last) [deck[0], deck[2]] = [deck[2], deck[0]]
  }
  return (last = deck.pop())
}
export function showItem(item, air, drift, shield) {
  const status = [
    drift ? 'Drift ' + Math.floor(drift * 50) + '%' : '',
    shield ? 'Shield ' + Math.ceil(shield) + 's' : '',
  ]
    .filter(Boolean)
    .join(' · ')
  const key = [item, !!air, status].join('/')
  if (key === previous) return
  previous = key
  const [detail, tint, path] = catalog[item] || [
    air ? 'Flip now' : 'Collect a ? box',
    '#cfddf6',
    'M4 4h16v16H4ZM9 9a3 3 0 116 0q0 2-3 3v1M12 16v.2',
  ]
  slot.style.setProperty('--tint', tint)
  slot.classList.toggle('ready', !!item)
  slot.disabled = !item && !air
  slot.innerHTML =
    '<svg viewBox="0 0 24 24"><path d="' +
    path +
    '"/></svg><span><strong>' +
    (item || (air ? 'Trick' : 'No item')) +
    '</strong><small>' +
    detail +
    '</small></span><kbd>E</kbd>' +
    (status ? '<em>' + status + '</em>' : '')
}

function effect(kind) {
  const g = new T.Group()
  scene.add(g)
  g.visible = false
  const oil = kind === 'Slick'
  const body = new T.Mesh(
    new T.SphereGeometry(1, 24, 12),
    new T.MeshStandardMaterial({
      color: oil ? 0x200d3e : 0xd5330b,
      metalness: 0.45,
      roughness: 0.24,
    }),
  )
  g.add(body)
  body.scale.set(1, oil ? 0.025 : 0.23, 1)
  for (const size of [0.49, 0.91]) {
    const ring = new T.Mesh(
      new T.TorusGeometry(size, 0.048, 8, 32),
      new T.MeshBasicMaterial({ color: oil ? 0xbd71ff : 0xffdf55 }),
    )
    ring.rotation.x = Math.PI / 2
    ring.position.y = oil ? 0.024 : 0.115
    g.add(ring)
  }
  if (!oil) {
    const fin = new T.Mesh(
      new T.BoxGeometry(1.8, 0.09, 0.18),
      new T.MeshBasicMaterial({ color: 0xffea9d }),
    )
    fin.position.y = 0.23
    g.add(fin)
  }
  return { kind, g, body, life: 0 }
}
const pool = ['Slick', 'Slick', 'Slick', 'Disc', 'Disc', 'Disc'].map(effect)
export function resetItems() {
  deck = []
  last = ''
  for (const p of pool) {
    p.life = 0
    p.g.visible = false
    p.target = null
  }
}
export function launch(kind, player, racers) {
  const oil = kind === 'Slick'
  const p = pool
    .filter((p) => p.kind === kind)
    .sort((a, b) => a.life - b.life)[0]
  const rivals = racers
    .filter((r) => r.i && !r.finish)
    .sort((a, b) => Math.abs(a.d - player.d) - Math.abs(b.d - player.d))
  p.target = oil ? null : rivals.find((r) => r.d > player.d) || rivals[0]
  p.d = player.d + (oil ? -2 : 0)
  p.x = player.x
  p.life = oil ? 10 : 5
  p.g.visible = true
  if (oil) {
    audio.note(390, 0.42, 64, 0, 0.28, 'triangle')
    audio.rush(0.55, 1200, 210)
  } else {
    audio.rush(0.58, 400, 3800)
    audio.note(350, 0.44, 1450)
  }
}

function render(p, d, x, y, age) {
  put(p.g, d, x, y)
  const oil = p.kind === 'Slick'
  p.g.scale.set(oil ? 3.25 : 0.83, 1, oil ? 2.25 : 0.83)
  p.g.rotation.z = oil ? 0 : 0.23 * Math.sin(age * 6)
  p.g.children.at(-1).rotation.y = oil ? 0 : age * 18
}
export function stepItems(dt, racers, onHit) {
  for (const p of pool) {
    if (!p.life) continue
    const oil = p.kind === 'Slick'
    p.life = Math.max(0, p.life - dt)
    let victim
    if (oil) {
      render(p, p.d, p.x, 0.09, p.life)
      victim = racers.find(
        (r) =>
          r.i &&
          !r.finish &&
          r.y < 0.55 &&
          Math.abs(r.d - p.d) < 2.4 &&
          Math.abs(r.x - p.x) < 3.95,
      )
    } else {
      const r = p.target
      if (!r || r.finish) p.life = 0
      else {
        const dx = r.x - p.x,
          dd = r.d - p.d
        p.d += Math.sign(dd) * Math.min(Math.abs(dd), dt * 77)
        p.x += Math.sign(dx) * Math.min(Math.abs(dx), dt * 23)
        render(p, p.d, p.x, 1.17 + r.y, p.life)
        if (Math.abs(r.d - p.d) < 1.4 && Math.abs(r.x - p.x) < 1.6) victim = r
      }
    }
    if (victim) {
      victim.slow = oil ? 1.85 : 1.4
      victim.spinOut = 0.81
      p.life = 0
      onHit(victim, p.kind)
    }
    p.g.visible = p.life > 0
  }
}
export function itemFrame() {
  return pool.map((p) =>
    p.g.visible ? [p.d, p.x, p.g.position.y, p.life] : null,
  )
}
export function restoreItems(frame) {
  pool.forEach((p, i) => {
    const sample = frame[i]
    p.g.visible = !!sample
    if (sample)
      render(
        p,
        sample[0],
        sample[1],
        sample[2] - elevation(sample[0]),
        sample[3],
      )
  })
}
