import { showThrow, clearThrow, accents } from './throw.js'
import * as T from 'three'
import { itemFrame, restoreItems } from './items.js'
import { snapshot, pose } from './expression.js'
import { camera, put, frame, scene, renderer } from './world.js'
import * as audio from './audio.js'
const $ = (s) => document.querySelector(s)
const film = $('#film')
const frames = [],
  events = []
let clips = [],
  playing = 0,
  elapsed = 0,
  actors,
  objects,
  done
export function resetFilm() {
  launch = null
  impact = null
  inset.hidden = true
  frames.length = events.length = 0
  film.hidden = true
}
export function mark(t, label, score, focus = 0) {
  if (t > 1 && !events.some((e) => e.label === label && t - e.t < 3))
    events.push({ t, label, score, focus })
}
// Cache the race at 20 Hz. Playback only moves render objects, never simulation state.
export let jet = 0,
  scrub = 0,
  lean = 0
export function capture(t, racers, props, boost) {
  if (
    t < 0 ||
    (!racers[0].finish && frames.length && frames.at(-1).t + 0.049 > t)
  )
    return
  frames.push({
    boost,
    scrub: racers[0].scrub,
    lean: racers[0].lean,
    t,
    cars: racers.map((r) => [
      r.d,
      r.x,
      r.y,
      r.speed,
      r.root.rotation.x,
      r.root.rotation.y,
      r.root.rotation.z,
      !r.finish || !r.i,
      ...r.root.position.toArray(),
      ...snapshot(r.head),
    ]),
    effects: itemFrame(),
    items: props.map((p) => p.g.visible),
  })
}
export function cut(racers, props, onEnd) {
  actors = racers
  objects = props
  done = onEnd
  const end = frames.at(-1).t
  const chosen = [{ t: end - 0.78, label: 'Finish line' }]
  const candidates = [
    ...events,
    { t: 2.1, label: 'Off the grid', score: 2 },
    { t: end * 0.48, label: 'On the chase', score: 1 },
  ].sort((a, b) => b.score - a.score)
  for (const e of candidates) {
    if (chosen.length === 3) break
    if (!chosen.some((c) => c.label === e.label || Math.abs(c.t - e.t) < 3.4))
      chosen.push(e)
  }
  clips = chosen.sort((a, b) => a.t - b.t)
  watch()
}
export function watch() {
  playing = elapsed = 0
  film.hidden = false
  $('#skip').onclick = stop
  audio.chord([196, 294, 392])
  play(0)
}
export function stop() {
  if (film.hidden) return
  film.hidden = true
  audio.sound(0, 0, false)
  done()
}
export function play(dt) {
  elapsed += dt
  if (elapsed >= 3.3) {
    elapsed = 0
    playing++
    if (playing === clips.length) {
      stop()
      return
    }
    audio.note(280, 0.3, 65, 0, 0.27, 'triangle')
  }
  const clip = clips[playing],
    last = playing === clips.length - 1
  const t = Math.max(0, clip.t + (elapsed - 1.65) * (last ? 0.47 : 0.62))
  const idx = frames.findIndex((f) => f.t >= t)
  const b = frames[idx < 0 ? frames.length - 1 : idx],
    a = frames[Math.max(0, (idx < 0 ? frames.length - 1 : idx) - 1)]
  const f = Math.min(1, (t - a.t) / (b.t - a.t || 1))
  const mix = (i, k) => a.cars[i][k] + (b.cars[i][k] - a.cars[i][k]) * f
  for (let i = 0; i < actors.length; i++) {
    const { root, shade } = actors[i]
    pose(
      actors[i].head,
      snapshot(actors[i].head).map((_, k) => mix(i, k + 11)),
    )
    root.visible = shade.visible = b.cars[i][7]
    for (const wheel of actors[i].wheels) wheel.rotation.x = -mix(i, 0) / 0.43
    root.position.set(mix(i, 8), mix(i, 9), mix(i, 10))
    put(shade, mix(i, 0), mix(i, 1), 0.035)
    const angle = b.cars[i][5] - a.cars[i][5]
    root.rotation.set(
      mix(i, 4),
      a.cars[i][5] + Math.atan2(Math.sin(angle), Math.cos(angle)) * f,
      a.cars[i][6] +
        Math.atan2(
          Math.sin(b.cars[i][6] - a.cars[i][6]),
          Math.cos(b.cars[i][6] - a.cars[i][6]),
        ) *
          f,
      'YXZ',
    )
  }
  restoreItems(b.effects)
  objects.forEach((p, i) => (p.g.visible = b.items[i]))
  const focus = clip.focus || 0
  const d = mix(focus, 0),
    x = mix(focus, 1),
    target = frame(d, x).v
  target.y += mix(focus, 2)
  target.y += 1.21
  const side = x > 0 ? -1 : 1
  const point = last
    ? frame(d + 6.4, x + side * (4 - elapsed * 0.9)).v
    : playing === 0
      ? frame(d + 4 - elapsed * 2.4, x + side * 6.2).v
      : frame(d - 6, x + side * 4.5).v
  point.y += last
    ? 1.35
    : playing === 0
      ? 2.1 + mix(focus, 2) * 0.62
      : 6.2 - elapsed * 0.95
  camera.position.copy(point)
  camera.lookAt(target)
  camera.fov = camera.aspect < 1 ? 65 : 41
  camera.updateProjectionMatrix()
  $('#clip').textContent = clip.label
  $('#reel').textContent =
    'RACE HIGHLIGHTS   •   0' + (playing + 1) + ' / 0' + clips.length
  $('#progress').style.width = (100 * elapsed) / 3.3 + '%'
  scrub = b.scrub
  lean = b.lean
  jet = b.boost
  audio.sound(mix(0, 3), scrub, true, true, jet)
}

