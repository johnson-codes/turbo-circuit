import '@fontsource/racing-sans-one/latin-400.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/barlow-condensed/latin-500.css'
import './style.css'
import * as T from 'three'
import {
  scene,
  camera,
  renderer,
  stadium,
  kart,
  put,
  frame,
  names,
  length,
  prop,
  crowdTime,
  box,
  random,
} from './world.js'
const $ = (s) => document.querySelector(s),
  hud = $('#hud'),
  menu = $('#menu'),
  panel = $('aside')
const { sin, cos, PI, abs, min, max } = Math,
  clamp = (x, l, h) => min(h, max(l, x))
await document.fonts.load('64px "Racing Sans One"')
stadium()
const racers = names.map((name, i) => ({ ...kart(i), name, i }))
const player = racers[0],
  props = []
for (const [d, x] of [
  [85, 0],
  [258, -3],
  [430, 3],
  [length - 64, 0],
])
  props.push(prop('ramp', d, x))
for (const d of [37, 167, 309, 489, length - 27])
  for (const x of [-6, 0, 6]) props.push(prop('box', d, x))
for (const [d, x] of [
  [64, 5],
  [138, -3],
  [194, 0],
  [223, 4],
  [336, -5],
  [398, 0],
  [473, 4],
  [522, -2],
])
  props.push(prop('crate', d, x))
function resize() {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(min(devicePixelRatio, 1.55))
  renderer.setSize(innerWidth, innerHeight)
}
resize()
onresize = () => {
  resize()
  if (state === 'menu') title()
}
function title() {
  scene.getObjectByName('arch').visible = false
  props.forEach((p) => (p.g.visible = false))
  racers.forEach(({ root, shade }, i) => {
    const d = 49 - [0, 8, 6, 12, 11, 18, 15, 22][i],
      x = [0, 0.2, -3, 4, -6, 6, -1, 3][i]
    root.visible = shade.visible = i < 2
    put(root, d, x)
    if (!i) root.rotation.y -= 1.02
    put(shade, d, x, 0.04)
  })
  const narrow = camera.aspect <= 1
  const point = (x, y, z) =>
    new T.Vector3(x, y, z)
      .applyAxisAngle(new T.Vector3(0, 1, 0), frame(49).a)
      .add(player.root.position)
  camera.fov = narrow ? 59 : 40
  camera.updateProjectionMatrix()
  camera.position.copy(
    point(3.42, 2.01, -6.55).lerp(
      point(4.2, 2.3, -8.2),
      narrow ? 1 : clamp((1.55 - camera.aspect) * 1.9, 0, 1),
    ),
  )
  camera.lookAt(
    narrow
      ? point(0, 3.65, 0)
      : point(camera.aspect * 1.12, 1.43, camera.aspect * 0.59),
  )
}
title()
renderer.render(scene, camera)
import * as audio from './audio.js'
let state = 'menu',
  time = 0,
  clock = 0,
  count = 0,
  flashUntil = 0,
  rank = [],
  item = '',
  steer = 0,
  charge = 0,
  drift = 0,
  shield = 0,
  boost = 0,
  shake = 0
const bubble = new T.Mesh(
  new T.SphereGeometry(2, 26, 16),
  new T.MeshBasicMaterial({
    color: 0x44ecff,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  }),
)
bubble.position.y = 1.18
player.root.add(bubble)
bubble.visible = false
const keys = new Set(),
  held = (...codes) => codes.some((k) => keys.has(k))
