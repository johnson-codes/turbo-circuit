import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import * as T from 'three'

// A panoramic reflection of grandstand roofs and floodlights in the clear coat.
function reflections() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d'),
    sky = ctx.createLinearGradient(0, 0, 0, 512)
  for (const [stop, color] of [
    [0, '#739ac9'],
    [0.42, '#e8f6ff'],
    [0.46, '#283748'],
    [0.49, '#8399ab'],
    [0.5, '#222430'],
    [0.54, '#696971'],
    [1, '#161922'],
  ])
    sky.addColorStop(stop, color)
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 1024, 512)
  ctx.fillStyle = '#fff'
  for (let i = 0; i < 16; i++) {
    ctx.fillRect(i * 64, 213, 60, 7)
    ctx.fillRect(i * 64, 238, 40, 4)
  }
  const tex = new T.CanvasTexture(canvas)
  tex.mapping = T.EquirectangularReflectionMapping
  tex.colorSpace = T.SRGBColorSpace
  return tex
}
const envMap = reflections()
export function sportsCar(
  root,
  paint,
  body,
  tires,
  { group, box, tube, ball, bake },
) {
  const carbon = 0x10141b,
    steel = 0x858e99,
    trim = group(root),
    panels = new Map(),
    wheels = []
  const gt = body === 1,
    rs = body === 2
  const lacquer = new T.MeshPhysicalMaterial({
    color: paint,
    metalness: 0.46,
    roughness: 0.14,
    clearcoat: 1,
    clearcoatRoughness: 0.07,
    envMap,
    envMapIntensity: 0.8,
    side: T.DoubleSide,
  })
  const { sin, cos, PI, abs, sqrt, max, exp } = Math
  // A common surface parameterization lets the lenses, vents and seams
  // follow the curvature of the car down to the splitter.
  function patch(mat, nx, ny, sample) {
    const coords = [],
      indices = []
    for (let i = 0; i <= ny; i++)
      for (let j = 0; j <= nx; j++) {
        const n = coords.length / 3
        coords.push(...sample(j / nx, i / ny))
        if (i && j)
          indices.push(n - nx - 2, n - 1, n, n - nx - 2, n, n - nx - 1)
      }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    if (!panels.has(mat)) panels.set(mat, [])
    panels.get(mat).push(geo)
  }
  const dark = new T.MeshStandardMaterial({
    color: 0x090f17,
    roughness: 0.28,
    metalness: 0.4,
    envMap,
    side: T.DoubleSide,
  })
  const led = new T.MeshBasicMaterial({ color: 0xcafaff, side: T.DoubleSide })
  const profile = [
    [-2.64, 0.995, 0.395, 0.465],
    [-2.55, 1.075, 0.49, 0.58],
    [-2.32, 1.164, 0.575, 0.743],
    [-2.05, 1.222, 0.625, 0.894],
    [-1.53, 1.253, 0.718, 1.033],
    [-1.15, 1.212, 0.796, 0.978],
    [-0.76, 1.136, 0.861, 0.923],
    [-0.18, 1.095, 0.853, 0.88],
    [0.36, 1.135, 0.87, 0.94],
    [1.03, 1.243, 0.942, 1.094],
    [1.53, 1.284, 0.976, 1.139],
    [2.05, 1.224, 0.942, 1.066],
    [2.37, 1.153, 0.963, 0.976],
  ]
  const spline = new T.CubicInterpolant(
    profile.map((p) => p[0]),
    profile.flatMap((p) => p.slice(1)),
    3,
  )
  const bell = (x) => exp(-x * x)
  function skin(u, z, lift = 0) {
    const [w, h, f] = spline.evaluate(z),
      a = abs(u)
    const sweep = max(0, (-z - 1.72) / 0.92) ** 2
    const crown = bell((a - 0.84) / 0.312)
    const valley = 0.046 * bell((a - 0.44) / 0.135) * bell((z + 1.65) / 0.78)
    const y =
      h +
      (f - h) * crown -
      valley -
      (0.082 - 0.041 * bell((abs(z) - 1.5) / 0.56)) * a ** 16
    return [u * w, y + lift, z + sweep * (0.205 * a * a + 0.095 * a ** 8)]
  }
  patch(lacquer, 48, 144, (u, t) => skin(2 * u - 1, -2.64 + t * 5.01))
  function flank(s, z, v, lift = 0) {
    const [w, y, d] = skin(1, z)
    const dx = abs(abs(z) - 1.5)
    const edge = dx < 0.473 ? 0.43 + sqrt(0.473 ** 2 - dx ** 2) : 0.18
    const cut = bell((z - 0.36) / 0.608) * sin(PI * v)
    const x =
      w +
      0.017 * sin(PI * v) -
      (0.084 - 0.081 * bell(dx / 0.546)) * v ** 3 -
      0.122 * cut
    return [s * (x + lift), y + (edge - y) * v, d]
  }
  // Wrap the nose around the corners and tuck the lower lip underneath.
  function bumper(u, t, lift = 0) {
    const [x, y, z] = skin(u, -2.64)
    const arc = sin(PI * t)
    return [
      x + u * (0.018 * arc - 0.084 * t ** 3),
      y + (0.18 - y) * t,
      z - (1 - u * u) * (0.032 * arc - 0.036 * t) - lift,
    ]
  }
  patch(lacquer, 64, 12, (u, t) => bumper(2 * u - 1, t))
  patch(dark, 60, 6, (u, t) => {
    const a = 2 * u - 1,
      [x, y, z] = bumper(a, 1)
    return [x * 1.046, 0.134 + 0.051 * t, z - 0.055 + 0.154 * t]
  })
  patch(dark, 40, 8, (u, v) => {
    const a = 2 * u - 1
    return bumper(a * (0.38 + 0.185 * v), 0.24 + 0.61 * v + 0.09 * a * a, 0.008)
  })
  box(trim, carbon, 0, 0.3, 0, 1.664, 0.295, 4.51, 0.12)
  for (const s of [-1, 1]) {
    patch(lacquer, 200, 12, (u, v) => flank(s, -2.64 + 5.01 * u, v))
    patch(dark, 30, 6, (u, v) =>
      bumper(
        s * (0.504 + 0.383 * u + 0.105 * v * (1 - u)),
        0.125 + 0.73 * v + 0.112 * u * u,
        0.011,
      ),
    )
    // Long tapered lamp pockets and two recessed light blades.
    function lens(u, v, offset) {
      const a = 0.535 + 0.397 * u + 0.052 * v * (1 - u)
      const z =
        -2.505 +
        0.197 * u +
        0.142 * u ** 4 +
        (0.134 + 0.085 * u) * v * sin(PI * u) ** 0.47
      return skin(s * a, z, offset)
    }
    patch(dark, 32, 6, (u, v) => lens(u, v, 0.008))
    patch(led, 30, 2, (u, v) => lens(0.042 + 0.91 * u, 0.14 + 0.158 * v, 0.014))
    patch(led, 20, 2, (u, v) => lens(0.31 + 0.6 * u, 0.55 + 0.087 * v, 0.014))
    patch(dark, 28, 3, (u, v) =>
      skin(s * (0.332 + 0.247 * u + 0.008 * v), -2.392 + 1.28 * u, 0.005),
    )
    patch(dark, 28, 10, (u, v) => {
      const z = 0.067 + 0.823 * u - 0.132 * v * u
      return flank(
        s,
        z,
        0.18 + 0.49 * (1 - u) ** 2 + 0.605 * v * sin(PI * 0.65 * u) ** 0.85,
        0.009,
      )
    })
    patch(dark, 30, 5, (u, v) => [
      s * (1.066 + 0.076 * cos(2 * PI * u) + 0.046 * v),
      0.134 + 0.062 * v + 0.053 * u ** 3,
      2.06 * u - 1.03,
    ])
    // Tapered nacelles behind the cockpit.
    patch(lacquer, 20, 30, (u, v) => {
      const a = 2 * u - 1
      return [
        s * (0.513 + 0.293 * a * (1 - 0.52 * v)),
        0.828 + 0.39 * sqrt(max(0, 1 - a * a)) * (1 - v ** 1.4),
        0.42 + 1.48 * v + 0.121 * a * a,
      ]
    })
  }
  // A ducktail lip flows into the rear haunches. All trim follows the
  // same surface so the light filaments remain flush when viewed side-on.
  function tail(u, v, lift = 0) {
    const [x, y, z] = skin(u, 2.37)
    return [
      x + u * (0.017 * sin(PI * v) - 0.078 * v ** 3),
      y + (0.18 - y) * v,
      z +
        (1 - u * u) *
          (0.128 * (1 - v) ** 4 + 0.052 * sin(PI * v) - 0.094 * v ** 3) +
        lift,
    ]
  }
  const red = new T.MeshBasicMaterial({ color: 0xff1725, side: T.DoubleSide })
  patch(lacquer, 48, 12, (u, v) => tail(u * 2 - 1, v))
  patch(lacquer, 48, 5, (u, v) => {
    const [x, y, z] = tail(2 * u - 1, 0)
    return [x, y, z - 0.128 * (1 - (2 * u - 1) ** 2) * v]
  })
  patch(dark, 48, 7, (u, v) =>
    tail(1.94 * u - 0.97, 0.142 + 0.25 * v + 0.057 * sin(PI * u) ** 4, 0.009),
  )
  patch(dark, 48, 9, (u, v) =>
    tail(
      1.946 * u - 0.973,
      0.797 + 0.203 * v - 0.32 * sin(PI * u) ** 0.675 * (1 - v),
      0.011,
    ),
  )
  for (const s of [-1, 1]) {
    for (const j of [0, 1])
      patch(red, 30, 3, (u, v) =>
        tail(
          s * (0.907 - u * (j ? 0.355 : 0.774)),
          0.194 + 0.085 * j + 0.103 * u + 0.04 * v * (1 - 0.67 * u),
          0.017,
        ),
      )
  }
  for (let j = -4; j <= 4; j++)
    box(trim, carbon, j * 0.201, 0.214, 2.203, 0.026, 0.199, 0.48).rotation.x =
      0.24
  // Cockpit, raked panoramic flyscreen and vented engine cover.
  ball(trim, carbon, 0, 0.832, 0.05, 0.77, 0.126, 0.97)
  box(trim, carbon, 0, 1.03, 0.59, 0.73, 0.51, 0.29, 0.13)
  const glass = new T.MeshPhysicalMaterial({
    color: 0x48748c,
    transparent: true,
    opacity: 0.32,
    envMap,
    roughness: 0.07,
    metalness: 0.42,
    side: T.DoubleSide,
  })
  function windshield(u, t) {
    const a = u * 2 - 1
    return [
      a * (0.848 - 0.12 * t),
      0.832 + (0.468 - 0.186 * a * a + (gt ? 0.085 : 0)) * t,
      -1.11 + 0.617 * t + (0.794 - 0.22 * t) * a * a,
    ]
  }
  patch(glass, 40, 9, windshield)
  patch(dark, 40, 2, (u, v) => windshield(u, 0.964 + 0.036 * v))
  for (const x of [0, 0.978])
    patch(dark, 3, 12, (u, v) => windshield(x + 0.022 * u, v))
  for (let j = 0; j < 7; j++)
    box(
      trim,
      carbon,
      0,
      1.015 - j * 0.009,
      1.13 + j * 0.15,
      1.02,
      0.044,
      0.103,
      0.012,
    ).rotation.x = 0.17
  for (const s of [-1, 1]) {
    const part = (color, x, y, z, w, h, d, r) =>
      box(trim, color, s * x, y, z, w, h, d, r)
    part(carbon, 1.014, 0.945, -0.482, 0.382, 0.037, 0.052).rotation.z =
      s * 0.55
    ball(trim, paint, s * 1.214, 1.052, -0.49, 0.161, 0.062, 0.123)
    ball(trim, 0x728393, s * 1.214, 1.052, -0.413, 0.13, 0.045, 0.026)
    for (const [rad, z, col] of [
      [0.161, 2.395, steel],
      [0.139, 2.425, carbon],
      [0.115, 2.433, 0x030407],
    ])
      tube(trim, col, s * 0.55, 0.46, z, rad, 0.14).rotation.x = Math.PI / 2
    if (rs || gt)
      part(
        carbon,
        0.665,
        rs ? 1.18 : 1.035,
        2.06,
        0.057,
        rs ? 0.49 : 0.21,
        0.147,
      ).rotation.x = 0.32
    if (rs) part(carbon, 1.113, 1.397, 2.14, 0.041, 0.23, 0.43, 0.019)
    for (const z of [-1.5, 1.5]) {
      const wheel = group(root, s * 0.998, 0.43, z)
      wheels.push(wheel)
      function disc(r, x, width, color, y = 0, z = 0) {
        tube(wheel, color, s * x, y, z, r, width).rotation.z = PI / 2
      }
      disc(0.43, 0, 0.338, 0x101115)
      if (tires === 1)
        for (let j = 0; j < 3; j++)
          disc(0.432, (j - 1) * 0.084, 0.018, 0x040507)
      disc(
        tires === 2 ? 0.387 : 0.365,
        0.166,
        0.019,
        tires === 2 ? 0xe1e1de : 0x34373c,
      )
      disc(0.342, 0.179, 0.018, carbon)
      const alloy = [0xa1a8b3, 0xc69760, 0x424754][tires]
      const ring = new T.Mesh(
        new T.TorusGeometry(0.34, 0.013, 6, 42),
        new T.MeshStandardMaterial({ color: alloy }),
      )
      ring.rotation.y = PI / 2
      ring.position.x = s * 0.204
      wheel.add(ring)
      disc(0.269, 0.192, 0.013, 0x75787b)
      disc(0.145, 0.199, 0.01, 0x24272b)
      box(
        trim,
        tires === 1 ? 0xc61c15 : 0xffb308,
        s * 1.202,
        0.43,
        z + 0.215,
        0.014,
        0.195,
        0.073,
        0.007,
      )
      const count = tires === 1 ? 5 : tires === 2 ? 8 : 6
      for (let j = 0; j < count; j++) {
        const a = (j * 2 * PI) / count
        for (const branch of [-1, 1]) {
          const b = a + branch * 0.126
          box(
            wheel,
            alloy,
            s * 0.224,
            0.196 * cos(b),
            0.196 * sin(b),
            0.026,
            0.303,
            0.026,
          ).rotation.x = a + branch * 0.186
        }
        disc(0.009, 0.239, 0.013, steel, 0.059 * cos(a), 0.059 * sin(a))
        for (const angle of [a + 0.245, a + 0.49])
          disc(
            0.011,
            0.197,
            0.013,
            carbon,
            0.232 * cos(angle),
            0.232 * sin(angle),
          )
      }
      disc(0.081, 0.228, 0.022, carbon)
      disc(0.037, 0.242, 0.018, alloy)
      disc(0.026, 0.254, 0.01, carbon)
      bake(wheel)
    }
  }
  if (rs || gt)
    box(
      trim,
      carbon,
      0,
      rs ? 1.4 : 1.13,
      2.14,
      2.25,
      0.055,
      0.31,
      0.023,
    ).rotation.x = -0.1
  bake(trim)
  // Batch matching panels once per car to limit draw calls in the pack.
  for (const [material, parts] of panels)
    root.add(new T.Mesh(mergeGeometries(parts), material))
  return wheels
}
