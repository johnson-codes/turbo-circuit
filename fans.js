import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const shirts = [
  0xc3253a, 0x008e98, 0xe4ad26, 0x544a78, 0x1550b2, 0xefeeea, 0x22805b,
  0xd5552a,
]
const skin = [0xffbf91, 0x9e5434, 0xe4935f, 0xffd5b7, 0x65321f]
const hair = [0x271925, 0x703212, 0xffb831, 0x381e1a]
const dark = 0x161528,
  white = 0xfff7e5
const oval = new T.SphereGeometry(1, 8, 5),
  cube = new T.BoxGeometry(),
  cone = new T.ConeGeometry(1, 1, 7)

// Build each supporter once. A vertex attribute marks the two arms for animation.
function supporter(i) {
  const parts = []
  const kind = i % 6,
    human = kind < 3,
    rabbit = kind === 4,
    panda = kind === 5
  const shirt = shirts[(i * 5) % shirts.length],
    fur = human ? skin[i % 5] : rabbit || panda ? white : 0xff7623
  const locks = hair[(i + Math.floor(i / 6)) % 4]
  function part(c, x, y, z, w, h = w, d = w, angle = 0, arm = 0, base = oval) {
    if (human && arm === 0 && y > 1) {
      x *= 0.68
      z *= 0.69
      y = 1.16 + (y - 1.24) * 0.75
      w *= 0.64
      h *= 0.74
      d *= 0.68
    }
    const g = base.toNonIndexed()
    g.scale(w, h, d)
    g.rotateZ(angle)
    g.translate(x, y, z)
    const n = g.attributes.position.count,
      colors = new Float32Array(n * 3),
      color = new T.Color(c)
    for (let j = 0; j < n; j++) color.toArray(colors, 3 * j)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    g.setAttribute(
      'arm',
      new T.BufferAttribute(new Float32Array(n).fill(arm), 1),
    )
    parts.push(g)
  }
  part(shirt, 0, 0.48, 0, 0.38, 0.52, 0.27)
  if (human) part(fur, 0, 0.93, 0, 0.115, 0.16, 0.11)
  part(white, 0, 0.83, 0, 0.235, 0.103, 0.22)
  part(shirt, 0, 0.88, 0, 0.21, 0.078, 0.21)
  for (const s of [-1, 1]) {
    part(0x152654, 0.17 * s, 0.08, 0.14, 0.156, 0.19, 0.29)
    part(white, 0.125 * s, 0.5, 0.254, 0.06, 0.24, 0.025, -0.27 * s, 0, cube)
    part(shirt, s * 0.391, 0.755, 0, 0.152, 0.25, 0.154, -s * 0.91, s)
    part(fur, s * 0.555, 0.976, 0.035, 0.098, 0.26, 0.097, -s * 0.28, s)
    part(fur, s * 0.61, 1.19, 0.05, 0.106, 0.136, 0.095, 0, s)
    if (human) {
      part(locks, s * 0.134, 1.356, 0.318, 0.082, 0.02, 0.034, -s * 0.09)
      part(fur, s * 0.05, 1.186, 0.346, 0.047, 0.067, 0.05)
    }
    if (human) {
      part(fur, s * 0.326, 1.22, 0, 0.085, 0.105, 0.085)
      if (i % 4 === 1) part(locks, s * 0.29, 1.11, -0.09, 0.13, 0.327, 0.215)
    } else if (panda) part(dark, s * 0.297, 1.55, -0.04, 0.168, 0.164, 0.114)
    else if (rabbit) {
      part(white, s * 0.18, 1.669, 0, 0.116, 0.332, 0.113, -s * 0.23)
      part(0xff859c, s * 0.18, 1.69, 0.07, 0.068, 0.25, 0.059, -s * 0.23)
    } else {
      part(fur, s * 0.274, 1.564, 0, 0.197, 0.454, 0.175, -s * 0.27, 0, cone)
      part(
        0x732642,
        s * 0.278,
        1.567,
        0.066,
        0.103,
        0.298,
        0.117,
        -s * 0.27,
        0,
        cone,
      )
    }
  }
  part(fur, 0, 1.243, 0, human ? 0.352 : 0.421, 0.39, 0.355)
  if (human) {
    part(locks, 0, 1.449, -0.04, 0.392, 0.233, 0.397)
    part(locks, -0.14, 1.456, 0.248, 0.239, 0.098, 0.119, 0.26)
    if (i % 3 === 0) {
      part(shirt, 0, 1.523, -0.016, 0.42, 0.207, 0.402)
      part(shirt, 0, 1.498, 0.292, 0.424, 0.046, 0.306)
      part(white, 0, 1.594, 0.359, 0.061, 0.061, 0.025)
    }
    if (i % 3 === 2)
      for (let j = -2; j <= 2; j++)
        part(locks, j * 0.148, 1.6 - j * j * 0.036, 0.08, 0.148, 0.154, 0.22)
  } else {
    part(white, 0, 1.138, 0.25, 0.302, 0.184, 0.132)
    part(dark, 0, 1.169, 0.387, 0.065, 0.044, 0.029)
  }
  for (const s of [-1, 1]) {
    if (panda) part(dark, s * 0.164, 1.276, 0.29, 0.118, 0.13, 0.054, -s * 0.35)
    part(dark, s * 0.139, 1.267, 0.333, 0.043, human ? 0.036 : 0.065, 0.033)
    part(white, s * 0.139 + 0.014, 1.289, 0.364, 0.015)
    part(0xf68379, s * 0.23, 1.172, human ? 0.257 : 0.297, 0.055, 0.029, 0.033)
  }
  part(
    dark,
    0,
    1.067,
    human ? 0.31 : 0.368,
    0.092,
    human ? 0.041 : 0.071,
    0.031,
  )
  part(0xff5165, 0, 1.04, human ? 0.33 : 0.387, 0.06, 0.032, 0.021)
  if (i % 4 === 0) {
    part(white, 0.62, 1.515, 0.06, 0.035, 0.985, 0.034, 0, 1, cube)
    part(shirt, 0.858, 1.839, 0.06, 0.488, 0.315, 0.026, 0, 1, cube)
    part(white, 0.86, 1.84, 0.08, 0.125, 0.125, 0.017, 0.785, 1, cube)
  }
  return mergeGeometries(parts)
}

