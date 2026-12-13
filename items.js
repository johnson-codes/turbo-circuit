import * as T from 'three'
import { scene, put, elevation } from './world.js'
import * as audio from './audio.js'

const discLife = 10
const catalog = {
  Banana: [
    'Drop a peel',
    '#ffdc30',
    'M11 2h3l-1 6q0 5 9 8-5 3-9-1l-3 7-2-7-6 2q7-5 8-9Z',
  ],
  Slick: [
    'Drop behind you',
    '#c19aff',
    'M12 2C10 6 5 11 5 15a7 7 0 0014 0c0-4-5-9-7-13ZM8 15q0 3 3 4',
  ],
  Disc: [
    'Long-range throw',
    '#ff8960',
    'M2 14a10 5 -20 1 0 20 -5a10 5 -20 1 0 -20 5M9 13a3 2 -20 1 0 6 -2a3 2 -20 1 0 -6 2M2 18l4 -1M5 21l5 -2',
  ],
  Dash: [
    'Shield + turbo',
    '#43ecff',
    'M12 2L3 6v6q1 6 9 10q8-4 9-10V6ZM13 6l-4 6h6l-4 6',
  ],
}
let previous = ''
const slot = document.querySelector('#item')
const models = new Map()
export function model(kind) {
  const group = new T.Group()
  function part(geo, color, lit = false) {
    const m = new T.Mesh(
      geo,
      lit
        ? new T.MeshBasicMaterial({ color })
        : new T.MeshStandardMaterial({
            color,
            roughness: 0.22,
            metalness: 0.21,
          }),
    )
    group.add(m)
    return m
  }
  if (kind === 'Banana') {
    // Three folded ribbons curl away from the stem, with brown tips.
    for (let i = 0; i < 3; i++) {
      const geo = new T.PlaneGeometry(1, 1, 6, 20)
      const pos = geo.attributes.position
      for (let j = 0; j <= 20; j++)
        for (let k = 0; k <= 6; k++) {
          const t = j / 20,
            u = k / 3 - 1
          pos.setXYZ(
            j * 7 + k,
            u * (0.12 + 0.22 * Math.sin(t * Math.PI) - 0.09 * t),
            0.75 - 1.42 * Math.sin(t * 1.94) + 0.135 * u * u + 0.17 * t ** 8,
            0.075 + 1.16 * t ** 1.48,
          )
        }
      geo.computeVertexNormals()
      const peel = part(geo, 0xffc000)
      peel.material.side = T.DoubleSide
      peel.rotation.y = (i * Math.PI * 2) / 3
      const edge = part(new T.SphereGeometry(0.074, 8, 6), 0x69390a)
      edge.position.set(
        1.23 * Math.sin(peel.rotation.y),
        -0.41,
        1.23 * Math.cos(peel.rotation.y),
      )
    }
    const stem = part(new T.CylinderGeometry(0.115, 0.19, 0.59, 12), 0xffdc0c)
    stem.position.y = 0.807
    part(new T.CylinderGeometry(0.134, 0.13, 0.12, 12), 0x663712).position.y =
      1.136
  } else if (kind === 'Slick') {
    const profile = [
      [0, -0.92],
      [0.48, -0.81],
      [0.74, -0.53],
      [0.8, -0.21],
      [0.74, 0.12],
      [0.46, 0.55],
      [0.19, 0.92],
      [0, 1.35],
    ]
    part(
      new T.LatheGeometry(
        profile.map(([x, y]) => new T.Vector2(x, y)),
        32,
      ),
      0x8623ec,
    )
    const glint = part(new T.SphereGeometry(1, 12, 8), 0xfbeaff, true)
    glint.position.set(-0.36, 0.13, 0.63)
    glint.scale.set(0.1, 0.29, 0.07)
    glint.rotation.z = -0.46
    const band = part(new T.TorusGeometry(0.745, 0.058, 8, 32), 0xe5b1ff, true)
    band.rotation.x = Math.PI / 2
    band.position.y = -0.49
  } else if (kind === 'Disc') {
    const face = part(new T.SphereGeometry(1, 32, 16), 0xff4307)
    face.scale.set(1.24, 0.3, 1.24)
    for (const [radius, height] of [
      [1.14, 0.11],
      [0.51, 0.275],
    ]) {
      const rim = part(
        new T.TorusGeometry(radius, 0.073, 8, 36),
        0xffda3d,
        true,
      )
      rim.position.y = height
      rim.rotation.x = Math.PI / 2
    }
    part(new T.CylinderGeometry(0.34, 0.4, 0.67, 24), 0x411a28)
    for (let i = 0; i < 3; i++) {
      const a = (i * 2 * Math.PI) / 3
      const fin = part(new T.BoxGeometry(0.16, 0.07, 0.43), 0xfffbdd, true)
      fin.position.set(0.81 * Math.sin(a), 0.23, 0.81 * Math.cos(a))
      fin.rotation.y = a + 0.32
    }
  } else {
    const shield = new T.Shape()
    shield.moveTo(0, 1)
    shield.lineTo(0.88, 0.66)
    shield.quadraticCurveTo(0.95, -0.5, 0, -1.05)
    shield.quadraticCurveTo(-0.95, -0.5, -0.88, 0.66)
    shield.closePath()
    const geo = new T.ExtrudeGeometry(shield, {
      depth: 0.17,
      bevelThickness: 0.07,
      bevelSize: 0.085,
      bevelSegments: 3,
    })
    part(geo, 0x1cf7ff, true)
    const core = part(geo, 0x0055ba)
    core.scale.setScalar(0.84)
    core.position.z = 0.1
    const bolt = new T.Shape(
      [
        [0.31, 0.7],
        [-0.42, -0.05],
        [-0.07, -0.05],
        [-0.23, -0.68],
        [0.4, 0.14],
        [0.06, 0.14],
      ].map(([x, y]) => new T.Vector2(x, y)),
    )
    part(new T.ShapeGeometry(bolt), 0xffffdb, true).position.z = 0.36
  }
  return group
}
export function pickup(d, x, kind) {
  if (!models.has(kind)) {
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 72
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#091731'
    ctx.beginPath()
    ctx.roundRect(3, 3, 250, 66, 22)
    ctx.fill()
    ctx.strokeStyle = catalog[kind][1]
    ctx.lineWidth = 6
    ctx.stroke()
    ctx.textAlign = 'center'
    ctx.font = '48px "Racing Sans One"'
    ctx.fillStyle = 'white'
    ctx.fillText(kind.toUpperCase(), 128, 52, 228)
    const tex = new T.CanvasTexture(canvas)
    tex.colorSpace = T.SRGBColorSpace
    models.set(kind, {
      icon: model(kind),
      label: new T.SpriteMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
      }),
    })
  }
  const g = put(new T.Group(), d, x),
    art = models.get(kind),
    icon = art.icon.clone()
  const label = new T.Sprite(art.label)
  label.scale.set(2.42, 0.69, 1)
  g.add(icon, label)
  const ring = new T.Mesh(
    new T.RingGeometry(1.07, 1.22, 48),
    new T.MeshBasicMaterial({ color: catalog[kind][1], side: T.DoubleSide }),
  )
  ring.rotation.x = -Math.PI / 2
  ring.position.y = 0.08
  g.add(ring)
  scene.add(g)
  return {
    type: 'pickup',
    kind,
    d,
    x,
    g,
    animate(t) {
      icon.position.y = 1.48 + 0.14 * Math.sin(t * 3 + x)
      label.position.y = icon.position.y + 1.75
      if (kind === 'Disc')
        icon.rotation.set(0.64 + 0.12 * Math.sin(t * 3), t * 3.5, 0.05)
      else icon.rotation.y = 0.48 * Math.sin(t * 2 + x)
    },
  }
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
    air ? 'Flip now' : 'Drive into a pickup',
    '#cfddf6',
    'M12 3v18M3 12h18',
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
  if (!oil) {
    g.add(model(kind))
    return { kind, g, life: 0 }
  }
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
  return { kind, g, body, life: 0 }
}
const pool = [
  ...Array(3).fill('Slick'),
  ...Array(4).fill('Disc'),
  ...Array(10).fill('Banana'),
].map(effect)
export function resetItems() {
  for (const p of pool) {
    p.life = 0
    p.g.visible = false
    p.target = null
  }
}
export function launch(kind, player, racers) {
  const trap = kind !== 'Disc'
  const p = pool
    .filter((p) => p.kind === kind)
    .sort((a, b) => a.life - b.life)[0]
  p.owner = player
  p.target = null
  if (!trap) {
    const rivals = racers
      .filter((r) => r !== player && !r.finish)
      .sort((a, b) => Math.abs(a.d - player.d) - Math.abs(b.d - player.d))
    p.target = rivals.find((r) => r.d > player.d) || rivals[0]
  }
  p.d = player.d - (trap ? 2.8 : 0)
  p.x = player.x + (trap ? 0 : player.x > 0 ? -1.48 : 1.48)
  p.height = player.y
  p.life = trap ? 10 : discLife
  p.g.visible = true
  if (player.i) return
  if (kind === 'Banana') {
    audio.note(730, 0.22, 195, 0, 0.22, 'triangle')
    audio.note(270, 0.19, 520, 0.16, 0.14)
  } else if (trap) {
    audio.note(390, 0.42, 64, 0, 0.28, 'triangle')
    audio.rush(0.55, 1200, 210)
  } else {
    audio.rush(0.58, 400, 3800)
    audio.note(350, 0.44, 1450)
  }
  return p.target
}

