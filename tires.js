import * as T from 'three'
import { scene, camera, frame, elevation } from './world.js'

const clamp = T.MathUtils.clamp
const ground = new T.Group()
scene.add(ground)
const anchors = [new T.Vector3(), new T.Vector3()]
const previous = anchors.map((p) => p.clone())
const axis = new T.Vector3(),
  tread = new T.Object3D()
const tracks = new T.InstancedMesh(
  new T.PlaneGeometry(0.305, 1).rotateX(-Math.PI / 2),
  new T.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  }),
  520,
)
tracks.frustumCulled = false
tracks.count = 0
ground.add(tracks)
let cursor = 0,
  connected = false,
  load = 0,
  spin = 0
const tint = new T.Color()
function contacts(r) {
  anchors.forEach((point, i) => {
    point
      .set(i ? 1 : -1, 0.061, 1.5)
      .applyQuaternion(r.root.quaternion)
      .add(r.root.position)
  })
}

// Infer tire slip from steering input, track curvature and speed. The outside
// rear tire carries more load as the chassis rolls into the bend.
export function tireLoad(r, dt, steer, drift, brake, slip) {
  const rolling = clamp((r.speed - 6) / 22, 0, 1)
  const corner = clamp(steer * 0.76 - slip * 0.097, -1, 1)
  const force = Math.max(
    Math.abs(steer) * 0.64,
    Math.abs(corner) * 0.72,
    drift ? 0.99 : 0,
    brake ? 0.75 : 0,
  )
  const goal = r.y || r.vy ? 0 : rolling * force
  load += (goal - load) * (1 - Math.exp(-dt * (goal > load ? 10 : 6)))
  r.scrub = r.y || r.vy ? 0 : load
  r.lean = clamp(corner + drift * 0.48, -1, 1) * r.scrub
  spin += dt * r.speed * load * load * 1.32
}

export function wheelPose(r, t, grounded) {
  if (!grounded) {
    r.scrub = r.lean = 0
    connected = false
    load = 0
    return
  }
  r.root.rotation.z += r.lean * 0.048
  for (const wheel of r.wheels) {
    if (wheel.position.z > 0) wheel.rotation.x -= spin
    else wheel.rotation.y += r.lean * (0.13 + 0.034 * Math.sin(t * 36))
  }
  if (r.scrub < 0.26) {
    connected = false
    return
  }
  contacts(r)
  // Each tire crosses a different point on a hill when the car is sideways.
  const heading = frame(r.d).a
  for (const p of anchors) {
    const along =
      (r.root.position.x - p.x) * Math.sin(heading) +
      (r.root.position.z - p.z) * Math.cos(heading)
    p.y = elevation(r.d + along) + 0.063
  }
  if (connected && previous[0].distanceTo(anchors[0]) < 0.44) return
  anchors.forEach((p, i) => {
    const old = previous[i]
    if (connected && p.distanceTo(old) < 2) {
      const length = axis.subVectors(p, old).length()
      tread.position.lerpVectors(p, old, 0.5)
      tread.rotation.set(
        Math.asin(clamp(axis.y / length, -1, 1)),
        Math.atan2(-axis.x, -axis.z),
        0,
        'YXZ',
      )
      tread.scale.set(1, 1, length + 0.04)
      tread.updateMatrix()
      const index = cursor++ % 520
      tracks.setMatrixAt(index, tread.matrix)
      tracks.setColorAt(index, tint.setScalar(0.005 + 0.075 * (1 - r.scrub)))
      tracks.count = Math.min(cursor, 520)
      tracks.instanceMatrix.needsUpdate = true
      tracks.instanceColor.needsUpdate = true
    }
    old.copy(p)
  })
  connected = true
}

// Soft, irregular wisps made once and reused for both tires.
function puffTexture(glow) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const c = canvas.getContext('2d')
  for (let i = 0; i < (glow ? 1 : 42); i++) {
    const a = i * 2.4,
      d = glow ? 0 : Math.sqrt(i / 42) * 34
    const x = 64 + Math.cos(a) * d,
      y = 64 + Math.sin(a) * d,
      r = glow ? 64 : 13 + ((i * 13) % 17)
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, glow ? '#ffffdd' : '#ffffff58')
    g.addColorStop(0.43, glow ? '#ff8c29ab' : '#ffffff28')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  return new T.CanvasTexture(canvas)
}
const smoke = puffTexture(false),
  fire = puffTexture(true)