const particles = Array.from({ length: 150 }, () => ({
  m: box(scene, 0xffffff, 0, -5, 0, 0.14, 0.14, 0.14),
  life: 0,
}))
particles.forEach(({ m }) => {
  m.material = new T.MeshBasicMaterial()
  m.visible = false
})
let cursor = 0
function burst(r, n, color, height = 1) {
  for (let i = 0; i < n; i++) {
    const p = particles[cursor++ % particles.length],
      m = p.m
    m.visible = true
    m.position.copy(r.root.position)
    m.position.y += height
    m.material.color.set(color || new T.Color().setHSL(random(), 1, 0.58))
    p.life = n > 50 ? 2 : 0.54
    p.v = new T.Vector3(random() * 12 - 6, random() * 8, random() * 12 - 6)
    m.scale.setScalar(n > 10 ? 1.7 : 0.85)
  }
}
function flash(s, t = 1) {
  $('#flash').textContent = s
  flashUntil = clock + t
}
function start() {
  scene.getObjectByName('arch').visible = true
  audio.init()
  state = 'count'
  time = -3
  count = 4
  keys.clear()
  panel.hidden = menu.hidden = true
  hud.hidden = false
  steer = charge = drift = shield = boost = shake = 0
  item = ''
  racers.forEach((r, i) => {
    const k = (i + 7) % 8
    Object.assign(r, {
      d: -3 - k * 3.8,
      x: k % 2 ? 2 : -2,
      speed: 0,
      vy: 0,
      y: 0,
      trick: false,
      finish: 0,
      slow: 0,
    })
    r.root.rotation.set(0, 0, 0)
    r.head.rotation.set(0, 0, 0)
  })
  props.forEach((p) => {
    p.g.visible = true
    p.cool = 0
  })
  particles.forEach((p) => {
    p.life = 0
    p.m.visible = false
  })
  camera.fov = 56
  camera.updateProjectionMatrix()
  update(0)
  display()
}
function turbo(t) {
  boost = max(boost, t)
  flash('TURBO!', 0.85)
  audio.note(150, 0.6, 1150, 0, 0.19, 'triangle')
}
function use() {
  if (player.vy && player.trick) return
  if (player.vy && !player.trick) {
    player.trick = true
    player.spin = 0
    audio.chord([392, 523, 784])
    flash('FLIP!', 0.6)
    return
  }
  if (!item) return
  if (item === 'Turbo') turbo(2.6)
  if (item === 'Shield') {
    shield = 7
    flash('SHIELD UP')
    audio.chord([440, 660, 880])
  }
  if (item === 'Pulse') {
    racers.slice(1).forEach((r) => {
      if (!r.finish && abs(r.d - player.d) < 75) {
        r.slow = 2.6
        burst(r, 15, 0xb558ff)
      }
    })
    burst(player, 32, 0xb558ff)
    flash('PULSE!')
    audio.note(880, 0.5, 55)
  }
  item = ''
}
function interact(r, old, dt) {
  const me = r === player
  for (const p of props) {
    if (!p.g.visible || abs(r.x - p.x) > (p.type === 'ramp' ? 3.35 : 1.65))
      continue
    const d = p.d + length * Math.round((r.d - p.d) / length)
    if (p.type === 'ramp') {
      if (r.d >= d - 6 && r.d < d && r.y <= 1.4 && !r.vy)
        r.y = (r.d - d + 6) * 0.19
      if (old < d && r.d >= d && r.speed > 9) {
        r.y = 1.2
        r.vy = 9
        if (me) {
          audio.note(320, 0.28, 750)
          flash('E  •  TRICK', 0.78)
        }
      }
    } else if (abs(r.d - d) < 1.1 && r.y < 1.55) {
      if (p.type === 'box') {
        if (!me || item) continue
        item = ['Shield', 'Turbo', 'Pulse'][Math.floor(random() * 3)]
        flash(item.toUpperCase() + '!', 0.75)
        audio.chord([523, 659, 784])
        burst(r, 18, 0x56ffff)
      } else {
        if (!me) continue
        burst(r, 27, 0xff9130)
        audio.note(170, 0.32, 30, 0, 0.46, 'triangle')
        if (!shield && !boost) {
          shake = 0.35
          r.speed *= 0.49
          flash('CRASH!', 0.6)
        }
      }
      p.g.visible = false
      p.cool = 4
    }
  }
  if (r.y > 0 || r.vy) {
    if (
      !r.vy &&
      props.some(
        (p) =>
          p.type === 'ramp' &&
          abs(r.x - p.x) < 3.35 &&
          (r.d + length) % length >= p.d - 6 &&
          (r.d + length) % length < p.d,
      )
    )
      return
    r.vy -= 21 * dt
    r.y += r.vy * dt
    if (r.trick) r.spin += dt
    if (r.y <= 0) {
      r.y = r.vy = 0
      if (r.trick) {
        turbo(1.7)
        r.trick = false
      }
    }
  }
}
function drive(dt) {
  const r = player,
    turn =
      Number(held('ArrowRight', 'KeyD')) - Number(held('ArrowLeft', 'KeyA'))
  steer += (turn - steer) * (1 - Math.exp(-10 * dt))
  boost = max(0, boost - dt)
  shield = max(0, shield - dt)
  shake = max(0, shake - dt)
  const gas = held('ArrowUp', 'KeyW'),
    brake = held('ArrowDown', 'KeyS')
  if (
    !drift &&
    held('Space', 'ShiftLeft', 'ShiftRight') &&
    turn &&
    r.speed > 11 &&
    !r.y
  )
    drift = turn
  if (drift && (!held('Space', 'ShiftLeft', 'ShiftRight') || r.speed < 9)) {
    if (charge >= 0.5) turbo(0.45 + charge * 0.88)
    charge = drift = 0
  }
  if (drift) {
    charge = min(2, charge + dt)
    burst(r, 2, charge > 1.3 ? 0xffaa00 : 0x35ffff, 0.24)
  }
  if (boost) burst(r, 2, 0xffcc19, 0.35)
  r.speed = clamp(
    r.speed + (brake ? -37 : boost ? 35 : gas ? 15 : -10) * dt,
    0,
    boost ? 54 : max(36, r.speed - dt * 19),
  )
  const a = frame(r.d).a,
    b = frame(r.d + 3).a
  const slip = (sin(b - a) / 3) * r.speed * r.speed * 0.119
  r.x +=
    dt *
    (min(1, r.speed / 12) * (steer * (drift ? 6 : 10) + drift * 1.7) + slip)
  if (abs(r.x) > 8.65) {
    r.x = clamp(r.x, -8.25, 8.25)
    if (!shield && !boost) {
      r.speed = max(0, r.speed - 5)
      if (!shake && r.speed > 12) {
        shake = 0.15
        audio.note(90, 0.12, 35)
      }
    }
  }
}
function update(dt) {
  time += dt
  if (state === 'count') {
    const n = Math.ceil(-time)
    if (n !== count) {
      count = n
      flash(n > 0 ? n : 'GO!', 0.87)
      audio.note(n > 0 ? 480 : 960, 0.4)
    }
    if (time >= 0) {
      state = 'race'
      audio.cheer()
    }
  }
  if (state === 'race') {
    drive(dt)
    for (const r of racers) {
      if (r.finish) continue
      const old = r.d
      if (r.i) {
        r.slow = max(0, r.slow - dt)
        const target = 30 + r.i * 0.86 + sin(time * 0.83 + r.i) * 2
        r.speed = min(r.speed + dt * (10 + r.i * 0.6), r.slow ? 14 : target)
        const lane = 5.9 * sin(r.d * 0.023 + r.i * 2.4)
        r.x += clamp(lane - r.x, -4 * dt, 4 * dt)
        if (abs(r.d - player.d) < 3 && abs(r.x - player.x) < 2.28)
          r.x = clamp(player.x + (r.x > player.x ? 2.3 : -2.3), -8.6, 8.6)
      }
      r.d += r.speed * dt
      interact(r, old, dt)
      if (r.d >= 3 * length) {
        r.finish = time - (r.d - 3 * length) / r.speed
        r.d = 3 * length
        r.root.visible = r.shade.visible = false
      } else if (
        !r.i &&
        old > 0 &&
        Math.floor(old / length) !== Math.floor(r.d / length)
      ) {
        flash(r.d >= 2 * length ? 'FINAL LAP' : 'LAP 2')
        audio.cheer()
        audio.chord([523, 784, 1047])
      }
    }
  }
  for (const r of racers) {
    r.root.visible = r.shade.visible = !r.finish
    put(r.root, r.d, r.x, r.y)
    put(r.shade, r.d, r.x, 0.04)
    r.root.rotation.order = 'YXZ'
    r.root.rotation.x = r.vy * 0.024
    r.root.rotation.z = r.trick ? min(1, r.spin / 0.82) * 2 * PI : 0
    if (!r.i) {
      r.root.rotation.y -= steer * 0.14 + drift * 0.29
      r.head.rotation.z = -steer * 0.12
    }
    r.head.position.y = 1.99 + sin(clock * 13 + r.i) * 0.018
  }
  rank = [...racers].sort((a, b) => b.d - a.d || a.finish - b.finish)
  if (player.finish) {
    finish()
    return
  }
  const r = player
  const back = frame(r.d - 7.35, r.x * 0.93).v,
    front = frame(r.d + 7, r.x * 0.79).v
  camera.position.copy(back)
  camera.position.y = 4.15 + r.y * 0.55 + shake * (random() - 0.5)
  front.y = 1.05 + r.y * 0.4
  camera.lookAt(front)
  camera.fov += ((boost ? 70 : 56) - camera.fov) * min(1, dt * 6)
  camera.updateProjectionMatrix()
}
const map = $('#map').getContext('2d'),
  path = new Path2D()
