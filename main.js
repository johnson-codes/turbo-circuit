import * as rewards from './rewards.js'
import { setupDifficulty, rivalStep, difficulty } from './difficulty.js'
import {
  pickup,
  launch as deploy,
  stepItems,
  resetItems,
  showItem,
} from './items.js'
import { animateFace, resetFace, reaction, portrait } from './expression.js'
import { speaking } from './show.js'
import { spectacle, exhaust, impactView, flipPose } from './effects.js'
import { garage } from './garage.js'
import * as reel from './replay.js'
import { say, clearShow, show, celebrate, hush } from './show.js'
import { slope, elevation, weatherFrame } from './world.js'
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
  updateFans,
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
setupDifficulty()
const racers = names.map((name, i) => ({
  ...kart(i, { body: i % 3, tires: i % 3 }),
  name,
  i,
}))
const player = racers[0],
  props = []
for (const [d, x] of [
  [85, 0],
  [258, -3],
  [430, 3],
  [length - 64, 0],
])
  props.push(prop('ramp', d, x))
// Every gate offers all four choices. Rotate the lanes at the next gate.
const lanes = ['Slick', 'Disc', 'Dash', 'Banana']
for (const [i, d] of [
  37,
  133,
  210,
  309,
  393,
  489,
  586,
  length - 27,
].entries()) {
  for (const [j, x] of [-6.9, -2.3, 2.3, 6.9].entries())
    props.push(pickup(d, x, lanes[(i + j) % lanes.length]))
}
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
  if (state === 'menu' || state === 'results') title()
}
function title() {
  scene.getObjectByName('arch').visible = false
  props.forEach((p) => (p.g.visible = false))
  racers.forEach(({ root, shade }, i) => {
    const d = 49 - [0, 8, 6, 12, 11, 18, 15, 22][i],
      x = [0, 0.2, -3, 4, -6, 6, -1, 3][i]
    root.visible = shade.visible = i < 2
    put(root, d, x)
    if (!i) root.rotation.y -= 1.17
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
    point(3.96, 2.22, -7.6).lerp(
      point(4.2, 2.3, -8.2),
      narrow ? 1 : clamp((1.55 - camera.aspect) * 1.9, 0, 1),
    ),
  )
  const showroom = !narrow && !$('#garage').hidden
  if (showroom) camera.position.lerp(player.root.position, -0.15)
  camera.lookAt(
    narrow
      ? point(0, 3.65, 0)
      : point(
          camera.aspect * (showroom ? 1.46 : 1.12),
          1.06,
          camera.aspect * (showroom ? 0.76 : 0.59),
        ),
  )
}
title()
weatherFrame(camera, 0)
updateFans(camera)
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
const rotateGarage = garage(racers, bubble, title, home, start, () => clock)
let draft = 0,
  prevPlace = 8,
  eventEnd = 0,
  bestJump = 0,
  launch = 0
function eventLabel(text, duration = 1.4) {
  $('#event').textContent = text
  eventEnd = clock + duration
}
const tracks = new T.InstancedMesh(
  new T.PlaneGeometry(0.21, 1.48).rotateX(-PI / 2),
  new T.MeshBasicMaterial({
    color: 0x101016,
    transparent: true,
    opacity: 0.54,
    depthWrite: false,
  }),
  300,
)
tracks.frustumCulled = false
tracks.count = 0
scene.add(tracks)
let trace = 0,
  lastMark = -10
const tread = new T.Object3D()
function skid(r) {
  if (r.y || r.d - lastMark < 0.72) return
  lastMark = r.d
  for (const side of [-1, 1]) {
    put(tread, r.d - 1, r.x + side - 0.36 * drift, 0.049)
    tread.rotation.y -= steer * 0.17
    tread.updateMatrix()
    tracks.setMatrixAt(trace++ % 300, tread.matrix)
    tracks.count = min(300, trace)
  }
  tracks.instanceMatrix.needsUpdate = true
}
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
    if (n === 2)
      m.position.add(
        new T.Vector3((i ? 1 : -1) * 0.88, 0, 1.15).applyQuaternion(
          r.root.quaternion,
        ),
      )
    m.position.y += height
    m.material.color.set(color || new T.Color().setHSL(random(), 1, 0.58))
    p.life = n > 50 ? 2 : n === 2 ? 0.14 : 0.54
    p.v = new T.Vector3(random() * 12 - 6, random() * 8, random() * 12 - 6)
    // Unit geometry is shared. Set absolute sizes in metres, not multipliers.
    if (n === 2) m.scale.set(0.033, 0.033, 0.109)
    else m.scale.setScalar(n > 50 ? 0.094 : 0.14)
  }
}
function flash(s, t = 1) {
  $('#flash').textContent = s
  flashUntil = clock + t
}
function start() {
  scene.getObjectByName('arch').visible = true
  audio.init()
  clearShow()
  reel.resetFilm()
  rewards.begin(difficulty(), $('#weather').textContent)
  $('#garage').hidden = true
  crash = null
  safeUntil = 0
  tracks.count = trace = draft = bestJump = launch = 0
  lastMark = -100
  prevPlace = 8
  leadSince = null
  nextBoast = 0
  eventLabel('', 0)
  state = 'count'
  time = -3
  count = 4
  keys.clear()
  panel.hidden = menu.hidden = true
  hud.hidden = false
  $('#racerName').textContent = player.alias || player.name
  steer = charge = drift = shield = boost = shake = 0
  item = ''
  resetItems()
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
      spinOut: 0,
      nextPickup: 0,
      peel: null,
      dropAt: 0,
    })
    for (const w of r.wheels) w.rotation.set(0, 0, 0)
    r.root.rotation.set(0, 0, 0)
    resetFace(r.head)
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
  say(player, 'grid', clock, true)
  display()
}
let crash = null,
  safeUntil = 0