// A delayed second view of the recorded hit. Keep the live race clock running.
const inset = $('#hitReplay')
const hitCamera = new T.PerspectiveCamera(40, 1.77, 0.08, 650)
let impact = null,
  launch = null
const launchDuration = 2.8,
  hitDuration = 2.7
export function launchView(t, player, kind, target) {
  const { d, x, y } = player
  const dir = target && target.d >= d ? 1 : -1
  launch = {
    t,
    d,
    x,
    y,
    dir,
    kind,
    victim: player,
    label:
      kind === 'Disc'
        ? target
          ? 'Chasing ' + target.name
          : 'Free flight'
        : kind === 'Banana'
          ? 'Peel drop'
          : 'Oil spill',
  }
  impact = null
  audio.rush(0.68, 1700, 380, 0.38)
}
export function itemHit(t, victim, slot, kind) {
  const start = Math.max(t, launch ? launch.t + launchDuration : t)
  impact = { t, start, victim, slot, kind, label: 'Hit  •  ' + victim.name }
}
export function hitView(time, racers, props) {
  if (launch && time - launch.t >= launchDuration) launch = null
  if (impact && time - impact.start >= hitDuration) impact = null
  const clip = launch || impact
  if (!clip || !frames.length) {
    inset.hidden = true
    return
  }
  const { t, victim, slot, kind, label } = clip
  const age = time - (launch ? t : clip.start)
  if (!clip.started) {
    clip.started = true
    inset.hidden = false
    inset.style.setProperty('--accent', accents[kind])
    inset.firstElementChild.textContent = label
    inset.dataset.title = kind + (launch ? ' cam' : ' replay')
    if (!launch) audio.note(580, 0.28, 980, 0, 0.14)
  }
  inset.style.setProperty(
    '--progress',
    String(age / (launch ? launchDuration : hitDuration)),
  )
  const bounds = inset.getBoundingClientRect()
  const sample = launch
    ? t + age * 0.114
    : t + (age < 0.75 ? (age - 0.75) * 0.13 : (age - 0.75) * 0.655)
  const index = frames.findLastIndex((f) => f.t <= sample)
  const a = frames[Math.max(0, index)],
    b = frames[Math.min(frames.length - 1, index + 1)]
  const blend = Math.max(0, Math.min(1, (sample - a.t) / (b.t - a.t || 1)))
  const i = victim.i
  const mix = (k) => T.MathUtils.lerp(a.cars[i][k], b.cars[i][k], blend)
  const { root, shade, head } = victim
  const pos = root.position.clone(),
    rot = root.rotation.clone(),
    shadowPos = shade.position.clone()
  const visible = racers.map((r) => [r.root.visible, r.shade.visible])
  const track = props.map((p) => p.g.visible),
    effects = itemFrame()
  const viewport = renderer.getViewport(new T.Vector4())
  try {
    for (const r of racers) r.root.visible = r.shade.visible = r === victim
    for (const p of props) p.g.visible = false
    const angle = b.cars[i][5] - a.cars[i][5]
    root.position.set(mix(8), mix(9), mix(10))
    root.rotation.set(
      mix(4),
      a.cars[i][5] + Math.atan2(Math.sin(angle), Math.cos(angle)) * blend,
      mix(6),
      'YXZ',
    )
    put(shade, mix(0), mix(1), 0.04)
    pose(
      head,
      snapshot(head).map((_, k) => mix(k + 11)),
    )
    if (launch) {
      restoreItems(a.effects.map(() => null))
      showThrow(hitCamera, launch, age, mix(0), mix(1), mix(2))
    } else {
      const trail = a.effects[slot]
      const shot = a.effects.map(() => null)
      if (kind !== 'Disc' && sample < t) shot[slot] = trail
      else if (trail && sample < t) {
        const contact = [
          b.cars[i][0],
          b.cars[i][1],
          b.cars[i][9] + 1.17,
          trail[3],
        ]
        const end = b.effects[slot] || contact
        shot[slot] = trail.map((value, k) =>
          T.MathUtils.lerp(value, end[k], blend),
        )
      }
      restoreItems(shot)
      const x = mix(1),
        side = x > 0 ? -1 : 1
      const view = frame(mix(0) - 3.3 + age * 2.16, x + side * 6.35).v
      view.y += 2.3 + mix(2)
      hitCamera.position.copy(view)
      hitCamera.lookAt(root.position.x, root.position.y + 0.96, root.position.z)
    }
    renderer.setViewport(
      bounds.left,
      innerHeight - bounds.bottom,
      bounds.width,
      bounds.height,
    )
    renderer.setScissor(
      bounds.left,
      innerHeight - bounds.bottom,
      bounds.width,
      bounds.height,
    )
    renderer.setScissorTest(true)
    renderer.render(scene, hitCamera)
  } finally {
    clearThrow()
    renderer.setScissorTest(false)
    renderer.setViewport(viewport)
    root.position.copy(pos)
    root.rotation.copy(rot)
    shade.position.copy(shadowPos)
    pose(head, snapshot(head))
    racers.forEach((r, j) => {
      ;[r.root.visible, r.shade.visible] = visible[j]
    })
    props.forEach((p, j) => (p.g.visible = track[j]))
    restoreItems(effects)
  }
}
