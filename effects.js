import * as T from 'three'
import { scene, camera, frame } from './world.js'
import * as audio from './audio.js'

const { sin, cos, PI, min, max } = Math
const mix = (a, b, t) => a + (b - a) * t
const smooth = (t) => t * t * (3 - 2 * t)
const jets = new T.Group()
const light = new T.PointLight(0x60caff, 0, 4)
light.position.set(0, 0.46, 2.83)
jets.add(light)
const nozzle = new T.CylinderGeometry(0.022, 0.163, 1, 16, 16, 1)
  .translate(0, 0.5, 0)
  .rotateX(PI / 2)
const turboTint = new T.Color(0x37cbff)
const heat = { value: 0 },
  jetTime = { value: 0 }
for (const side of [-1, 1]) {
  const material = new T.ShaderMaterial({
    uniforms: {
      tint: { value: turboTint },
      heat,
      t: jetTime,
      side: { value: side },
    },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    vertexShader: `
 varying float along;
 uniform float t,side;
 void main(){
 vec3 p=position;along=p.z;
 float flicker=sin(40.*p.z-t*71.+side)*.06+sin(25.*p.z-t*58.)*.04;
 p.xy*=1.+flicker*3.;
 p.xy+=p.z*vec2(flicker,flicker*.42);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,
    fragmentShader: `
 varying float along;
 uniform float heat,t;
 uniform vec3 tint;
 void main(){
 vec3 fire=mix(vec3(1.,.25,.025),tint,heat);
 fire=mix(vec3(1.,.94,.75),fire,smoothstep(0.,.53,along));
 gl_FragColor=vec4(fire,(1.-along)*(.85+.15*sin(34.*along-t*50.)));
 }`,
  })
  const flame = new T.Mesh(nozzle, material)
  flame.position.set(0.55 * side, 0.46, 2.51)
  jets.add(flame)
}
const streaks = document.createElement('canvas')
streaks.id = 'streaks'
document.querySelector('#game').after(streaks)
const ctx = streaks.getContext('2d')
let spool = 0,
  prev = 0,
  pop = 0
export function exhaust(r, dt, t, gas, boost, active) {
  if (!active) jets.removeFromParent()
  else if (jets.parent !== r.root) r.root.add(jets)
  jets.visible = active
  streaks.hidden = !active
  if (!active) {
    spool = pop = prev = 0
    return
  }
  const gear = audio.transmission(r.speed).gear
  if (prev && gear !== prev && r.speed > 10) pop = 0.12
  prev = gear
  pop = max(0, pop - dt)
  const surge = boost ? 1 : 0
  spool = mix(spool, surge, 1 - Math.exp(-dt * 11))
  heat.value = spool
  jetTime.value = t
  const load = gas ? min(1, r.speed / 35) : 0
  const length =
    (spool * 2.35 + pop * 7 + load * 0.34) *
    (0.94 + 0.13 * sin(t * 88) + 0.085 * cos(t * 157))
  for (const flame of jets.children.slice(1)) {
    flame.scale.set(
      0.44 + spool * 0.98 + pop * 3,
      0.5 + spool * 0.96 + pop * 3,
      max(0.01, length),
    )
    flame.visible = length > 0.04
  }
  light.color.set(boost ? 0x4caaff : 0xff6c19)
  light.intensity = length * 0.55
  if (streaks.width !== innerWidth || streaks.height !== innerHeight) {
    streaks.width = innerWidth
    streaks.height = innerHeight
  }
  const w = innerWidth,
    h = innerHeight
  ctx.clearRect(0, 0, w, h)
  const effect = reduced.matches
    ? 0
    : spool * 0.66 + max(0, r.speed - 29) * 0.007
  if (effect < 0.01) return
  ctx.save()
  ctx.translate(w / 2, h * 0.45)
  ctx.scale(w * 0.63, h * 0.69)
  for (let i = 0; i < 74; i++) {
    const a = i * 2.39996,
      k = (i * 0.374 + t * (0.97 + (i % 5) * 0.16)) % 1
    const radius = 0.53 + 0.58 * k,
      dx = cos(a),
      dy = sin(a)
    ctx.strokeStyle = 'rgba(188,231,255,' + effect * (0.13 + 0.64 * k) + ')'
    ctx.lineWidth = 0.0016 + (i % 4) * 0.00062
    ctx.beginPath()
    ctx.moveTo(radius * dx, radius * dy)
    ctx.lineTo((radius + 0.14 * k) * dx, (radius + 0.14 * k) * dy)
    ctx.stroke()
  }
  ctx.restore()
}

// Rotate around a point inside the chassis, keeping the wheels above the road.
const pivot = new T.Vector3()
export function flipPose(r, crash) {
  const u = min(1, crash.age / 0.94)
  const roll = crash.side * 2 * PI * smooth(u)
  r.root.rotation.z = roll
  r.root.rotation.y += crash.side * 0.46 * sin(PI * u)
  pivot.set(0, 1.05, 0).applyQuaternion(r.root.quaternion)
  r.root.position.y += 1.05
  r.root.position.sub(pivot)
}
export function impactView(r, crash) {
  const u = crash.age / 1.38
  const blend = smooth(min(1, u * 5, (1 - u) * 3.4))
  const radius = 7.75 / max(0.56, min(1, camera.aspect))
  const theta = mix(-0.24, 1.51, u)
  const focus = frame(r.d, r.x).v
  focus.y += r.y + 1.05
  const arm = new T.Vector3(
    crash.side * radius * cos(theta),
    1.53 + 0.74 * sin(PI * u),
    radius * sin(theta),
  )
  arm.applyAxisAngle(new T.Vector3(0, 1, 0), frame(r.d).a)
  // Blend around the car at a constant distance, avoiding a chord through the cockpit.
  const offset = camera.position.clone().sub(focus)
  const start = offset.length()
  offset.lerp(arm, blend).setLength(mix(start, arm.length(), blend))
  camera.position.copy(focus).add(offset)
  const original = camera.quaternion.clone()
  camera.lookAt(focus)
  camera.quaternion.slerp(original, 1 - smooth(min(1, blend * 3)))
}

// Tapered ribbons follow the rear fenders through corners and over crests.
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const history = []
const ribbon = new T.BufferGeometry()
const segments = 26
const verts = new T.BufferAttribute(new Float32Array(segments * 4 * 3), 3)
const colors = new T.BufferAttribute(new Float32Array(segments * 4 * 3), 3)
const faces = []
for (let i = 0; i < segments - 1; i++)
  for (const j of [0, 2]) {
    const n = 4 * i + j
    faces.push(n, n + 1, n + 4, n + 1, n + 5, n + 4)
  }
ribbon.setAttribute('position', verts)
ribbon.setAttribute('color', colors)
ribbon.setIndex(faces)
const luminous = {
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  side: T.DoubleSide,
}
const wake = new T.Mesh(
  ribbon,
  new T.MeshBasicMaterial({ ...luminous, vertexColors: true }),
)
wake.frustumCulled = false
const pulse = new T.Mesh(
  new T.RingGeometry(0.953, 1, 80),
  new T.MeshBasicMaterial(luminous),
)
const sparks = new T.InstancedMesh(
  new T.OctahedronGeometry(1),
  new T.MeshBasicMaterial({ transparent: true, depthWrite: false }),
  90,
)
sparks.frustumCulled = false
const spark = new T.Object3D(),
  axis = new T.Vector3(0, 1, 0),
  velocity = new T.Vector3()
const debris = Array.from({ length: sparks.count }, (_, i) => {
  const a = i * 2.39996,
    v = 3 + ((i * 31) % 13)
  sparks.setColorAt(
    i,
    new T.Color([0xffef9e, 0xff8b1e, 0xffda6a, 0xff5028][i % 4]),
  )
  return new T.Vector3(v * cos(a), 1 + ((i * 7) % 11), v * sin(a))
})
const origin = new T.Vector3(),
  tint = new T.Color()
scene.add(wake, pulse, sparks)
let lastCrash = null,
  wasBoosting = false,
  ringAge = 2,
  sparkAge = 2
function shock(r, color, impact) {
  origin.copy(r.root.position)
  origin.y = frame(r.d).v.y + 0.16 + r.y
  pulse.position.copy(origin)
  pulse.rotation.set(r.root.rotation.x - PI / 2, frame(r.d).a, 0, 'YXZ')
  pulse.material.color.set(color)
  ringAge = 0
  if (impact) sparkAge = 0
}
export function spectacle(r, dt, t, crash, boost, color) {
  tint.set(color)
  turboTint.copy(tint)
  if (boost) light.color.copy(tint)
  const ignition = boost && !wasBoosting
  if (ignition) shock(r, color, false)
  if (crash && crash !== lastCrash) shock(r, 0xff762d, true)
  if (crash?.landed && !crash.dust) {
    crash.dust = true
    shock(r, crash.perfect ? 0x47ffcf : 0xffac49, true)
  }
  lastCrash = crash
  wasBoosting = !!boost
  if (!jets.visible && !crash) {
    ringAge = sparkAge = 2
    history.length = 0
  }
  ringAge += dt
  sparkAge += dt
  pulse.visible = ringAge < 0.43 && !reduced.matches
  if (pulse.visible) {
    pulse.scale.setScalar(0.7 + ringAge * 14)
    pulse.material.opacity = (1 - ringAge / 0.43) * 0.9
  }
  sparks.visible = sparkAge < 0.88
  if (sparks.visible) {
    const u = sparkAge * (crash?.landed ? 0.74 : 0.58)
    debris.forEach((v, i) => {
      spark.position.copy(origin).addScaledVector(v, u)
      spark.position.y += 0.37 - 14 * u * u
      if (crash && !crash.landed) spark.position.lerp(r.root.position, 0.36)
      velocity.copy(v)
      velocity.y -= 28 * u
      spark.quaternion.setFromUnitVectors(axis, velocity.normalize())
      spark.scale.set(0.026, 0.11 + 0.035 * (i % 9), 0.026)
      spark.updateMatrix()
      sparks.setMatrixAt(i, spark.matrix)
    })
    sparks.material.opacity = 1 - (sparkAge / 0.88) ** 2
    sparks.instanceMatrix.needsUpdate = true
  }
  if (boost) {
    if (ignition) history.length = 0
    const points = []
    for (const side of [-1, 1])
      for (const y of [0.49, 0.88]) {
        points.push(
          new T.Vector3(side * 1.02, y, 2.32)
            .applyQuaternion(r.root.quaternion)
            .add(r.root.position),
        )
      }
    history.unshift({ points, t })
  }
  while (
    history.length > segments ||
    (history.length && history.at(-1).t < t - 0.31)
  )
    history.pop()
  wake.visible = history.length >= 2 && !crash
  if (wake.visible) {
    history.forEach(({ points, t: stamp }, i) => {
      const f = (1 - (t - stamp) / 0.31) ** 2
      points.forEach((p, j) => {
        const k = i * 4 + j
        verts.setXYZ(k, p.x, p.y, p.z)
        const intensity = f * (j % 2 ? 1.6 : 0.16)
        colors.setXYZ(
          k,
          tint.r * intensity,
          tint.g * intensity,
          tint.b * intensity,
        )
      })
    })
    ribbon.setDrawRange(0, (history.length - 1) * 12)
    verts.needsUpdate = colors.needsUpdate = true
  }
  if (!jets.visible || spool < 0.04) return
  const w = streaks.width,
    h = streaks.height
  const halo = ctx.createRadialGradient(
    w * 0.5,
    h * 0.47,
    h * 0.23,
    w * 0.5,
    h * 0.47,
    Math.hypot(w, h) * 0.51,
  )
  halo.addColorStop(0, color + '00')
  halo.addColorStop(0.66, color + '18')
  halo.addColorStop(1, color + 'a8')
  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  ctx.globalAlpha = spool * (reduced.matches ? 0.3 : 1)
  ctx.fillStyle = halo
  ctx.fillRect(0, 0, w, h)
  ctx.restore()
}