for (let i = 0; i <= 170; i++) {
  const { v } = frame((i * length) / 170)
  path.lineTo(v.x + 150, v.z + 150)
}
function display() {
  const pos = rank.indexOf(player) + 1
  $('#place').innerHTML =
    pos + (['', 'st', 'nd', 'rd'][pos] || 'th') + ' <small>/ 8</small>'
  $('#lap').textContent =
    'LAP  ' + clamp(1 + Math.floor(player.d / length), 1, 3) + ' / 3'
  $('#speed').innerHTML =
    Math.round(player.speed * 3.6) + ' <small>KM/H</small>'
  $('#item').textContent = drift
    ? 'DRIFT  ' + Math.floor(charge * 50) + '%'
    : (shield ? '◈ ' + Math.ceil(shield) + 's  ' : '') +
      (item ? '[E] ' + item : '[E]  —')
  map.clearRect(0, 0, 300, 300)
  map.lineWidth = 19
  map.strokeStyle = '#061536bb'
  map.stroke(path)
  map.lineWidth = 9
  map.strokeStyle = '#fff'
  map.stroke(path)
  for (let i = 7; i >= 0; i--) {
    const r = racers[i],
      v = r.root.position
    map.beginPath()
    map.arc(v.x + 150, v.z + 150, i ? 6 : 12, 0, PI * 2)
    map.fillStyle = i ? '#32418c' : '#ff2637'
    map.fill()
    map.strokeStyle = i ? 'white' : '#ffed32'
    map.lineWidth = i ? 2 : 5
    map.stroke()
  }
}
function modal(title, body, actions) {
  panel.hidden = false
  panel.innerHTML = '<article><h2>' + title + '</h2>' + body + '</article>'
  for (const [label, fn] of actions) {
    const button = document.createElement('button')
    button.textContent = label
    if (label === actions[0][0]) button.className = 'start'
    button.onclick = fn
    panel.firstChild.append(button)
  }
}
function home() {
  state = 'menu'
  menu.hidden = false
  hud.hidden = panel.hidden = true
  racers.forEach((r) => {
    r.root.visible = r.shade.visible = true
    r.root.rotation.set(0, 0, 0)
    r.head.rotation.z = 0
  })
  particles.forEach((p) => {
    p.life = 0
    p.m.visible = false
  })
  props.forEach((p) => {
    p.cool = 0
    p.g.visible = true
  })
  title()
}
function finish() {
  state = 'results'
  hud.hidden = true
  audio.cheer()
  audio.chord([523, 659, 784, 1047, 784, 1047])
  burst(player, 145, 0, 3)
  const pos = rank.indexOf(player) + 1
  const fmt = (t) =>
    Math.floor(t / 60) + ':' + (t % 60).toFixed(2).padStart(5, '0')
  const rows = rank
    .map(
      (r, i) =>
        '<div class="row" style="color:' +
        (r.i ? 'white' : '#ffdd23') +
        '"><span>' +
        (i + 1) +
        '　' +
        r.name +
        (!r.i ? '  •  YOU' : '') +
        '</span><span>' +
        (r.finish ? fmt(r.finish) : Math.ceil(3 * length - r.d) + ' m left') +
        '</span></div>',
    )
    .join('')
  modal(pos === 1 ? 'VICTORY!' : 'FINISH • ' + pos + ' / 8', rows, [
    ['Race again', start],
    ['Main menu', home],
  ])
}
function pause() {
  if (state === 'paused') {
    state = time < 0 ? 'count' : 'race'
    panel.hidden = true
    return
  }
  if (!['race', 'count'].includes(state)) return
  state = 'paused'
  keys.clear()
  audio.sound(0, 0, false)
  modal(
    'PAUSED',
    '<p>WASD / arrows to drive • Space to drift<br>E to use item or trick in the air</p>',
    [
      ['Resume', pause],
      ['Restart', start],
      ['Main menu', home],
    ],
  )
}
$('#help').onclick = () =>
  modal(
    'HOW TO PLAY',
    [
      ['Accelerate / brake', 'W / S　or　↑ / ↓'],
      ['Steer', 'A / D　or　← / →'],
      ['Drift through a turn', 'Hold Space'],
      ['Use item / aerial flip', 'E'],
      ['Pause', 'Esc'],
    ]
      .map(
        ([a, b]) =>
          '<div class="row"><span>' + a + '</span><span>' + b + '</span></div>',
      )
      .join('') +
      '<p>Your kart follows the course. Steer into bends to stay off the walls. Release a drift above 25% for a boost.</p><p>Hit orange ramps and flip for a landing boost. Smash crates at turbo speed or with a shield to avoid slowing down.</p><p>Collect ? boxes for Turbo, Shield or Pulse. Pulse slows nearby rivals.</p>',
    [['Got it', home]],
  )
