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
const paints = [
  0xf21c31, 0x9c50ff, 0x00bea6, 0xff8d00, 0xff4183, 0x198aff, 0x78cf10,
  0xffcc00,
]
export function kart(n) {
  const root = group(scene),
    p = group(root),
    c = paints[n],
    fur = [
      0xff6814,
      white,
      0x93553b,
      0xffac42,
      0xffb0cc,
      white,
      0x68d692,
      0xffb410,
    ][n]
  const tire = 0x151829
  box(p, navy, 0, 0.35, 0, 1.72, 0.35, 2.64, 0.15)
  box(p, c, 0, 0.61, 0.02, 1.67, 0.58, 2.51, 0.22)
  box(p, c, 0, 0.69, -0.98, 1.3, 0.54, 1.13, 0.23)
  box(p, white, 0, 0.71, -0.99, 0.34, 0.54, 1.14, 0.08)
  box(p, navy, 0, 0.31, -1.55, 2.05, 0.24, 0.31, 0.105)
  box(p, c, 0, 0.46, -1.55, 2.13, 0.17, 0.33, 0.08)
  box(p, navy, 0, 0.58, -1.57, 0.68, 0.21, 0.07, 0.03)
  for (const s of [-1, 1]) {
    for (const z of [-0.92, 0.94]) {
      const x = s * 0.99
      const rubber = tube(p, tire, x, 0.43, z, 0.43, 0.48)
      rubber.rotation.z = PI / 2
      for (const [r, a, col] of [
        [0.365, 1.218, 0x303550],
        [0.29, 1.244, c],
        [0.21, 1.257, navy],
        [0.126, 1.27, 0xffd22b],
      ]) {
        tube(p, col, s * a, 0.43, z, r, 0.04).rotation.z = PI / 2
      }
      for (let j = 0; j < 12; j++) {
        const a = (j * tau) / 12
        box(
          p,
          0x232638,
          x,
          0.43 + 0.425 * cos(a),
          z + 0.425 * sin(a),
          0.45,
          0.016,
          0.045,
        ).rotation.x = a
      }
    }
    box(p, navy, s * 0.65, 0.655, -1.438, 0.55, 0.31, 0.24, 0.11).rotation.z =
      s * 0.13
    box(p, 0xfff8bc, s * 0.65, 0.68, -1.54, 0.42, 0.19, 0.12, 0.06).rotation.z =
      s * 0.13
    box(p, c, s * 0.92, 0.51, 0, 0.46, 0.43, 1.12, 0.14)
    box(p, white, s * 1.15, 0.54, 0, 0.03, 0.11, 0.78)
    box(p, navy, s * 0.56, 0.97, 1.08, 0.1, 0.58, 0.11)
    tube(p, 0x626580, s * 0.55, 0.49, 1.33, 0.17, 0.43).rotation.x = PI / 2
    tube(p, navy, s * 0.55, 0.49, 1.55, 0.122, 0.05).rotation.x = PI / 2
    box(p, red, s * 0.27, 0.7, 1.29, 0.39, 0.12, 0.09, 0.035)
  }
  box(p, c, 0, 1.24, 1.1, 2, 0.15, 0.47, 0.07)
  box(p, white, 0, 1.25, 1.1, 0.36, 0.16, 0.48, 0.03)
  ball(p, navy, 0, 1, 0.45, 0.63, 0.58, 0.38)
  ball(p, c, 0, 1.16, 0.07, 0.51, 0.6, 0.42)
  ball(p, white, 0, 1.26, -0.19, 0.35, 0.41, 0.24)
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
    ball(p, white, s * 0.37, 1.24, -0.57, 0.2)
  }
  bake(p)
  const head = group(root, 0, 1.99, 0.04)
  ball(head, fur, 0, 0, 0, 0.82, 0.719, 0.71)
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
    ball(head, white, s * 0.29, -0.237, -0.398, 0.461, 0.31, 0.28).rotation.z =
      s * 0.26
    const eye = group(head, s * 0.336, 0.015, -0.632)
    eye.rotation.y = -s * 0.36
    if (n === 5) ball(eye, navy, 0, 0, 0.025, 0.236, 0.247, 0.078)
    ball(eye, 0x180e21, 0, 0, -0.01, 0.104, 0.153, 0.063)
    ball(eye, 0xffffff, 0.029, 0.056, -0.068, 0.038)
    ball(head, 0xff917b, s * 0.532, -0.172, -0.598, 0.106, 0.047, 0.04)
    ball(head, navy, s * 0.29, 0.253, -0.619, 0.115, 0.035, 0.033).rotation.z =
      s * 0.23
  }
  ball(head, white, 0, -0.19, -0.637, 0.269, 0.196, 0.165)
  ball(head, 0x261322, 0, -0.118, -0.804, 0.108, 0.076, 0.053)
  ball(head, 0x48152b, 0, -0.287, -0.776, 0.094, 0.064, 0.023)
  ball(head, 0xff6477, 0, -0.307, -0.79, 0.06, 0.032, 0.012)
  // Racing goggles
  const goggles = group(head, 0, 0.412, 0)
  goggles.rotation.x = 0.2
  tube(goggles, navy, 0, 0, 0, 0.715, 0.139, 0.62).scale.z = 0.91
  for (const s of [-1, 1]) {
    const lens = group(goggles, s * 0.29, 0.04, -0.547)
    lens.rotation.y = -s * 0.41
    ball(lens, navy, 0, 0, 0, 0.335, 0.222, 0.137)
    ball(lens, gold, 0, 0, -0.034, 0.315, 0.205, 0.126)
    ball(lens, 0x1265a8, 0, 0, -0.063, 0.269, 0.171, 0.116)
    ball(lens, 0x67ebff, 0, 0.054, -0.129, 0.213, 0.083, 0.056)
    ball(lens, white, 0.093, 0.085, -0.17, 0.056, 0.025, 0.019)
  }
  bake(head)
  const plate = mesh(
    root,
    new T.PlaneGeometry(0.58, 0.32),
    sign('0' + (n + 1), '#122047', '#ffffff', 148, 300),
    0,
    0.67,
    -1.612,
  )
  plate.rotation.y = PI
  return { root, head, shade: shadow(scene, 4.6, 5) }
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
export function frame(d, x = 0) {
  const t = (((d / length) % 1) + 1) % 1,
    v = curve.getPointAt(t),
    u = curve.getTangentAt(t),
    a = Math.atan2(-u.x, -u.z)
  v.x += x * cos(a)
  v.z -= x * sin(a)
  return { v, a }
}
export function put(m, d, x = 0, y = 0) {
  const { v, a } = frame(d, x)
  m.position.copy(v)
  m.position.y = y
  m.rotation.y = a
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
      verts.push(v.x, k ? h : y, v.z)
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
  const sky = new T.Mesh(
    new T.SphereGeometry(490, 40, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      vertexShader:
        'varying float y; void main(){y=position.y/490.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying float y;void main(){gl_FragColor=vec4(mix(vec3(.63,.91,1.),vec3(.015,.45,.98),smoothstep(-.06,.58,y)),1.);}',
    }),
  )
  scene.add(sky)
  box(scene, 0x64cd58, 0, -0.56, 0, 600, 1, 600)
  const asphalt = texture(
    (c, w, h) => {
      c.fillStyle = '#4c5062'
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
  strip(-10, 10, 0, 0, new T.MeshLambertMaterial({ map: asphalt }))
  const fixed = group(scene)
  for (const s of [-1, 1]) {
    strip(9 * s, 9.27 * s, 0.018, 0.018, white)
    strip(9.36 * s, 10.5 * s, 0.02, 0.02, white)
    strip(11 * s, 11 * s, 0, 1.2, 0x1673d7)
    strip(11 * s, 11.55 * s, 1.2, 1.2, 0xffdb32)
    for (let d = 0; d < length; d += 4) {
      put(box(fixed, red, 0, 0, 0, 1.15, 0.025, 2), d, 9.93 * s, 0.034)
      if (d % 12 === 0)
        put(box(fixed, white, 0, 0, 0, 0.15, 0.018, 2.6), d, 3.5 * s, 0.016)
      if (d % 8 === 0)
        put(box(fixed, 0x39baff, 0, 0, 0, 0.12, 1.04, 3.9), d, 11 * s, 0.6)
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
  strip(18, 33, 3, 14, 0x274278)
  strip(33, 33, 14, 16, 0x163367)
  strip(33, 23, 16, 17, white)
  strip(23, 23, 16.45, 17.05, 0x1374de)
  const crowd = new T.InstancedMesh(unit, new T.MeshLambertMaterial(), 16000)
  crowd.material.onBeforeCompile = (shader) => {
    shader.uniforms.stadiumTime = crowdTime
    shader.vertexShader =
      'uniform float stadiumTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
 float wave=sin(stadiumTime*3.5+instanceMatrix[3].x*.24+instanceMatrix[3].z*.12);
 transformed.y+=.18*wave+.12*sin(stadiumTime*6.+instanceMatrix[3].y*34.);`,
      )
  }
  const dummy = new T.Object3D(),
    palette = [red, white, 0x26e3ff, gold, 0xf45fa1, 0x475dfd, 0x56e186]
  let count = 0
  for (let j = 0; j < 13; j++) {
    for (let d = 0; d < length; d += 0.76) {
      if (d % 22 < 1.8) continue
      put(
        dummy,
        d + random() * 0.24,
        18.6 + j * 1.14,
        3.7 + j * 0.836 + random() * 0.44,
      )
      dummy.scale.set(0.52, 0.65 + random() * 0.62, 0.49)
      dummy.updateMatrix()
      crowd.setMatrixAt(count, dummy.matrix)
      crowd.setColorAt(count++, new T.Color(palette[Math.floor(random() * 7)]))
    }
  }
  crowd.count = count
  scene.add(crowd)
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
    const tree = put(group(fixed), d, -17 - random() * 6)
    box(tree, 0x8d5235, 0, 2, 0, 0.8, 4, 0.8)
    for (let j = 0; j < 3; j++)
      mesh(
        tree,
        new T.IcosahedronGeometry(2.7, 0),
        [0x1f9751, 0x4cc845, 0x8bd736][j],
        0,
        4 + j * 1.5,
        j - 1,
      )
  }
  bake(fixed)
  const clouds = new T.InstancedMesh(
    new T.SphereGeometry(1, 14, 9),
    new T.MeshBasicMaterial({ color: 0xffffff, fog: false }),
    160,
  )
  for (let i = 0; i < 160; i++) {
    const a = (Math.floor(i / 8) * tau) / 20
    dummy.position.set(
      235 * cos(a) + random() * 44,
      32 + 32 * sin(a * 7) ** 2 + random() * 13,
      235 * sin(a) + random() * 34,
    )
    dummy.scale.set(22, 6 + random() * 10, 20)
    dummy.updateMatrix()
    clouds.setMatrixAt(i, dummy.matrix)
  }
  scene.add(clouds)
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
