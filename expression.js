import * as T from 'three'
import { mouthOpen } from './audio.js'

const rigs = new WeakMap()
const { sin, cos, min, max, abs } = Math
const clamp = (x) => min(1, max(0, x))
const ease = (x) => {
  const u = clamp(x)
  return u * u * (3 - 2 * u)
}
const pulse = (age, start, peak, end, fade) =>
  ease((age - start) / (peak - start)) * (1 - ease((age - end) / (fade - end)))

// A pair of flexible strips follow the ellipsoid of the muzzle. Lifting only
// one corner gives the mouth a different silhouette from a symmetric grin.
function lip(head, color) {
  const geo = new T.PlaneGeometry(1, 1, 22, 8)
  const mesh = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({ color, side: T.DoubleSide }),
  )
  mesh.frustumCulled = false
  head.add(mesh)
  const p = geo.attributes.position
  return (grin, curl, jaw, teeth) => {
    for (let j = 0; j <= 22; j++) {
      const u = j / 11 - 1
      const x = u * (0.153 + 0.056 * max(0, grin) - 0.021 * jaw)
      const bend = 0.063 * grin * u * u + 0.045 * curl * u * (1 + abs(u)) * 0.5
      const y = -0.279 + bend - 0.01 * grin
      const gap =
        (0.013 + 0.014 * max(0, grin) + jaw * 0.047) *
        Math.sqrt(max(0, 1 - u * u))
      for (let row = 0; row <= 8; row++) {
        const v =
          y + gap * (teeth ? 0.46 - (0.36 * row) / 8 : 0.6 - (1.87 * row) / 8)
        const z =
          -0.68 -
          0.288 *
            Math.sqrt(max(0, 1 - (x / 0.273) ** 2 - ((v + 0.19) / 0.188) ** 2))
        p.setX(j + 23 * row, x)
        p.setY(j + 23 * row, v)
        p.setZ(j + 23 * row, Math.min(-0.852, z) - (teeth ? 0.019 : 0.012))
      }
    }
    mesh.visible = !teeth || grin > 0.42 || jaw > 0.53
    p.needsUpdate = true
  }
}
export function rigFace(head, index, ball, group) {
  const eyes = []
  for (const s of [-1, 1]) {
    const socket = group(head, s * 0.304, 0.026, -0.656)
    socket.rotation.y = -s * 0.38
    const lid = group(socket)
    ball(lid, 0x261713, 0, 0, 0, 0.141, 0.085, 0.047)
    ball(lid, 0xf2e6d5, 0, 0, -0.013, 0.121, 0.064, 0.043)
    const iris = group(lid)
    ball(iris, 0x98501b, 0, 0, -0.044, 0.058, 0.061, 0.031)
    ball(iris, 0x111117, 0, 0, -0.066, 0.031, 0.055, 0.017)
    ball(iris, 0xffffff, 0.021, 0.026, -0.079, 0.014)
    const brow = ball(socket, 0x361f1a, 0, 0.105, -0.014, 0.17, 0.032, 0.055)
    eyes.push({ s, lid, iris, brow })
  }
  const lips = [lip(head, 0x321318), lip(head, 0xffedd3)]
  const rig = {
    eyes,
    lips,
    index,
    baseScale: head.scale.clone(),
    pose: Array(13).fill(0),
  }
  rigs.set(head, rig)
  pose(head, rig.pose)
}
export function reaction(head, cue, t, side = 1) {
  const rig = rigs.get(head)
  if (rig) rig.action = { cue, t, side }
}
export function resetFace(head) {
  const rig = rigs.get(head)
  rig.checking = false
  rig.action = null
  rig.pose.fill(0)
  pose(head, rig.pose)
}
export function snapshot(head) {
  return rigs.get(head).pose
}
export function pose(head, values) {
  const rig = rigs.get(head)
  const [
    yaw,
    pitch,
    tilt,
    look,
    lift,
    smile,
    curl,
    jaw,
    blink,
    squint,
    wink,
    startle,
    emphasis,
  ] = values
  head.scale.copy(rig.baseScale).multiplyScalar(1 + emphasis)
  head.rotation.set(pitch, yaw, tilt, 'YXZ')
  head.position.x = -0.128 * sin(yaw)
  head.position.y = 1.99 + 0.39 * emphasis
  const shoulders = head.parent?.getObjectByName('shoulders')
  if (shoulders) shoulders.rotation.y = yaw * 0.235
  for (const { s, lid, iris, brow } of rig.eyes) {
    const asymmetric = s * curl
    lid.scale.y = max(
      0.055,
      (1 - 0.94 * blink) *
        (1 - 0.36 * squint + 0.27 * startle - 0.2 * asymmetric) *
        (1 - (wink * s > 0 ? abs(wink) : 0)),
    )
    lid.rotation.z = s * (0.16 + 0.15 * squint - 0.14 * startle)
    iris.position.x = -s * 0.015 + look * 0.054
    iris.position.y = lift * 0.019
    brow.position.y =
      0.11 +
      0.062 * startle -
      0.029 * squint -
      0.043 * asymmetric +
      0.012 * lift
    brow.rotation.z =
      s * (0.28 + 0.19 * squint - 0.43 * startle + 0.19 * asymmetric)
  }
  rig.lips.forEach((draw, i) => draw(smile, curl, jaw, i === 1))
}