$('#start').onclick = start
$('#pause').onclick = pause
function icon() {
  $('#audio').innerHTML =
    '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 4V5L7 9Z ' +
    (audio.enabled ? 'M16 8q4 4 0 8M19 5q7 7 0 14' : 'M16 9l6 6m0-6-6 6') +
    '"/></svg>'
}
icon()
$('#audio').onclick = () => {
  audio.toggle()
  icon()
  audio.note(660)
}
$('#full').onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen()
function press(k) {
  keys.add(k)
  if (k === 'KeyE' && state === 'race') use()
  if (k === 'Escape' || k === 'KeyP') {
    if (state === 'menu') home()
    else pause()
  }
  if (k === 'Enter' && state === 'menu' && panel.hidden) start()
}
onkeydown = (e) => {
  if (e.target.tagName === 'BUTTON' && e.code === 'Enter') return
  if (
    ['Space', 'ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft'].includes(
      e.code,
    )
  )
    e.preventDefault()
  if (!e.repeat) press(e.code)
}
onkeyup = (e) => keys.delete(e.code)
onblur = () => {
  keys.clear()
  if (state === 'race' || state === 'count') pause()
}
for (const b of document.querySelectorAll('[data-key]')) {
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId)
    press(b.dataset.key)
  }
  b.onlostpointercapture = () => keys.delete(b.dataset.key)
}
let last = performance.now()
function loop(now) {
  const dt = min(0.12, max(0, (now - last) / 1000))
  last = now
  if (state !== 'paused') {
    clock += dt
    crowdTime.value = clock
    if (state === 'menu') {
      player.head.rotation.y = 0.12 * sin(clock * 1.4) + 0.21
      player.head.rotation.z = 0.04 * sin(clock * 2)
      player.head.position.y = 1.99 + 0.025 * sin(clock * 3)
    }
    if (state === 'race' || state === 'count') {
      for (let t = dt; t > 0 && state !== 'results'; t -= 1 / 60)
        update(min(t, 1 / 60))
    }
    if (state === 'race' || state === 'count') display()
    if (clock > flashUntil) $('#flash').textContent = ''
    for (const p of props) {
      if (p.cool > 0 && (p.cool -= dt) <= 0) p.g.visible = true
      if (p.type === 'box') {
        p.g.rotation.y = clock * 1.8 + p.x
        p.g.position.y = 1.23 + 0.19 * sin(clock * 3 + p.x)
      }
    }
    for (const p of particles)
      if (p.life > 0) {
        p.m.position.addScaledVector(p.v, dt)
        p.v.y -= 14 * dt
        p.m.rotation.x += dt * 10
        p.m.rotation.y += dt * 5
        p.life -= dt
        p.m.visible = p.life > 0
      }
    bubble.visible = shield > 0 && state === 'race'
    audio.sound(player.speed || 0, drift, state === 'race')
    renderer.render(scene, camera)
  }
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