function rollover(r) {
  if (
    crash ||
    shield ||
    boost ||
    time < safeUntil ||
    r.speed < 12 ||
    r.d > 3 * length - 24
  )
    return false
  crash = { age: 0, from: r.x, side: r.x > 0 ? -1 : 1 }
  r.trick = false
  boost = drift = charge = steer = draft = launch = r.vy = 0
  r.speed = 13
  audio.collision()
  hush()
  reaction(r.head, 'impact', clock)
  reel.mark(time + 0.46, 'Barrel roll', 14)
  burst(r, 42, 0xffb22a, 0.35)
  eventLabel('IMPACT CAM', 1.85)
  flash('', 0)
  return true
}
function peelPose(r, slip) {
  const u = min(1, slip.age / 1.22)
  r.root.rotation.y += slip.side * PI * 2 * u
  const hop = clamp((slip.age - 0.33) / 0.83, 0, 1)
  flipPose(r, { age: hop * 0.94, side: slip.side })
  if (r.i) r.root.position.y += 1.7 * sin(PI * hop)
}
const landingTime = () => (crash.peel ? 1.16 : 0.94)
$('#recovery').onclick = () => {
  if (state === 'race' && crash) tryRecovery()
}
function tryRecovery() {
  if (crash.tried || crash.age < 0.25) return
  crash.tried = true
  crash.perfect = Math.abs(crash.age - landingTime()) <= 0.155
  audio.note(crash.perfect ? 710 : 195, 0.22, crash.perfect ? 1240 : 120)
}
function recoveryMeter() {
  const bar = $('#recovery')
  bar.hidden = !crash
  if (!crash) return
  const delta = crash.age - landingTime()
  const ready = Math.abs(delta) <= 0.155
  bar.classList.toggle('ready', crash.perfect || (!crash.tried && ready))
  bar.querySelector('strong').textContent = crash.perfect
    ? 'PERFECT!'
    : crash.tried || delta > 0.155
      ? 'AUTO RECOVERY'
      : ready
        ? 'SPACE OR TAP NOW!'
        : 'SPACE OR TAP IN GREEN'
  bar.querySelector('i').style.left = clamp(70 + delta * 75, 0, 100) + '%'
}
function recover(r, dt) {
  crash.age += dt
  if (!crash.cued && crash.age >= landingTime() - 0.155) {
    crash.cued = true
    if (!crash.tried) audio.note(940, 0.14, 1080)
  }
  const u = min(1, crash.age / 0.94)
  r.y = crash.peel
    ? 1.7 * sin(PI * clamp((crash.age - 0.33) / 0.83, 0, 1))
    : 10.8 * u * (1 - u)
  const w = min(1, crash.age / 1.38)
  r.x = crash.from * (1 - w * w * (3 - 2 * w))
  r.speed = 13 - 7 * u + max(0, crash.age - 0.94) * 13
  if (crash.age >= (crash.peel ? 1.16 : 0.94) && !crash.landed) {
    crash.landed = true
    audio.impact(1.32)
    shake = 0.32
    burst(r, 18, 0xaaa596, 0.14)
  }
  if (crash.age >= 1.38) {
    const perfect = crash.perfect
    if (perfect) {
      r.speed = 23
      audio.chord([440, 660, 880])
      burst(r, 22, 0x4affe3, 0.34)
    }
    crash = null
    safeUntil = time + 1.45
    eventLabel(perfect ? 'PERFECT RECOVERY' : 'BACK ON TRACK', 0.9)
  }
}
function turbo(t) {
  audio.rush(0.89, 280, 4300, 0.92)
  boost = max(boost, t)
  flash('TURBO!', 0.85)
  audio.note(110, 0.61, 1240, 0, 0.28, 'triangle')
  audio.note(75, 0.32, 34, 0, 0.5)
  audio.note(460, 0.68, 1930, 0.06, 0.075, 'sawtooth')
  reel.mark(time, 'Turbo surge', 5)
}
function flip() {
  if (crash || !player.vy || player.trick) return
  reel.mark(time, 'Aerial flip', 12)
  player.trick = true
  player.spin = 0
  audio.chord([392, 523, 784])
  flash('FLIP!', 0.6)
}
function use() {
  if (crash) return
  if (!item) return flip()
  const kind = item
  item = ''
  if (kind === 'Dash') {
    shield = 3
    turbo(1.05)
    flash('SHIELD DASH!', 0.76)
    audio.chord([440, 660, 880])
  } else {
    const target = deploy(kind, player, racers)
    reel.launchView(time, player, kind, target)
    flash(
      kind === 'Disc'
        ? 'DISC AWAY!'
        : kind === 'Banana'
          ? 'PEEL DROPPED!'
          : 'SLICK DOWN!',
      0.7,
    )
  }
}
$('#item').onclick = () => {
  if (state === 'race') use()
}
function hit(r, kind, slot, owner) {
  if (owner === player) {
    rewards.award('Hit')
    reel.itemHit(time, r, slot, kind)
  }
  if (kind === 'Banana') {
    if (r === player) {
      if (!rollover(r)) return
      crash.peel = true
    } else {
      r.peel = { age: 0, side: r.x > 0 ? -1 : 1 }
      r.slow = 2.4
      r.spinOut = 0
      reaction(r.head, 'impact', clock)
    }
    burst(r, 25, 0xffdf22)
    if (owner !== player && r !== player) return
    audio.rush(0.56, 2450, 440, 0.68)
  }

  burst(r, 18, kind === 'Slick' ? 0xb558ff : 0xff9428)
  audio.impact(0.72)
  eventLabel(kind.toUpperCase() + ' HIT  •  ' + r.name)
  reel.mark(time + 0.27, kind + ' hit • ' + r.name, 10, r.i)
}
// Resolve a contested lane by crossing time within the physics step.
function collect(dt) {
  for (const p of props) {
    if (p.type !== 'pickup' || !p.g.visible) continue
    let first,
      earliest = Infinity
    for (const r of racers) {
      if (r.finish || r.d < 0 || (r.i ? time < r.nextPickup : crash || item))
        continue
      const dx = Math.abs(r.x - p.x)
      if (dx > (r.i ? 1.38 : 2.3) || (dx === 2.3 && r.x < p.x)) continue
      const gap = (r.d % length) - p.d
      if (gap < 0 || gap >= r.speed * dt) continue
      const arrival = 1 - gap / (r.speed * dt)
      if (arrival < earliest) {
        first = r
        earliest = arrival
      }
    }
    if (!first) continue
    p.g.visible = false
    p.cool = 4
    if (first.i) {
      if (p.kind === 'Banana' && difficulty() !== 'Easy')
        first.dropAt = time + 1.15
      first.nextPickup = time + 3.6
      if (Math.abs(first.d - player.d) < 55) burst(first, 6, 0x56ffff)
    } else {
      item = p.kind
      flash(item.toUpperCase() + '!', 0.75)
      audio.chord([523, 659, 784])
      burst(first, 18, 0x56ffff)
    }
  }
}
function interact(r, old, dt) {
  const me = r === player
  for (const p of props) {
    if (
      p.type === 'pickup' ||
      !p.g.visible ||
      abs(r.x - p.x) > (p.type === 'ramp' ? 3.35 : 1.65)
    )
      continue
    const d = p.d + length * Math.round((r.d - p.d) / length)
    if (p.type === 'ramp') {
      if (r.d >= d - 6 && r.d < d && r.y <= 1.4 && !r.vy)
        r.y = (r.d - d + 6) * 0.19
      if (old < d && r.d >= d && r.speed > 9) {
        r.y = 1.2
        r.vy = 9
        if (me) {
          launch = time
          reel.mark(time + 0.4, 'Big air', 7)
          audio.note(320, 0.28, 750)
          flash(item ? 'SPACE  •  FLIP' : 'E  •  FLIP', 0.78)
        }
      }
    } else if (me && abs(r.d - d) < 1.1 && r.y < 1.55) {
      burst(r, 27, 0xff9130)
      audio.impact()
      reel.mark(time, 'Crate smash', 3)
      if (!shield && !boost && !rollover(r)) {
        shake = 0.35
        r.speed *= 0.49
        flash('CRASH!', 0.6)
      }
      p.g.visible = false
      p.cool = 4
    }
  }
  if (me && crash) return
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
      if (me && r.vy < -6) {
        shake = 0.29
        audio.impact(0.8)
        burst(r, 14, 0xe7d6af, 0.15)
        if (launch) bestJump = max(bestJump, time - launch)
        launch = 0
      }
      r.y = r.vy = 0
      if (r.trick) {
        say(player, 'flip', clock)
        rewards.award('Flip')
        turbo(0.8)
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
    if (charge >= 0.5) {
      reel.mark(time - 0.24, 'Power slide', 8)
      rewards.award('Drift')
      turbo(0.23 + charge * 0.39)
    }
    charge = drift = 0
  }
  if (drift) {
    charge = min(2, charge + dt)
    burst(r, 2, charge > 1.3 ? 0xffaa00 : 0x35ffff, 0.24)
  }
  if (drift || (brake && r.speed > 17)) skid(r)
  const towing =
    !boost &&
    r.speed > 16 &&
    racers.some(
      (a) =>
        a.i &&
        !a.finish &&
        a.d - r.d > 2.7 &&
        a.d - r.d < 17 &&
        abs(a.x - r.x) < 1.95,
    )
  draft = clamp(draft + dt * (towing ? 0.68 : -2), 0, 1)
  if (draft >= 1) {
    draft = 0
    turbo(0.58)
    eventLabel('SLIPSTREAM')
    reel.mark(time, 'Slipstream', 8)
  }
  if (boost && random() < 0.38) burst(r, 2, 0x88ddff, 0.29)
  const grade = sin(slope(r.d))
  const limit = 36 - 12 * grade
  r.speed = clamp(
    r.speed + ((brake ? -37 : boost ? 24 : gas ? 15 : -10) - 10 * grade) * dt,
    0,
    boost ? 45 : max(limit, r.speed - dt * 19),
  )
  const a = frame(r.d).a,
    b = frame(r.d + 3).a
  const slip =
    (sin(b - a) / 3) *
    r.speed *
    r.speed *
    ($('#weather').textContent === 'Rain' ? 0.143 : 0.119)
  r.x +=
    dt *
    (min(1, r.speed / 12) * (steer * (drift ? 6 : 10) + drift * 1.7) + slip)
  if (abs(r.x) > 8.65) {
    r.x = clamp(r.x, -8.25, 8.25)
    if (!shield && !boost) {
      if (!r.y && r.speed > 21 && Math.sign(r.x) * steer > 0.64 && rollover(r))
        return
      r.speed = max(0, r.speed - 5)
      if (!shake && r.speed > 12) {
        shake = 0.15
        audio.note(90, 0.12, 35)
      }
    }
  }
}
function update(dt) {
  if (crash && crash.age < 0.94) dt *= 0.52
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
    if (crash) recover(player, dt)
    else drive(dt)
    for (const r of racers) {
      if (r.finish) continue
      const old = r.d
      if (r.i) {
        if (r.peel) {
          const slip = r.peel
          slip.age += dt
          r.x += slip.side * dt * 5 * Math.max(0, 1 - slip.age)
          r.speed = Math.max(5, r.speed - dt * 49)
          if (slip.age >= 1.24) r.peel = null
        } else rivalStep(r, racers, dt, time, sin(slope(r.d)))
        if (r.dropAt && time >= r.dropAt && !r.peel && !r.y) {
          deploy('Banana', r, racers)
          r.dropAt = 0
        }
      }
      r.d += r.speed * dt
      if (r.i || !crash) interact(r, old, dt)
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
        say(player, r.d >= 2 * length ? 'final' : 'lap', clock, true)
      }
    }
  }
  if (state === 'race') {
    collect(dt)
    stepItems(dt, racers, hit)
  }
  for (const r of racers) {
    r.root.visible = r.shade.visible = !r.finish
    put(r.root, r.d, r.x, r.y)
    put(r.shade, r.d, r.x, 0.04)
    r.root.rotation.order = 'YXZ'
    if (r.spinOut) r.root.rotation.y += 2 * PI * (1 - r.spinOut / 0.81)
    r.root.rotation.x += r.vy * 0.024
    for (const wheel of r.wheels) {
      wheel.rotation.order = 'YXZ'
      wheel.rotation.x = -r.d / 0.43
      if (wheel.position.z < 0)
        wheel.rotation.y = r.i ? 0 : -steer * 0.25 + drift * 0.13
    }
    r.root.rotation.z = r.trick ? min(1, r.spin / 0.82) * 2 * PI : 0
    if (r.peel) peelPose(r, r.peel)
    if (!r.i) {
      r.root.rotation.y -= steer * 0.14 + drift * 0.29

      if (crash?.peel) peelPose(r, crash)
      else if (crash) flipPose(r, crash)
    }
  }
  rank = [...racers].sort((a, b) => b.d - a.d || a.finish - b.finish)
  if (state === 'race') {
    const place = rank.indexOf(player) + 1
    if (!crash && place < prevPlace) {
      player.lookSide = player.x > rank[place].x ? 1 : -1
      reel.mark(time, 'Overtake', 9)
      eventLabel('PASS  +' + (prevPlace - place))
      say(player, place === 1 ? 'lead' : 'pass', clock)
      audio.note(330, 0.18, 660, 0, 0.11)
    } else if (!crash && place > prevPlace) {
      const rival = rank[place - 2]
      rival.lookSide = rival.x > player.x ? 1 : -1
      say(rival, 'rival', clock)
    }
    leaderBanter(place)
    prevPlace = place
    for (const r of racers) {
      animateFace(r, clock, dt, {
        turn: r.i ? 0 : steer,
        air: r.y > 0.7,
        boost: !r.i && boost,
        voice: speaking() === r,
        check: !r.i && !crash && held('KeyQ'),
        side: r.lookSide || 1,
      })
    }
    reel.capture(time, racers, props, boost)
  }
  if (player.finish) {
    finish()
    return
  }
  const r = player
  const back = frame(r.d - 7.35, r.x * 0.93).v,
    front = frame(r.d + 7, r.x * 0.79).v
  camera.position.copy(back)
  // Match the height at the camera, not just the kart. Keep clearance over crests.
  const horizon = elevation(r.d + 7) - elevation(r.d - 7.35)
  const clearance = Math.max(
    back.y + 4.15,
    elevation(r.d) + 3.98 - horizon * 0.51,
  )
  camera.position.y = clearance + r.y * 0.68 + shake * (random() - 0.5)
  // Project through an anchor above the kart to keep framing stable on tight turns.
  const reach = back.distanceTo(r.root.position)
  const aim = r.root.position.clone()
  aim.y += 1.24 + reach * 0.152
  front.lerp(aim, 0.69)
  front.y = aim.y + (aim.y - camera.position.y) * 0.31

  camera.lookAt(front)
  camera.rotateZ(-steer * 0.033 - drift * 0.031)
  if (state === 'count' && time < -2.03) {
    camera.position.copy(frame(-10 + time * 2, 11.9).v)
    camera.position.y += 4.61
    const view = frame(-15, 20).v
    view.y += 5.3
    camera.lookAt(view)
  }
  if (crash) impactView(r, crash)
  const fov = crash ? 51 : boost ? 67 : 55 + min(5, r.speed * 0.135)
  camera.fov += (fov - camera.fov) * min(1, dt * 7)
  camera.updateProjectionMatrix()
}
const map = $('#map').getContext('2d'),
  path = new Path2D()