export function buildFans(scene, renderer, frame, length, random, clock) {
  const stage = new T.Scene(),
    ortho = new T.OrthographicCamera(-1.2, 1.2, 2.28, -0.12, 0.1, 10)
  ortho.position.z = 4
  const light = new T.DirectionalLight(0xfff4db, 2)
  light.position.set(-3, 5, 4)
  stage.add(new T.HemisphereLight(0xfffeff, 0xcad0ff, 1.65), light)
  const types = 24,
    sets = Array.from({ length: types }, () => [])
  for (let j = 0; j < 10; j++) {
    let prev
    for (let d = 0; d < length; d += 0.46) {
      if (d % 25 < 1.55) continue
      const { v, a } = frame(d, 18.62 + j * 1.46)
      if (prev && v.distanceTo(prev) < 1.24) continue
      prev = v.clone()
      v.y += 3.05 + j * 1.071
      const obj = new T.Object3D()
      obj.position.copy(v)
      obj.rotation.y = a - Math.PI / 2 + (random() - 0.5) * 0.57
      obj.scale.setScalar(0.88 + random() * 0.27)
      obj.updateMatrix()
      sets[Math.floor(random() * types)].push(obj)
    }
  }
  const lit = new T.MeshLambertMaterial({ vertexColors: true })
  const waving = lit.clone()
  function animate(material, near) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.stadiumTime = clock
      shader.vertexShader =
        'uniform float stadiumTime;\n' +
        (near ? 'attribute float arm;\n' : '') +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
 #include <begin_vertex>
 vec3 seat=instanceMatrix[3].xyz;
 float phase=stadiumTime*5.+dot(seat,vec3(2.3,5.8,3.7));
 float wave=sin(stadiumTime*3.6+seat.x*.28+seat.z*.15);
 transformed.y+=.1*wave+.13*max(0.,sin(phase));
 ${
   near
     ? `if(arm!=0.){
 vec2 pivot=vec2(.31*arm,.69);
 float a=arm*(.39*sin(phase+arm)+.16);
 transformed.xy=pivot+mat2(cos(a),sin(a),-sin(a),cos(a))*(transformed.xy-pivot);
 }`
     : ''
 }`,
        )
    }
    material.customProgramCacheKey = () => (near ? 'fansNear' : 'fansFar')
  }
  animate(waving, true)
  const plane = new T.PlaneGeometry(2.4, 2.4).translate(0, 1.08, 0)
  renderer.setClearAlpha(0)
  const batches = sets.map((seats, i) => {
    const geo = supporter(i)
    const model = new T.Mesh(geo, lit)
    stage.add(model)
    const target = new T.WebGLRenderTarget(128, 128, {
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
    })
    renderer.setRenderTarget(target)
    renderer.render(stage, ortho)
    renderer.setRenderTarget(null)
    stage.remove(model)
    const flat = new T.MeshBasicMaterial({
      map: target.texture,
      alphaTest: 0.32,
      side: T.DoubleSide,
    })
    animate(flat, false)
    const near = new T.InstancedMesh(geo, waving, seats.length)
    const far = new T.InstancedMesh(plane, flat, seats.length)
    near.frustumCulled = far.frustumCulled = false
    scene.add(near, far)
    return { near, far, seats }
  })
  renderer.setClearAlpha(1)
  const frustum = new T.Frustum(),
    proj = new T.Matrix4(),
    sphere = new T.Sphere(new T.Vector3(), 2.7)
  const facing = new T.Object3D()
  return (camera) => {
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(
      proj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    for (const { near, far, seats } of batches) {
      near.count = far.count = 0
      for (const seat of seats) {
        sphere.center.copy(seat.position)
        if (!frustum.intersectsSphere(sphere)) continue
        if (seat.position.distanceToSquared(camera.position) < 27 * 27)
          near.setMatrixAt(near.count++, seat.matrix)
        else {
          facing.position.copy(seat.position)
          facing.scale.copy(seat.scale)
          facing.rotation.y = Math.atan2(
            camera.position.x - seat.position.x,
            camera.position.z - seat.position.z,
          )
          facing.updateMatrix()
          far.setMatrixAt(far.count++, facing.matrix)
        }
      }
      near.instanceMatrix.needsUpdate = far.instanceMatrix.needsUpdate = true
    }
  }
}
