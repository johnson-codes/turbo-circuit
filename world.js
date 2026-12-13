import { atmosphere, grove } from './environment.js'
export let weatherFrame
import { buildFans } from './fans.js'
export let updateFans
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
export const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(52, 1, 0.08, 650)
export const renderer = new T.WebGLRenderer({
  canvas: document.querySelector('#game'),
  antialias: true,
})
const { sin, cos, PI } = Math,
  tau = 2 * PI
let seed = 42
export const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
scene.fog = new T.FogExp2(0xc0eeff, 0.005)
scene.background = new T.Color(0x53caff)
scene.add(new T.HemisphereLight(0xfffaff, 0xc4ccff, 1.85))
const sun = new T.DirectionalLight(0xffedc9, 2.25)
sun.position.set(60, 95, -45)
scene.add(sun)
const navy = 0x131d39,
  white = 0xfff9e8,
  red = 0xff253e,
  gold = 0xffbd05
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  parent.add(g)
  g.position.set(x, y, z)
  return g
}
const mats = new Map(),
  unit = new T.BoxGeometry(),
  sphere = new T.SphereGeometry(1, 24, 16)
function mesh(p, geo, c, x, y, z) {
  if (!c.isMaterial && !mats.has(c))
    mats.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.48 }))
  const m = new T.Mesh(geo, c.isMaterial ? c : mats.get(c))
  m.position.set(x, y, z)
  p.add(m)
  return m
}
export function box(p, c, x, y, z, w, h, d, r = 0) {
  const m = mesh(
    p,
    r ? new RoundedBoxGeometry(w, h, d, 2, r) : unit,
    c,
    x,
    y,
    z,
  )
  if (!r) m.scale.set(w, h, d)
  return m
}
function ball(p, c, x, y, z, w, h = w, d = w) {
  const m = mesh(p, sphere, c, x, y, z)
  m.scale.set(w, h, d)
  return m
}
function tube(p, c, x, y, z, r, h, top = r) {
  return mesh(p, new T.CylinderGeometry(top, r, h, 24), c, x, y, z)
}
// Combine fixed parts in parent space to keep draw calls low.
export function bake(p) {
  p.updateWorldMatrix(true, true)
  const inverse = p.matrixWorld.clone().invert(),
    parts = []
  p.traverse((m) => {
    if (!m.isMesh) return
    const geo = m.geometry.index
      ? m.geometry.toNonIndexed()
      : m.geometry.clone()
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, m.matrixWorld))
    const colors = new Float32Array(geo.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3)
      m.material.color.toArray(colors, i)
    geo.setAttribute('color', new T.BufferAttribute(colors, 3))
    parts.push(geo)
  })
  p.clear()
  return mesh(
    p,
    mergeGeometries(parts),
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.47 }),
    0,
    0,
    0,
  )
}
function texture(draw, w = 512, h = 256) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}
function sign(text, bg, fg, size = 105, width = 1024) {
  return new T.MeshBasicMaterial({
    map: texture(
      (c, w, h) => {
        c.fillStyle = bg
        c.fillRect(0, 0, w, h)
        c.fillStyle = fg
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.font = size + 'px "Racing Sans One",sans-serif'
        c.fillText(text, w / 2, h * 0.48, w * 0.94)
      },
      width,
      160,
    ),
  })
}
const shade = new T.MeshBasicMaterial({
  map: texture(
    (c) => {
      const grad = c.createRadialGradient(128, 128, 25, 128, 128, 128)
      grad.addColorStop(0, '#030727ed')
      grad.addColorStop(0.65, '#030727bb')
      grad.addColorStop(1, '#03072700')
      c.fillStyle = grad
      c.fillRect(0, 0, 256, 256)
    },
    256,
    256,
  ),
  transparent: true,
  depthWrite: false,
})
export function shadow(p, w, d) {
  const m = mesh(p, new T.PlaneGeometry(w, d), shade, 0, 0.035, 0)
  m.rotation.order = 'YXZ'
  m.rotation.x = -PI / 2
  return m
}
export const names = [
  'Pip',
  'Mochi',
  'Basil',
  'Coco',
  'Luna',
  'Boba',
  'Kiwi',
  'Sunny',
]
export const paints = [
  0xf21c31, 0x9c50ff, 0x00bea6, 0xff8d00, 0xff4183, 0x198aff, 0x78cf10,
  0xffcc00,
]
export function kart(n, { paint = n, body = 0, tires = 0, style = 0 } = {}) {
  const root = group(scene),
    p = group(root),
    c = paints[paint],
    fur = [
      0xb54a19,
      white,
      0x93553b,
      0xc88636,
      0xcb929c,
      white,
      0x4a925a,
      0xffb410,
    ][n]
  // Skid plate, frame rails and axle housings visible during a roll.
  box(p, 0x3d424b, 0, 0.167, 0.03, 1.18, 0.069, 2.45, 0.033)
  for (const s of [-1, 1]) {
    box(p, 0x747b85, s * 0.56, 0.131, 0, 0.07, 0.08, 2.23)
    tube(p, 0x43454b, 0, 0.39, s * 0.94, 0.106, 2.17).rotation.z = PI / 2
    box(p, 0x1c1e24, s * 0.41, 0.122, 0, 0.206, 0.04, 1.77)
    for (let j = -2; j <= 2; j++)
      tube(p, 0x999da5, s * 0.56, 0.087, j * 0.47, 0.035, 0.023)
  }
  for (let j = -3; j <= 3; j++)
    box(p, 0x20232a, 0, 0.118, j * 0.22, 0.46, 0.05, 0.087)
  const wheels = []
  const tire = 0x151829
  box(p, navy, 0, 0.35, 0, 1.72, 0.35, 2.64, 0.15)
  box(p, c, 0, 0.61, 0.02, 1.67, 0.58, 2.51, 0.22)
  box(p, c, 0, 0.69, -0.98, 1.3, 0.54, 1.13, 0.23)
  box(p, white, 0, 0.71, -0.99, 0.34, 0.54, 1.14, 0.08)
  box(p, navy, 0, 0.31, -1.55, 2.05, 0.24, 0.31, 0.105)
  box(p, c, 0, 0.46, -1.55, 2.13, 0.17, 0.33, 0.08)
  box(p, navy, 0, 0.58, -1.57, 0.68, 0.21, 0.07, 0.03)
  if (body === 1) {
    // Rally body with a raised hood, roof lights and broad wheel arches.
    box(p, c, 0, 0.83, -1.03, 1.93, 0.57, 1.03, 0.14)
    box(p, navy, 0, 0.89, -1.55, 1.42, 0.34, 0.09, 0.04)
    for (let j = -3; j <= 3; j++)
      box(p, 0xb1c5cc, j * 0.18, 0.88, -1.605, 0.068, 0.25, 0.04)
    for (const s of [-1, 1]) {
      for (const z of [-0.92, 0.94])
        box(p, c, s * 0.995, 1.025, z, 0.66, 0.185, 1.16, 0.08)
      for (let j = 0; j < 2; j++) {
        const x = s * (0.31 + j * 0.43)
        tube(p, navy, x, 1.2, -1.26, 0.184, 0.21).rotation.x = PI / 2
        tube(p, 0xffef91, x, 1.2, -1.375, 0.135, 0.023).rotation.x = PI / 2
      }
      box(p, navy, s * 0.88, 0.7, 1.21, 0.16, 1.15, 0.15)
    }
    box(p, c, 0, 0.97, 1.28, 1.95, 0.46, 0.28, 0.085)
  }
  if (body === 2) {
    // Aero kit: double front wing, split side pods and high rear wing.
    box(p, navy, 0, 0.235, -1.825, 2.56, 0.095, 0.46, 0.035)
    box(p, c, 0, 0.38, -1.847, 2.43, 0.085, 0.24, 0.035)
    box(p, c, 0, 0.61, -1.475, 0.52, 0.43, 1.29, 0.14).rotation.x = -0.32
    box(p, white, 0, 0.71, -1.455, 0.17, 0.285, 1.29, 0.075).rotation.x = -0.32
    for (const s of [-1, 1]) {
      box(p, c, s * 1.21, 0.407, -1.83, 0.124, 0.435, 0.54, 0.052)
      box(p, navy, s * 0.62, 1.21, 1.17, 0.175, 0.786, 0.12)
      box(p, c, s * 1.193, 1.54, 1.21, 0.113, 0.47, 0.63, 0.03)
      box(p, navy, s * 1.09, 0.645, 0, 0.38, 0.32, 0.8, 0.1)
    }
    box(p, c, 0, 1.59, 1.23, 2.41, 0.159, 0.51, 0.045)
  }
  for (const s of [-1, 1]) {
    for (const z of [-0.92, 0.94]) {
      const wheel = group(root)
      const x = s * 0.99
      const rubber = tube(wheel, tire, x, 0.43, z, 0.43, 0.48)
      if (tires === 1) {
        for (let j = 0; j < 16; j++) {
          const a = (j * tau) / 16
          box(
            wheel,
            0x282832,
            x,
            0.43 + 0.435 * cos(a),
            z + 0.435 * sin(a),
            0.56,
            0.09,
            0.115,
          ).rotation.x = a
        }
        tube(wheel, 0xffae09, s * 1.239, 0.43, z, 0.36, 0.028).rotation.z =
          PI / 2
      }
      if (tires === 2) {
        tube(wheel, white, s * 1.23, 0.43, z, 0.398, 0.038).rotation.z = PI / 2
        for (let j = 0; j < 6; j++) {
          const a = (j * tau) / 6
          box(
            wheel,
            white,
            s * 1.29,
            0.43 + 0.17 * cos(a),
            z + 0.17 * sin(a),
            0.022,
            0.22,
            0.042,
          ).rotation.x = a
        }
      }
      rubber.rotation.z = PI / 2
      for (const [r, a, col] of [
        [0.365, 1.218, 0x303550],
        [0.29, 1.252, tires === 1 ? navy : c],
        [0.21, 1.257, navy],
        [0.126, 1.294, tires === 2 ? c : 0xffd22b],
      ]) {
        tube(wheel, col, s * a, 0.43, z, r, 0.04).rotation.z = PI / 2
      }
      for (let j = 0; j < 12; j++) {
        const a = (j * tau) / 12
        box(
          wheel,
          0x232638,
          x,
          0.43 + 0.425 * cos(a),
          z + 0.425 * sin(a),
          0.45,
          0.016,
          0.045,
        ).rotation.x = a
      }
      const rim = bake(wheel)
      rim.position.set(-x, -0.43, -z)
      wheel.position.set(x, 0.43, z)
      wheels.push(wheel)
    }
    box(p, navy, s * 0.65, 0.655, -1.438, 0.55, 0.31, 0.24, 0.11).rotation.z =
      s * 0.13
    box(p, 0xfff8bc, s * 0.65, 0.68, -1.54, 0.42, 0.19, 0.12, 0.06).rotation.z =
      s * 0.13
    box(p, c, s * 0.92, 0.51, 0, 0.46, 0.43, 1.12, 0.14)
    box(p, white, s * 1.15, 0.54, 0, 0.03, 0.11, 0.78)
    box(p, navy, s * 0.56, 0.97, 1.08, 0.1, 0.58, 0.11)
    for (const [z, radius, depth, metal] of [
      [1.35, 0.224, 0.49, 0x252a31],
      [1.55, 0.212, 0.27, 0x787f89],
      [1.635, 0.223, 0.078, 0x454b56],
      [1.696, 0.215, 0.046, 0xbfc4ca],
      [1.72, 0.177, 0.016, 0x110e0d],
    ]) {
      tube(p, metal, s * 0.55, 0.49, z, radius, depth).rotation.x = PI / 2
    }
    for (let j = 0; j < 4; j++)
      box(p, 0x232b32, s * (0.065 + j * 0.092), 0.34, 1.37, 0.047, 0.21, 0.25)

    box(p, red, s * 0.27, 0.7, 1.29, 0.39, 0.12, 0.09, 0.035)
  }
  box(p, c, 0, 1.24, 1.1, 2, 0.15, 0.47, 0.07)
  box(p, white, 0, 1.25, 1.1, 0.36, 0.16, 0.48, 0.03)
  ball(p, navy, 0, 1, 0.45, 0.63, 0.58, 0.38)
  ball(p, c, 0, 1.16, 0.07, 0.51, 0.6, 0.42)
  ball(p, 0x252932, 0, 1.35, -0.16, 0.41, 0.44, 0.27)
  tube(p, 0x242633, 0, 1.608, 0, 0.371, 0.22)
  for (const s of [-1, 1]) {
    box(
      p,
      0x11141b,
      s * 0.22,
      1.375,
      -0.419,
      0.113,
      0.51,
      0.068,
      0.029,
    ).rotation.z = -s * 0.18
    box(p, 0xb8bec2, s * 0.222, 1.37, -0.455, 0.135, 0.105, 0.044, 0.018)
    ball(p, c, s * 0.434, 1.43, -0.02, 0.218, 0.22, 0.247)
    ball(p, 0xf1ebe0, s * 0.45, 1.46, -0.04, 0.219, 0.065, 0.248)
  }

  mesh(
    p,
    new T.TorusGeometry(0.39, 0.066, 10, 32),
    navy,
    0,
    1.15,
    -0.63,
  ).rotation.x = 0.6
  for (const s of [-1, 1]) {
    ball(p, c, s * 0.46, 1.21, -0.19, 0.21, 0.2, 0.45).rotation.x = 0.26
    ball(p, 0x191b23, s * 0.37, 1.24, -0.57, 0.164, 0.166, 0.181)
    for (let j = 0; j < 3; j++)
      ball(
        p,
        0x363c47,
        s * (0.32 + j * 0.056),
        1.262,
        -0.722,
        0.032,
        0.084,
        0.041,
      )
  }
  bake(p)
  const head = group(root, 0, 1.99, 0.04)
  head.scale.set(0.76, 0.83, 0.84)
  ball(head, fur, 0, 0, 0, 0.761, 0.716, 0.714)

  const bunny = n === 1 || n === 4,
    bear = n === 2 || n === 5
  for (const s of [-1, 1]) {
    const ear = group(head, s * 0.526, 0.575, 0)
    ear.rotation.z = -s * 0.36
    if (bunny || bear) {
      ball(ear, fur, 0, 0, 0, 0.215, bunny ? 0.66 : 0.24, 0.18)
      ball(
        ear,
        bear ? navy : 0xff8896,
        0,
        0,
        -0.09,
        0.145,
        bunny ? 0.52 : 0.15,
        0.109,
      )
    } else if (n !== 6) {
      const shape = new T.Shape()
      shape.moveTo(-0.36, -0.28)
      shape.quadraticCurveTo(0, 1, 0.36, -0.28)
      shape.closePath()
      for (const [z, col, k] of [
        [-0.08, fur, 1],
        [-0.17, 0x602139, 0.7],
      ]) {
        const m = mesh(
          ear,
          new T.ExtrudeGeometry(shape, {
            depth: 0.14,
            bevelSegments: 5,
            bevelSize: 0.072,
            bevelThickness: 0.08,
          }),
          col,
          0,
          0,
          z,
        )
        m.scale.setScalar(k)
      }
    }
    const cheek = ball(
      head,
      0xe5d4b9,
      s * 0.273,
      -0.265,
      -0.382,
      0.393,
      0.235,
      0.279,
    )
    cheek.rotation.z = s * 0.31
    const eye = group(head, s * 0.304, 0.026, -0.656)
    eye.rotation.y = -s * 0.38
    eye.rotation.z = s * 0.22
    if (n === 5) ball(eye, 0x202026, 0, 0, 0.029, 0.219, 0.197, 0.086)
    ball(eye, 0x261713, 0, 0, 0, 0.141, 0.085, 0.047)
    ball(eye, 0xe8ddc3, 0, 0, -0.013, 0.121, 0.064, 0.043)
    ball(eye, 0x98501b, -s * 0.022, 0, -0.044, 0.066, 0.061, 0.031)
    ball(eye, 0x111117, -s * 0.023, 0, -0.066, 0.034, 0.057, 0.017)
    ball(eye, white, 0.011, 0.026, -0.079, 0.014)
    ball(eye, 0x361f1a, 0, 0.092, 0.002, 0.179, 0.037, 0.052).rotation.z =
      s * 0.086
  }
  ball(head, 0xead9c1, 0, -0.19, -0.68, 0.273, 0.188, 0.288)
  ball(head, 0x201918, 0, -0.142, -0.93, 0.127, 0.079, 0.082)
  for (const s of [-1, 1])
    ball(head, 0x09090b, s * 0.058, -0.15, -1, 0.024, 0.018, 0.013)
  ball(head, 0x3e2622, 0, -0.292, -0.918, 0.135, 0.016, 0.021)
  // Racing goggles
  const goggles = group(head, 0, 0.412, 0)
  goggles.rotation.x = 0.2
  tube(goggles, navy, 0, 0, 0, 0.715, 0.139, 0.62).scale.z = 0.91
  for (const s of [-1, 1]) {
    const lens = group(goggles, s * 0.29, 0.04, -0.547)
    lens.rotation.y = -s * 0.41
    ball(lens, navy, 0, 0, 0, 0.335, 0.222, 0.137)
    ball(lens, 0x4b5661, 0, 0, -0.034, 0.315, 0.205, 0.126)
    ball(lens, 0x142435, 0, 0, -0.063, 0.269, 0.171, 0.116)
    ball(lens, 0x496a81, 0, 0.054, -0.129, 0.213, 0.083, 0.056)
    ball(lens, white, 0.093, 0.085, -0.17, 0.056, 0.025, 0.019)
  }
  if (style) {
    head.remove(goggles)
    if (style === 1) {
      ball(head, c, 0, 0.51, 0, 0.827, 0.31, 0.72)
      ball(head, c, 0, 0.46, -0.62, 0.745, 0.066, 0.48)
      ball(head, white, 0, 0.811, 0, 0.082, 0.057, 0.082)
      ball(head, white, 0, 0.614, -0.675, 0.116, 0.102, 0.036)
    } else {
      for (const s of [-1, 1]) {
        ball(head, navy, s * 0.785, 0.008, 0.023, 0.145, 0.313, 0.315)
        ball(head, c, s * 0.875, 0.008, 0.023, 0.118, 0.253, 0.258)
        ball(head, white, s * 0.978, 0.008, 0.023, 0.032, 0.133, 0.133)
      }
      mesh(head, new T.TorusGeometry(0.807, 0.071, 8, 30, PI), navy, 0, 0, 0.02)
      tube(head, c, 0, 0.403, 0, 0.707, 0.128, 0.626).scale.z = 0.91
    }
  }
  const face = bake(head)
  // Fine directional fur shading across the face and ears.
  const { position, color } = face.geometry.attributes
  for (let j = 0; j < position.count; j++) {
    const x = position.getX(j),
      y = position.getY(j),
      z = position.getZ(j)
    const k = 0.88 + 0.14 * y + 0.064 * Math.sin(110 * x + 32 * y + 48 * z)
    color.setXYZ(j, color.getX(j) * k, color.getY(j) * k, color.getZ(j) * k)
  }

  ball(head, 0x260f0e, 0, -0.302, -0.915, 0.115, 0.022, 0.021).name = 'mouth'
  const plate = mesh(
    root,
    new T.PlaneGeometry(0.58, 0.32),
    sign('0' + (n + 1), '#122047', '#ffffff', 148, 300),
    0,
    0.67,
    -1.612,
  )
  plate.rotation.y = PI
  return { root, head, wheels, shade: shadow(scene, 4.6, 5) }
}
const curve = new T.CatmullRomCurve3(
  [
    [95, 0],
    [94, -60],
    [59, -109],
    [-8, -112],
    [-79, -88],
    [-92, -42],
    [-62, 10],
    [-97, 70],
    [-61, 115],
    [10, 112],
    [76, 84],
    [95, 50],
  ].map(([x, z]) => new T.Vector3(x, 0, z)),
  true,
)
curve.arcLengthDivisions = 3000
export const length = curve.getLength()
// Smooth climbs start and end level, including across the finish seam.
export function elevation(d) {
  const t = ((d % length) + length) % length
  if (t < 62) return 0
  for (const [start, end, height] of hills) {
    if (t >= start && t < end)
      return height * sin((PI * (t - start)) / (end - start)) ** 2
  }
  return 0
}
const hills = [
  [62, 229, 17],
  [233, 373, 11],
  [377, 602, 28],
  [608, 699, 6],
]
export function slope(d) {
  return Math.atan(elevation(d + 0.5) - elevation(d - 0.5))
}
export function frame(d, x = 0) {
  const t = (((d / length) % 1) + 1) % 1,
    v = curve.getPointAt(t),
    u = curve.getTangentAt(t),
    a = Math.atan2(-u.x, -u.z)
  v.x += x * cos(a)
  v.z -= x * sin(a)
  v.y = elevation(d)
  return { v, a }
}
export function put(m, d, x = 0, y = 0) {
  const { v, a } = frame(d, x)
  m.position.copy(v)
  m.position.y += y
  m.rotation.order = 'YXZ'
  m.rotation.y = a
  m.rotation.x = slope(d) + (m.material === shade ? -PI / 2 : 0)
  return m
}
function strip(l, r, y, h, c, step = 2, from = 0, to = length) {
  const verts = [],
    colors = [],
    uv = [],
    idx = [],
    N = Math.ceil((to - from) / step)
  for (let i = 0; i <= N; i++) {
    const d = from + ((to - from) * i) / N
    for (const [x, k] of [
      [l, 0],
      [r, 1],
    ]) {
      const { v } = frame(d, x)
      verts.push(v.x, v.y + (k ? h : y), v.z)
      uv.push(k, d / 6)
    }
    if (i < N) {
      const j = 2 * i
      idx.push(j, j + 1, j + 2, j + 2, j + 1, j + 3)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const mat = c.isMaterial ? c : new T.MeshLambertMaterial({ color: c })
  mat.side = T.DoubleSide
  return mesh(scene, geo, mat, 0, 0, 0)
}
export const crowdTime = { value: 0 }
export function stadium() {
  const turf = texture(
    (c, w, h) => {
      for (let j = 0; j < 8; j++) {
        c.fillStyle = j % 2 ? '#65834c' : '#587644'
        c.fillRect(0, (j * h) / 8, w, h / 8)
      }
      for (let i = 0; i < 125000; i++) {
        c.fillStyle = random() < 0.5 ? '#101a0f44' : '#e3db902e'
        c.fillRect(random() * w, random() * h, 1.5, 3)
      }
    },
    512,
    512,
  )
  turf.wrapT = turf.wrapS = T.RepeatWrapping
  turf.repeat.set(22, 22)
  box(scene, new T.MeshLambertMaterial({ map: turf }), 0, -0.56, 0, 600, 1, 600)
  const verge = turf.clone()
  verge.repeat.set(0.55, 0.24)
  const asphalt = texture(
    (c, w, h) => {
      c.fillStyle = '#48484b'
      c.fillRect(0, 0, w, h)
      for (let i = 0; i < 140000; i++) {
        c.fillStyle = random() < 0.5 ? '#0003' : '#fff2'
        c.fillRect(random() * w, random() * h, 1, 1)
      }
    },
    1024,
    512,
  )
  asphalt.wrapT = T.RepeatWrapping
  const road = new T.MeshStandardMaterial({ map: asphalt, roughness: 0.93 })
  weatherFrame = atmosphere(scene, sun, road, random)

  strip(-11, 11, -0.032, -0.032, 0x69738a)
  for (const side of [-1, 1]) {
    strip(11 * side, 11 * side, -0.03, -29, 0x505e76)
    strip(
      11 * side,
      18 * side,
      -0.06,
      -0.06,
      new T.MeshLambertMaterial({ map: verge }),
    )
    strip(18 * side, 18 * side, 0, -29, 0x4b835b)
  }
  const track = strip(-10, 10, 0, 0, road, 1)
  track.name = 'asphalt'
  const fixed = group(scene)
  for (const s of [-1, 1]) {
    strip(9 * s, 9.27 * s, 0.018, 0.018, white)
    strip(9.36 * s, 10.5 * s, 0.02, 0.02, white)
    strip(11 * s, 11 * s, 0, 1.2, 0x435365)
    strip(11 * s, 11.55 * s, 1.2, 1.2, 0xffdb32)
    for (let d = 0; d < length; d += 4) {
      put(box(fixed, red, 0, 0, 0, 1.15, 0.025, 2), d, 9.93 * s, 0.034)
      if (d % 12 === 0)
        put(box(fixed, white, 0, 0, 0, 0.15, 0.018, 2.6), d, 3.5 * s, 0.016)
      if (d % 8 === 0)
        put(box(fixed, 0x738599, 0, 0, 0, 0.12, 1.04, 3.9), d, 11 * s, 0.6)
    }
  }
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 30; i++)
      put(
        box(fixed, (i + j) % 2 ? white : navy, 0, 0, 0, 0.61, 0.012, 0.61),
        j * 0.6,
        i * 0.6 - 8.7,
        0.014,
      )
  for (let i = 0; i < 8; i++) {
    const p = put(group(fixed), -3 - 3.8 * i, i % 2 ? 2 : -2, 0.022)
    for (const s of [-1, 1]) box(p, white, 1.6 * s, 0, 0.55, 0.12, 0.012, 1.1)
    box(p, white, 0, 0, 0, 3.3, 0.012, 0.13)
  }
  const arch = put(group(scene), 0)
  arch.name = 'arch'
  for (const s of [-1, 1]) {
    box(arch, navy, 10 * s, 4, 0, 1, 8, 1)
    box(arch, gold, 10 * s, 3, 0, 1.15, 5, 1.15)
  }
  box(arch, navy, 0, 7.7, 0, 21.6, 3, 1.3)
  box(arch, red, 0, 9.31, 0, 21.6, 0.3, 1.4)
  const banner = sign('TURBO CIRCUIT', '#132043', '#ffdc23', 151)
  for (const s of [-1, 1]) {
    box(arch, banner, 0, 7.7, s * 0.69, 15, 2.5, 0.05)
    for (let j = 0; j < 4; j++)
      for (let k = 0; k < 4; k++)
        if ((j + k) % 2 === 0)
          box(
            arch,
            white,
            s * (8 + j * 0.62),
            6.8 + k * 0.61,
            0,
            0.62,
            0.61,
            1.35,
          )
  }
  // Continuous spectator terraces and upper canopy
  strip(18, 18, 0, 3, navy)
  for (let i = 0; i < 10; i++) {
    const x = 18 + 1.46 * i,
      h = 3 + i * 1.071
    strip(x, x + 1.46, h, h, 0x476692)
    strip(x + 1.46, x + 1.46, h, h + 1.071, 0x223967)
  }
  strip(32.6, 33, 13.71, 14, navy)
  strip(18, 18, 3, 3.12, white)
  strip(33, 33, 14, 16, 0x163367)
  strip(33, 23, 16, 17, white)
  strip(23, 23, 16.45, 17.05, 0x4b6176)
  updateFans = buildFans(scene, renderer, frame, length, random, crowdTime)
  const palette = [red, white, 0x26e3ff, gold, 0xf45fa1, 0x475dfd, 0x56e186]
  const ad = sign('★  SUNBURST  ★', '#0048ac', '#ffffff', 128)
  for (let i = 0; i < 36; i++) {
    const d = (i * length) / 36,
      p = put(group(fixed), d)
    box(p, white, 30, 10, 0, 0.48, 13, 0.48)
    box(p, navy, 23, 18.6, 0, 0.1, 3.8, 0.1)
    box(p, palette[i % 7], 23, 19.5, 1.65, 0.1, 1.8, 3.3)
    if (i % 3 === 0) {
      const lamp = put(group(fixed), d, 26)
      box(lamp, navy, 0, 12, 0, 0.56, 24, 0.56)
      box(lamp, navy, 0, 24, 0, 0.8, 4, 8)
      for (let k = 0; k < 6; k++)
        for (let j = 0; j < 3; j++)
          box(
            lamp,
            0xfffee0,
            -0.51,
            22.8 + 1.2 * j,
            k * 1.25 - 3.1,
            0.3,
            0.96,
            1.05,
          )
    }
    put(box(scene, ad, 0, 0, 0, 0.14, 1.9, 13), d, 17.8, 1.65)
  }
  // Steel canopy trusses and braces above the spectator sections.
  for (let d = 0; d < length; d += 6) {
    const rib = put(group(fixed), d)
    box(rib, 0x4c565c, 28, 15.97, 0, 10.2, 0.16, 0.17).rotation.z = -0.095
    box(rib, 0x394350, 28, 15.63, 0, 10, 0.14, 0.17).rotation.z = -0.042
    box(rib, 0x46515d, 32, 12.3, 0, 0.23, 7.2, 0.27)
    for (let i = 0; i < 8; i++)
      box(
        rib,
        0x47525c,
        24 + i,
        16.16 - i * 0.065,
        0,
        1.23,
        0.105,
        0.1,
      ).rotation.z = i % 2 ? 0.41 : -0.41
  }
  bake(fixed)
  grove(scene, frame, length, random)
}
export function prop(type, d, x) {
  const g = put(group(scene), d, x)
  if (type === 'box') {
    box(g, 0x1fc9ff, 0, 0, 0, 1.5, 1.5, 1.5, 0.19)
    const q = sign('?', '#2855e2', '#fff65e', 164, 160)
    for (let j = 0; j < 4; j++) {
      const p = group(g)
      p.rotation.y = (j * PI) / 2
      box(p, q, 0, 0, 0.75, 1.26, 1.26, 0.03)
    }
  } else if (type === 'ramp') {
    const p = group(g, 0, 0.59, 3)
    p.rotation.x = 0.19
    box(p, 0xff6921, 0, 0, 0, 6, 0.18, 6.1)
    for (let i = -1; i <= 1; i++)
      for (const s of [-1, 1])
        box(p, 0xffeb52, s * 1.23, 0.1, 1.72 * i, 2.94, 0.04, 0.5).rotation.y =
          -s * 0.42
  } else {
    box(g, 0xb35322, 0, 0.76, 0, 1.6, 1.52, 1.6, 0.08)
    for (const z of [-1, 1])
      for (const s of [-1, 1])
        box(g, 0xf9a446, 0, 0.77, 0.82 * z, 1.95, 0.26, 0.07).rotation.z =
          s * 0.76
    bake(g)
  }
  return { type, d, x, g }
}
