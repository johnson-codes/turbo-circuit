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
    lights = group(root),
    wheels = []
  const gt = body === 1,
    rs = body === 2
  const lacquer = new T.MeshPhysicalMaterial({
    color: paint,
    metalness: 0.55,
    roughness: 0.17,
    clearcoat: 1,
    clearcoatRoughness: 0.07,
    envMap,
    envMapIntensity: 0.8,
    side: T.DoubleSide,
  })
  // Each station specifies depth, half-width, center height and fender crown.
  const profile = [
    [-2.48, 1.01, 0.57, 0.57],
    [-2.36, 1.13, 0.65, 0.74],
    [-2.13, 1.17, 0.69, 0.88],
    [-1.57, 1.22, 0.77, 1.04],
    [-1.16, 1.19, 0.83, 1.01],
    [-0.74, 1.12, 0.89, 0.92],
    [0, 1.09, 0.85, 0.91],
    [0.69, 1.16, 0.92, 1.01],
    [1.48, 1.25, 0.99, 1.13],
    [2.02, 1.23, 0.93, 1.04],
    [2.37, 1.15, 0.95, 0.96],
  ]
  // Interpolate all four channels independently, retaining smooth highlights.
  const curves = [0, 1, 2, 3].map(
    (k) =>
      new T.CubicInterpolant(
        profile.map((p) => p[0]),
        profile.map((p) => p[k]),
        1,
      ),
  )
  const pos = [],
    idx = []

  for (let i = 0; i <= 120; i++) {
    const z = -2.48 + (4.85 * i) / 120
    const [, w, h, f] = curves.map((c) => c.evaluate(z)[0])
    const delta = Math.abs(Math.abs(z) - 1.5)
    const edge = delta < 0.5 ? 0.43 + Math.sqrt(0.25 - delta * delta) : 0.18
    const side = [
      [0, h],
      [0.42 * w, h - 0.025],
      [0.61 * w, h + 0.04],
      [0.77 * w, f - 0.018],
      [0.88 * w, f],
      [0.96 * w, f - 0.04],
      [w, Math.max(edge, f - 0.13)],
      [w - 0.025, edge],
    ]
    const row = [
      ...side
        .slice(1)
        .reverse()
        .map(([x, y]) => [-x, y]),
      ...side,
    ]
    const cols = row.length
    for (const [j, [x, y]] of row.entries()) {
      const a = pos.length / 3
      pos.push(x, y, z)
      if (i && j) idx.push(a - cols - 1, a - 1, a, a - cols - 1, a, a - cols)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  root.add(new T.Mesh(geo, lacquer))
  box(trim, carbon, 0, 0.37, 0, 1.72, 0.46, 4.75, 0.12)
  box(trim, carbon, 0, 0.345, -2.447, 1.998, 0.36, 0.09, 0.035)
  box(trim, paint, 0, 0.53, -2.47, 2.05, 0.129, 0.08, 0.03)
  box(trim, carbon, 0, 0.155, -2.32, 2.26, 0.078, 0.55, 0.033)
  box(trim, carbon, 0, 0.57, 2.32, 2.31, 0.78, 0.12, 0.054)
  box(trim, paint, 0, 0.914, 2.35, 2.29, 0.104, 0.094, 0.035)
  box(lights, 0xff1026, 0, 0.797, 2.39, 2.1, 0.027, 0.02)
  for (let j = -5; j <= 5; j++)
    box(trim, carbon, j * 0.185, 0.22, 2.22, 0.026, 0.27, 0.52).rotation.x =
      0.19
  for (let j = -6; j <= 6; j++)
    box(trim, 0x323940, j * 0.083, 0.33, -2.505, 0.014, 0.24, 0.02)
  // Cockpit, raked panoramic flyscreen and vented engine cover.
  ball(trim, carbon, 0, 0.86, 0.05, 0.77, 0.17, 0.97)
  box(trim, carbon, 0, 1.03, 0.59, 1.04, 0.55, 0.29, 0.13)
  const glass = new T.MeshPhysicalMaterial({
    color: 0x48748c,
    transparent: true,
    opacity: 0.47,
    envMap,
    roughness: 0.07,
    metalness: 0.42,
    side: T.DoubleSide,
  })
  const screen = new T.Mesh(
    new T.SphereGeometry(1, 40, 14, 0, Math.PI, 0, Math.PI / 2),
    glass,
  )
  screen.scale.set(0.83, gt ? 0.59 : 0.43, 0.85)
  screen.position.set(0, 0.887, -0.13)
  screen.rotation.y = Math.PI
  root.add(screen)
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
    part(paint, 0.623, 0.332, -2.49, 0.086, 0.33, 0.09, 0.014).rotation.z =
      s * 0.38
    part(paint, 1.012, 0.346, -2.445, 0.078, 0.365, 0.14, 0.02)
    for (let j = 0; j < 3; j++)
      part(0x343d46, 0.83, 0.257 + 0.071 * j, -2.505, 0.29, 0.018, 0.04)
    // Swept lamps and staggered daytime running lights.
    part(carbon, 0.865, 0.722, -2.3, 0.372, 0.121, 0.395, 0.024).rotation.set(
      -0.52,
      s * 0.1,
      0,
    )
    for (let j = 0; j < (gt ? 3 : 2); j++) {
      const strip = box(
        lights,
        0xc7f6ff,
        s * (0.86 + 0.017 * j),
        0.728 + j * 0.052,
        -2.425 + j * 0.087,
        0.317 - j * 0.045,
        0.028,
        0.042,
        0.012,
      )
      strip.rotation.set(-0.48, s * 0.1, 0)
    }
    part(carbon, 0.46, 0.789, -1.46, 0.18, 0.047, 0.47, 0.01).rotation.set(
      -0.147,
      -s * 0.18,
      0,
    )
    part(carbon, 1.096, 0.19, 0, 0.19, 0.124, 2.03, 0.028)
    part(carbon, 1.126, 0.54, 0.64, 0.078, 0.54, 0.53, 0.03).rotation.set(
      0.47,
      -s * 0.12,
      0,
    )
    part(paint, 1.112, 0.389, 0.31, 0.146, 0.083, 1.05, 0.03).rotation.x = -0.38
    part(carbon, 1.06, 1.01, -0.56, 0.32, 0.049, 0.066).rotation.z = s * 0.51
    part(paint, 1.224, 1.1, -0.55, 0.274, 0.113, 0.184, 0.054)
    part(0x728393, 1.224, 1.1, -0.452, 0.22, 0.075, 0.014, 0.006)
    part(paint, 0.88, 0.57, 2.353, 0.58, 0.119, 0.076, 0.023)
    for (let j = 0; j < 2; j++)
      box(
        lights,
        0xff101b,
        s * 0.793,
        0.754 - j * 0.052,
        2.397,
        0.544,
        0.027,
        0.026,
        0.011,
      ).rotation.z = s * 0.11
    for (const [rad, z, col] of [
      [0.178, 2.395, steel],
      [0.15, 2.425, carbon],
      [0.127, 2.433, 0x030407],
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
      const wheel = group(root, s * 1.043, 0.43, z)
      wheels.push(wheel)
      const disc = (r, x, width, color) =>
        (tube(wheel, color, s * x, 0, 0, r, width).rotation.z = Math.PI / 2)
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
      disc(0.261, 0.192, 0.013, 0x64666c)
      disc(0.202, 0.199, 0.01, 0x24272b)
      for (let j = 0; j < (tires === 1 ? 6 : 10); j++) {
        const a = (j * 2 * Math.PI) / (tires === 1 ? 6 : 10)
        box(
          wheel,
          [steel, 0xc09056, 0x272a31][tires],
          s * 0.215,
          0.186 * Math.cos(a),
          0.186 * Math.sin(a),
          0.035,
          0.293,
          tires === 1 ? 0.066 : 0.032,
        ).rotation.x = a + 0.13
      }
      disc(0.075, 0.229, 0.031, carbon)
      disc(0.038, 0.25, 0.018, steel)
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
  const lamps = bake(lights)
  lamps.material = new T.MeshBasicMaterial({ vertexColors: true })
  return wheels
}