function render(p, d, x, y, age) {
  put(p.g, d, x, y)
  if (p.kind === 'Banana') {
    p.g.scale.set(1.06, 0.75, 1.06)
    p.g.rotation.z = 0
    return
  }
  const oil = p.kind === 'Slick'
  p.g.scale.set(oil ? 3.25 : 0.83, 1, oil ? 2.25 : 0.83)
  p.g.rotation.z = oil ? 0 : 0.23 * Math.sin(age * 6)
  if (!oil) p.g.children[0].rotation.set(0.33, age * 18, 0)
}
export function stepItems(dt, racers, onHit) {
  for (const p of pool) {
    if (!p.life) continue
    const oil = p.kind === 'Slick'
    p.life = Math.max(0, p.life - dt)
    let victim
    if (p.kind !== 'Disc') {
      render(p, p.d, p.x, oil ? 0.09 : 0.52, p.life)
      victim = racers.find(
        (r) =>
          r !== p.owner &&
          !r.peel &&
          !r.finish &&
          r.y < 0.55 &&
          Math.abs(r.d - p.d) < 2.4 &&
          Math.abs(r.x - p.x) < (oil ? 3.95 : 2.08),
      )
    } else {
      const r = p.target
      if (!r || r.finish) p.life = 0
      else {
        const dx = r.x - p.x,
          dd = r.d - p.d
        p.d += Math.sign(dd) * Math.min(Math.abs(dd), dt * 106)
        p.x += Math.sign(dx) * Math.min(Math.abs(dx), dt * 32)
        const age = discLife - p.life
        const arc = Math.max(0, 1 - age / 0.48)
        render(
          p,
          p.d,
          p.x,
          1.17 + r.y + arc * (p.height + 1.23 + Math.sin(age * 7) * 1.85),
          p.life,
        )
        if (Math.abs(r.d - p.d) < 1.4 && Math.abs(r.x - p.x) < 1.6) victim = r
      }
    }
    if (victim) {
      if (p.kind !== 'Banana') {
        victim.slow = oil ? 1.85 : 1.4
        victim.spinOut = 0.81
      }
      p.life = 0
      onHit(victim, p.kind, pool.indexOf(p), p.owner)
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