const clouds = Array.from({ length: 54 }, () => {
  const m = new T.Sprite(
    new T.SpriteMaterial({ map: smoke, depthWrite: false, transparent: true }),
  )
  m.visible = false
  ground.add(m)
  return { m, age: 1, v: new T.Vector3() }
})
const heat = anchors.map(() => {
  const m = new T.Sprite(
    new T.SpriteMaterial({
      map: fire,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  m.visible = false
  ground.add(m)
  return m
})
const cinders = new T.InstancedMesh(
  new T.OctahedronGeometry(1),
  new T.MeshBasicMaterial({ color: 0xffb02b }),
  44,
)
cinders.frustumCulled = false
ground.add(cinders)
const fleck = new T.Object3D()
let next = 0,
  emit = 0
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
export function clearTires() {
  tracks.count = cursor = emit = load = spin = 0
  connected = false
  for (const p of clouds) p.m.visible = false
  for (const m of heat) m.visible = false
  cinders.count = 0
}
export function tireFX(r, dt, t, intensity, lean, rain) {
  contacts(r)
  const hot = intensity > 0.09
  emit += hot ? dt * (20 + 22 * intensity) : 0
  cinders.count = 0
  anchors.forEach((point, i) => {
    const side = i ? 1 : -1
    const stress = clamp(intensity - lean * side * 0.2, 0, 1)
    const m = heat[i]
    m.visible = hot && !rain && stress > 0.31
    if (m.visible) {
      m.position.copy(point)
      m.position.y += 0.15
      m.position.addScaledVector(
        axis.set(side * 0.29, 0, 0.42).applyQuaternion(r.root.quaternion),
        1,
      )
      m.scale.set(1.76 * stress, 1.04 * stress, 1)
      m.material.opacity =
        Math.min(1, (stress - 0.31) * 1.7) * (0.88 + 0.12 * Math.sin(t * 61))
    }
    if (!hot) return
    const amount = Math.min(5, Math.floor(emit))
    for (let j = 0; j < amount; j++) {
      const p = clouds[next++ % clouds.length]
      p.age = 0
      p.strength = stress
      p.m.visible = true
      p.m.material.color.set(rain ? 0xb7d9ed : 0xe3e3e9)
      p.m.material.rotation = Math.random() * 6
      p.m.position.copy(point)
      p.m.position.y += 0.19
      p.m.position.add(
        axis
          .set(0.35 * side, 0, 0.13 + j * 0.42)
          .applyQuaternion(r.root.quaternion),
      )
      p.v
        .set(
          side * (0.7 + Math.random() * 1.8) - lean * 2,
          1 + Math.random() * 1.8,
          1 + Math.random() * 2,
        )
        .applyQuaternion(r.root.quaternion)
    }
    if (!rain && !reduced.matches && stress > 0.56) {
      for (let j = 0; j < Math.floor(22 * stress); j++) {
        const k = (j * 0.618 + t * (2.7 + (j % 4))) % 1
        fleck.position
          .set(
            side * (0.21 + k * (0.3 + 0.24 * (j % 5))) - lean * k,
            0.05 + k * (1 - k) * (j % 6) * 0.37,
            0.25 + k * 3.25,
          )
          .applyQuaternion(r.root.quaternion)
          .add(point)
        fleck.quaternion.copy(r.root.quaternion)
        fleck.rotateY(0.18 * side - lean * 0.2)
        fleck.scale.set(0.021, 0.021, 0.065 + 0.21 * (1 - k))
        fleck.updateMatrix()
        cinders.setMatrixAt(cinders.count++, fleck.matrix)
      }
    }
  })
  emit = hot ? emit % 1 : 0
  cinders.instanceMatrix.needsUpdate = true
  for (const p of clouds) {
    if (!p.m.visible) continue
    p.age += dt
    const u = p.age / 0.61
    if (u > 1 || p.m.position.distanceToSquared(camera.position) < 7) {
      p.m.visible = false
      continue
    }
    p.m.position.addScaledVector(p.v, dt)
    p.m.material.rotation += dt * 0.81
    p.m.material.opacity =
      (reduced.matches ? 0.27 : 0.73) * p.strength * (1 - u) ** 2
    p.m.scale.setScalar((1.02 + u * 4.55) * (0.65 + 0.55 * p.strength))
  }
}
