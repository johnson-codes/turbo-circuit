import * as T from 'three'
import { frame, scene } from './world.js'
import { model } from './items.js'

// Separate copies for the slow-motion insert. The real items keep racing.
const stage = new T.Group()
scene.add(stage)
stage.visible = false
const props = Object.fromEntries(
  ['Disc', 'Banana', 'Slick'].map((kind) => {
    const icon = model(kind)
    stage.add(icon)
    return [kind, icon]
  }),
)
const sparks = new T.InstancedMesh(
  new T.OctahedronGeometry(1),
  new T.MeshBasicMaterial({ color: 0xffffff }),
  60,
)
sparks.frustumCulled = false
const ring = new T.Mesh(
  new T.RingGeometry(0.958, 1, 64),
  new T.MeshBasicMaterial({
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
  }),
)
stage.add(sparks, ring)
const particle = new T.Object3D()
export const accents = { Disc: '#ff8139', Banana: '#ffda29', Slick: '#bf79ff' }
export function clearThrow() {
  stage.visible = false
}

export function showThrow(camera, shot, age, carD, carX, carY) {
  const { kind, dir, x, d, y } = shot
  const disc = kind === 'Disc',
    banana = kind === 'Banana'
  const side = x > 0 ? -1 : 1
  const icon = props[kind]
  stage.visible = true
  for (const part of Object.values(props)) part.visible = part === icon
  // Start alongside the driver, sweep over the fender, then follow the item.
  const u = Math.min(1, age / (disc ? 2.65 : 1.94))
  function arc(q) {
    const distance = disc
      ? d + dir * (0.3 + q * 4 + q * q * 17)
      : d - 1.47 - q * 1.33
    const offset =
      x + side * (disc ? 1.54 + Math.sin(q * Math.PI) * 0.9 : 1.18 * (1 - q))
    const point = frame(distance, offset).v
    point.y +=
      T.MathUtils.lerp(y + 1.53, disc ? 1.24 : banana ? 0.51 : 0.09, q) +
      Math.sin(q * Math.PI) * (disc ? 1.39 : 2.02)
    return point
  }
  const at = arc(u)
  icon.position.copy(at)
  const landing = Math.min(1, Math.max(0, (age - 1.94) / 0.66))
  const expand = Math.sin(landing * Math.PI)
  if (disc) {
    icon.rotation.set(0.39 + 0.29 * Math.sin(u * 6), age * 10, -0.34)
    icon.scale.setScalar(0.83)
  } else if (banana) {
    icon.rotation.set(u * Math.PI * 2, age * 2, 0.22 * expand)
    icon.scale.set(1, 0.78 - 0.25 * expand, 1)
    icon.position.y += 0.34 * expand
  } else {
    icon.rotation.set(0, age * 2, 0)
    icon.scale.set(
      0.84 + landing * 2.41,
      0.89 * (1 - landing) + 0.034,
      0.84 + landing * 1.41,
    )
    icon.position.y += 0.63 * Math.max(0, 1 - landing) * u ** 6
  }
  sparks.material.color.set(accents[kind])
  ring.material.color.copy(sparks.material.color)
  ring.visible = !disc && landing > 0
  ring.position.copy(at)
  ring.position.y = frame(d - 2.8, x).v.y + 0.12
  ring.rotation.x = -Math.PI / 2
  ring.scale.setScalar(0.68 + landing * 3.2)
  ring.material.opacity = 1 - landing
  for (let i = 0; i < sparks.count; i++) {
    const f = i / sparks.count,
      angle = i * 2.4 + age * 6
    const r = 0.19 + 0.6 * f
    if (landing > 0) {
      particle.position.copy(at)
      particle.position.x += Math.sin(angle) * landing * (1.6 + f * 2)
      particle.position.z += Math.cos(angle) * landing * (1.6 + f * 2)
      particle.position.y += expand * (0.35 + f)
    } else {
      particle.position.copy(arc(Math.max(0, u - f * 0.31)))
      particle.position.x += r * Math.sin(angle)
      particle.position.y += r * Math.cos(angle)
    }
    particle.scale.setScalar((0.11 - 0.085 * f) * (1 - landing))
    particle.rotation.set(angle, age, 0)
    particle.updateMatrix()
    sparks.setMatrixAt(i, particle.matrix)
  }
  sparks.instanceMatrix.needsUpdate = true
  const focus = frame(carD, carX).v
  focus.y += carY + 1.12
  focus.lerp(at, 0.57 + 0.43 * Math.min(1, age / 1.4))
  const a = frame(d, 0).a
  const arm = new T.Vector3(
    side * (6.1 - u * 1.65),
    1.92 + Math.sin(u * 4) * 0.72,
    -dir * (3.65 - u * 1.82),
  )
  arm.applyAxisAngle(new T.Vector3(0, 1, 0), a)
  camera.position.copy(focus).add(arm)
  camera.lookAt(focus)
}