export function animateFace(
  r,
  t,
  dt,
  {
    menu = false,
    turn = 0,
    check = false,
    side = 1,
    voice = false,
    boost = false,
    air = false,
  } = {},
) {
  const rig = rigs.get(r.head),
    k = rig.index
  const act = rig.action,
    age = act ? t - act.t : 99,
    cue = act?.cue || ''
  // Trigger on the dialogue cue, even when the player has muted the game.
  const talking = r.i === 0 && voice && cue && cue !== 'impact' && age < 4
  if (check && !rig.checking) rig.checkStart = t
  rig.checking = check
  const turnAge = check ? t - rig.checkStart : age
  const laugh = check || talking ? pulse(turnAge, 0.16, 0.39, 0.98, 1.34) : 0
  const bounce = laugh * Math.sin(30 * turnAge)
  const accent = check ? 1 : talking ? pulse(age, 0, 0.2, 2.12, 2.7) : 0
  const emphasis =
    0.65 * accent +
    0.11 * bounce +
    (talking || check ? 0.21 * pulse(turnAge, 0, 0.16, 0.22, 0.43) : 0)
  const cocky = check || talking || /^(taunt|pass|rival|lead|flip)/.test(cue)
  const cock = cocky ? max(accent, pulse(age, 0, 0.28, 1.62, 2.51)) : 0
  const direction = check ? side : act?.side || side
  const shock = cue === 'impact' ? pulse(age, 0, 0.09, 0.52, 1.38) : 0
  const joy = cue === 'win' ? pulse(age, 0, 0.35, 6, 8) : 0
  const loss = cue === 'finish' ? pulse(age, 0, 0.36, 2.4, 4) : 0
  const when = menu ? (t + k * 0.33) % 7.3 : 99
  const idleLook = pulse(when, 2.4, 2.76, 3.55, 4.08)
  const idleSmile = age > 2.8 ? pulse(when, 0.08, 0.67, 1.63, 2.5) : 0
  // In the front-facing showroom, turn back toward the viewer sooner.
  const away = check
    ? 1
    : talking
      ? pulse(age, 0.035, 0.38, menu ? 0.59 : 1.41, menu ? 1.14 : 2.03)
      : !menu && cocky
        ? pulse(age, 0.07, 0.51, 1.05, 1.72)
        : 0
  const forward = menu
    ? 0.38 + 0.1 * sin(t * 1.37) - idleLook * 0.94 + 0.24 * cock
    : -turn * 0.34
  const yaw =
    forward * (1 - away) + away * direction * (talking || check ? 2.59 : 2.04)
  const glance = check
    ? side
    : cocky
      ? direction * pulse(age, 0, 0.1, 0.88, 1.39)
      : 0
  const look = menu
    ? 0.32 - 0.96 * pulse(when, 2.25, 2.43, 3.37, 3.71)
    : glance || -turn
  const grin =
    0.82 * cock +
    0.84 * idleSmile +
    joy -
    0.7 * loss * (1 - accent) -
    0.65 * shock
  const curl = direction * cock * (0.88 + 0.36 * accent) + idleSmile * 0.82
  const jaw = max(
    voice || check ? mouthOpen() : 0,
    0.46 * laugh + 0.38 * bounce,
  )
  const blinkDelay = 2.85 + (k % 4) * 0.38
  const blink =
    pulse((t + k * 0.62) % blinkDelay, 1.17, 1.244, 1.27, 1.374) * (1 - shock)
  const wink =
    cue.startsWith('taunt') || cue === 'lead2' || cue === 'lead5'
      ? direction * pulse(age, 1.02, 1.14, 1.23, 1.4)
      : 0
  const target = [
    yaw,
    0.035 * sin(t * 2.7 + k) +
      0.11 * cock +
      0.135 * bounce -
      0.13 * loss +
      0.18 * shock +
      0.065 * jaw -
      0.095 * air,
    -0.11 * turn -
      0.13 * curl -
      0.09 * away * direction +
      0.035 * sin(t * 1.7 + k),
    look,
    0.42 * sin(t * 2) + 0.45 * shock,
    grin,
    curl,
    max(jaw, shock * 0.91, joy * 0.31),
    blink,
    max(0.78 * laugh, boost ? 0.82 : 0.27 * abs(turn) + cock * 0.24),
    wink,
    shock + 0.38 * air + 0.22 * joy,
    emphasis,
  ]
  const values = rig.pose
  for (let i = 0; i < values.length; i++) {
    const rate = i === 0 ? 9 : i === 3 ? 32 : i === 7 ? 24 : 13
    values[i] =
      i === 8 || i === 10
        ? target[i]
        : values[i] + (target[i] - values[i]) * (1 - Math.exp(-dt * rate))
  }
  pose(r.head, values)
  r.head.position.y += menu ? 0.025 * sin(t * 3) : sin(t * 13 + r.i) * 0.018
}

