import * as T from 'three'
import { scene, camera, frame } from './world.js'
import * as audio from './audio.js'

const { sin, cos, PI, min, max } = Math
const mix = (a, b, t) => a + (b - a) * t
const smooth = (t) => t * t * (3 - 2 * t)
const jets = new T.Group()
const light = new T.PointLight(0x60caff, 0, 4)
light.position.set(0, 0.52, 2.03)
jets.add(light)
const nozzle = new T.CylinderGeometry(0.022, 0.163, 1, 16, 16, 1)
  .translate(0, 0.5, 0)
  .rotateX(PI / 2)
const heat = { value: 0 },
  jetTime = { value: 0 }
for (const side of [-1, 1]) {
  const material = new T.ShaderMaterial({
    uniforms: { heat, t: jetTime, side: { value: side } },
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
 void main(){
 vec3 fire=mix(vec3(1.,.25,.025),vec3(.07,.37,1.),heat);
 fire=mix(vec3(1.,.94,.75),fire,smoothstep(0.,.53,along));
 gl_FragColor=vec4(fire,(1.-along)*(.85+.15*sin(34.*along-t*50.)));
 }`,
  })
  const flame = new T.Mesh(nozzle, material)
  flame.position.set(0.55 * side, 0.49, 1.72)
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
    (spool * 1.85 + pop * 7 + load * 0.34) *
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
  light.intensity = length * 2.65
  if (streaks.width !== innerWidth || streaks.height !== innerHeight) {
    streaks.width = innerWidth
    streaks.height = innerHeight
  }
  const w = innerWidth,
    h = innerHeight
  ctx.clearRect(0, 0, w, h)
  const effect = spool * 0.42 + max(0, r.speed - 29) * 0.007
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
  const theta = mix(-0.3, 1.51, u)
  const view = frame(
    r.d - 6.5 * sin(theta),
    r.x + crash.side * 6.5 * cos(theta),
  ).v
  view.y += 2.25 + 0.63 * sin(PI * u)
  const focus = frame(r.d, r.x).v
  focus.y += r.y + 1.1
  const original = camera.quaternion.clone()
  camera.position.lerp(view, blend)
  camera.lookAt(focus)
  camera.quaternion.slerp(original, 1 - blend)
}