for (let i = 0; i <= 170; i++) {
  const { v } = frame((i * length) / 170)
  path.lineTo(v.x + 150, v.z + 150)
}
function display() {
  recoveryMeter()
  const pos = rank.indexOf(player) + 1
  $('#place').innerHTML =
    pos + (['', 'st', 'nd', 'rd'][pos] || 'th') + ' <small>/ 8</small>'
  $('#lap').textContent =
    difficulty() +
    '  •  LAP  ' +
    clamp(1 + Math.floor(player.d / length), 1, 3) +
    ' / 3'
  const { gear, rpm } = audio.transmission(player.speed)
  $('#speed').innerHTML =
    '<em>G' +
    gear +
    '</em>' +
    Math.round(player.speed * 3.6) +
    ' <small>KM/H</small><progress max="9500" value="' +
    rpm +
    '"></progress>'
  $('#clock').textContent =
    Math.floor(max(0, time) / 60) +
    ':' +
    (max(0, time) % 60).toFixed(2).padStart(5, '0')
  if (clock > eventEnd)
    $('#event').textContent =
      draft > 0.15 ? 'DRAFT  ' + Math.round(100 * draft) + '%' : ''
  showItem(item, player.vy && !player.trick, drift ? charge : 0, shield)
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
  panel.classList.toggle('standings', state === 'results')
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
  resetItems()
  clearShow()
  tracks.count = 0
  $('#garage').hidden = true
  reel.resetFilm()
  crash = null
  state = 'menu'
  menu.hidden = false
  hud.hidden = panel.hidden = true
  racers.forEach((r) => {
    r.root.visible = r.shade.visible = true
    for (const w of r.wheels) w.rotation.set(0, 0, 0)
    r.root.rotation.set(0, 0, 0)
    resetFace(r.head)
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
  rewards.finish(player.finish)
  state = 'replay'
  hud.hidden = true
  tracks.count = 0
  hush()
  particles.forEach((p) => {
    p.life = 0
    p.m.visible = false
  })
  reel.cut(racers, props, results)
}
function highlights() {
  panel.hidden = true
  clearShow()
  state = 'replay'
  scene.getObjectByName('arch').visible = true
  particles.forEach((p) => {
    p.life = 0
    p.m.visible = false
  })
  reel.watch()
}
function results() {
  resetItems()
  state = 'results'
  hud.hidden = true
  title()
  racers[1].root.visible = racers[1].shade.visible = false
  player.root.rotation.z = 0
  player.head.rotation.z = 0
  celebrate()
  burst(player, 145, 0, 3)
  const pos = rank.indexOf(player) + 1
  say(player, pos === 1 ? 'win' : 'finish', clock, true)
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
        '<bdi class="finisher"></bdi>' +
        (!r.i ? '  •  YOU' : '') +
        '</span><span>' +
        (r.finish ? fmt(r.finish) : Math.ceil(3 * length - r.d) + ' m left') +
        '</span></div>',
    )
    .join('')
  modal(
    pos === 1 ? 'VICTORY!' : 'FINISH • ' + pos + ' / 8',
    rewards.report() +
      rows +
      (bestJump
        ? '<p>Longest airtime • ' + bestJump.toFixed(2) + ' s</p>'
        : ''),
    [
      ['Race again', start],
      ['Highlights', highlights],
      ['Main menu', home],
    ],
  )
  panel.querySelectorAll('.finisher').forEach((el, i) => {
    el.textContent = rank[i].alias || rank[i].name
  })
}
function pause() {
  if (state === 'paused') {
    state = time < 0 ? 'count' : 'race'
    panel.hidden = true
    return
  }
  if (!['race', 'count'].includes(state)) return
  hush()
  state = 'paused'
  keys.clear()
  audio.sound(0, 0, false)
  modal(
    'PAUSED',
    '<p>WASD / arrows to drive • Space to drift<br>E to use an item • Space to flip in the air</p>',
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
      ['Recover during a crash', 'Tap Space in green'],
      ['Use item', 'E or tap item'],
      ['Flip in the air', 'Space or empty E'],
      ['Look over your shoulder', 'Hold Q'],
      ['Trash talk', 'T or Taunt'],
      ['Pause', 'Esc'],
    ]
      .map(
        ([a, b]) =>
          '<div class="row"><span>' + a + '</span><span>' + b + '</span></div>',
      )
      .join('') +
      '<p>Earn one star each for a charged drift, a landed flip and a hit. Finish the race to keep your stars. Unlock turbo colors at 1, 4 and 9 stars.</p><p>Follow a rival closely for 1.5 seconds to earn a slipstream boost. Steer into bends to stay off the walls. Release a drift above 25% for a boost.</p><p>Hit orange ramps and flip for a landing boost. Smash crates at turbo speed or with a shield to avoid slowing down.</p><p>First across takes the pickup. Use E to free your slot. Purple drop — leave a slick. Orange disc — throw at a rival. Blue shield — turbo and protection. Yellow peel — drop a skid trap. Jump or shield to avoid it.</p>',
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
  hush()
  icon()
  audio.note(660)
}
$('#full').onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen()
let banter = 0
$('#taunt').onclick = () => {
  if (state === 'race') taunt()
}
function checkSide() {
  const nearby = racers
    .slice(1)
    .filter((r) => !r.finish)
    .sort((a, b) => abs(a.d - player.d) - abs(b.d - player.d))[0]
  player.lookSide =
    nearby && abs(nearby.d - player.d) < 22
      ? nearby.x > player.x
        ? -1
        : 1
      : -(player.lookSide || -1)
}
let leadSince = null,
  nextBoast = 0
// Keep cycling through the lines across rematches.
let boastIndex = Math.floor(Math.random() * 6)
function leaderBanter(place) {
  if (place !== 1 || crash || player.finish) {
    leadSince = null
    return
  }
  leadSince ??= time
  if (
    time - leadSince < 5.5 ||
    time < nextBoast ||
    player.speed < 20 ||
    player.y > 0 ||
    drift ||
    held('KeyQ') ||
    speaking() ||
    length - (player.d % length) < 125
  )
    return
  checkSide()
  if (say(player, 'lead' + (boastIndex + 1), clock)) {
    boastIndex = (boastIndex + 1) % 6
    nextBoast = time + 14 + Math.random() * 6
  }
}
function taunt() {
  if (crash) return
  checkSide()
  say(player, 'taunt' + ((banter++ % 3) + 1), clock, true)
}
function press(k) {
  keys.add(k)
  if (k === 'KeyQ' && state === 'race' && !crash) {
    checkSide()
    if (!speaking()) audio.speak(names.indexOf(player.name), 'giggle')
  }
  if (k === 'KeyE' && state === 'race') use()
  if (k === 'Space' && state === 'race') {
    if (crash) tryRecovery()
    else if (player.vy) flip()
  }
  if (k === 'KeyT' && state === 'race') taunt()
  if (k === 'Escape' || k === 'KeyP') {
    if (state === 'replay') reel.stop()
    else if (state === 'menu') home()
    else pause()
  }
  if (k === 'Enter' && state === 'menu' && panel.hidden) start()
}
onkeydown = (e) => {
  if (e.target.tagName === 'INPUT') {
    if (!e.isComposing && ['Enter', 'Escape'].includes(e.code)) {
      e.preventDefault()
      e.target.blur()
    }
    return
  }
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
    show(dt, clock)
    if (state === 'replay') reel.play(dt)
    if (state === 'results') {
      racers[1].root.visible = racers[1].shade.visible = false
    }
    if (state === 'menu') {
      rotateGarage()
    }
    if (state === 'race' || state === 'count') {
      for (
        let t = dt;
        t > 0 && (state === 'race' || state === 'count');
        t -= 1 / 60
      )
        update(min(t, 1 / 60))
    }
    if (state === 'race' || state === 'count') display()
    if (clock > flashUntil) $('#flash').textContent = ''
    for (const p of props) {
      if (state === 'race' && p.cool > 0 && (p.cool -= dt) <= 0)
        p.g.visible = true
      if (p.type === 'pickup' && p.g.visible) p.animate(clock)
    }
    for (const p of particles)
      if (p.life > 0) {
        p.m.position.addScaledVector(p.v, dt)
        p.v.y -= 14 * dt
        p.m.rotation.x += dt * 10
        p.m.rotation.y += dt * 5
        p.life -= dt
        p.m.visible =
          p.life > 0 && p.m.position.distanceToSquared(camera.position) > 4
      }
    if (['menu', 'count', 'results'].includes(state)) {
      for (const r of racers)
        if (r.root.visible)
          animateFace(r, clock, dt, {
            menu: state !== 'count',
            voice: speaking() === r || (!r.i && !$('#garage').hidden),
          })
    }
    bubble.visible = shield > 0 && state === 'race'
    if (state !== 'replay')
      audio.sound(
        player.speed || 0,
        drift,
        state === 'race',
        held('ArrowUp', 'KeyW'),
        boost,
        player.y > 0,
        racers,
        state === 'count',
      )
    const replaying = state === 'replay'
    exhaust(
      player,
      dt,
      clock,
      replaying || held('ArrowUp', 'KeyW'),
      replaying ? reel.jet : boost,
      replaying || (state === 'race' && !crash),
    )
    spectacle(
      player,
      dt,
      clock,
      state === 'race' ? crash : null,
      replaying ? reel.jet : state === 'race' ? boost : 0,
      rewards.trailColor(),
    )
    weatherFrame(camera, clock)
    updateFans(camera)
    renderer.render(scene, camera)
    if (state === 'race') reel.hitView(time, racers, props)
    if (state === 'race' || state === 'count') {
      const focus = crash || held('KeyQ') ? player : speaking()
      if (focus) portrait(renderer, focus.head)
    }
  }
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