// Reuse the live face for a small broadcast close-up. No second WebGL context.
const studio = new T.Scene(),
  lens = new T.OrthographicCamera(-1.16, 1.16, 1.28, -1.04, 0.1, 9)
lens.position.z = -4
lens.lookAt(0, 0, 0)
const key = new T.DirectionalLight(0xffefd4, 2)
key.position.set(-2, 4, -5)
studio.add(new T.HemisphereLight(0xfffaff, 0xc4ccff, 1.8), key)
for (const [radius, color, z] of [
  [1.04, 0xffd32a, 1.1],
  [1, 0x091e3b, 1],
]) {
  const disk = new T.Mesh(
    new T.CircleGeometry(radius, 64),
    new T.MeshBasicMaterial({ color, side: T.DoubleSide }),
  )
  disk.position.z = z
  studio.add(disk)
}
export function portrait(renderer, head) {
  const parent = head.parent,
    pos = head.position.clone(),
    angles = head.rotation.clone(),
    scale = head.scale.clone()
  const zoom = scale.x / rigs.get(head).baseScale.x
  const size = Math.round(
    min(
      innerWidth * 0.32,
      innerHeight * 0.31,
      min(innerWidth * 0.26, innerHeight * 0.24, 192) * (1 + 0.59 * (zoom - 1)),
    ),
  )
  const previous = renderer.getViewport(new T.Vector4())
  renderer.autoClear = false
  renderer.setViewport(
    innerWidth - size - innerWidth * 0.023,
    innerHeight - size - max(58, innerHeight * 0.04 + 49),
    size,
    size,
  )
  renderer.clearDepth()
  studio.add(head)
  head.position.set(0, 0, 0)
  head.rotation.y = angles.y * 0.19 + 0.09
  head.scale.setScalar(1.04)
  renderer.render(studio, lens)
  parent.add(head)
  head.position.copy(pos)
  head.rotation.copy(angles)
  head.scale.copy(scale)
  renderer.setViewport(previous)
  renderer.autoClear = true
}
