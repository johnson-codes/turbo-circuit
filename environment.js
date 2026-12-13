import * as T from 'three'
const breeze = { value: 0 },
  cloudShade = { value: 1 }

// Generate tileable noise once, then sample it at several scales for moving clouds.
export function atmosphere(scene, sun, road, random) {
  const bytes = new Uint8Array(256 * 256)
  for (let i = 0; i < bytes.length; i++) bytes[i] = random() * 256
  const noise = new T.DataTexture(bytes, 256, 256, T.RedFormat)
  noise.wrapT = noise.wrapS = T.RepeatWrapping
  noise.magFilter = noise.minFilter = T.LinearFilter
  noise.needsUpdate = true
  const wind = { value: 0 },
    storm = { value: 0 }
  const sky = new T.Mesh(
    new T.SphereGeometry(465, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { noiseMap: { value: noise }, wind, storm },
      vertexShader:
        'varying vec3 direction; void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `
 uniform sampler2D noiseMap;
 uniform float wind,storm;
 varying vec3 direction;
 float n(vec2 p){return texture2D(noiseMap,p/256.).r;}
 void main(){
 vec3 d=normalize(direction);
 float y=max(d.y,0.);
 float light=max(dot(d,normalize(vec3(.68,.56,-.56))),0.);
 vec2 p=d.xz*3.2/(y+.06)+vec2(wind,0.);
 float field=.49*n(p)+.26*n(p*2.1)+.14*n(p*4.5)+.07*n(p*9.)+.04*n(p*19.);
 float cover=smoothstep(.49-.22*storm,.63,field)*smoothstep(0.,.13,y);
 vec3 sky=mix(vec3(.85,.89,.91),vec3(.15,.42,.72),pow(y,.57));
 sky+=vec3(1.,.88,.64)*(.38*pow(light,12.)+1.5*pow(light,1000.));
 vec3 cloud=mix(vec3(.72,.78,.84),vec3(1.,.987,.95),smoothstep(.43,.75,field+.11*light));
 vec3 col=mix(sky,cloud,cover);
 gl_FragColor=vec4(mix(col,vec3(.41,.49,.56)*(.72+.6*field),storm*.82),1.);
 }`,
    }),
  )
  scene.add(sky)
  const drops = []
  for (let i = 0; i < 1600; i++) {
    const x = (random() - 0.5) * 48,
      y = random() * 24,
      z = (random() - 0.5) * 48
    drops.push(x, y, z, x - 0.065, y + 0.62, z + 0.07)
  }
  const rain = new T.LineSegments(
    new T.BufferGeometry().setAttribute(
      'position',
      new T.Float32BufferAttribute(drops, 3),
    ),
    new T.LineBasicMaterial({
      transparent: true,
      color: 0xd3edff,
      opacity: 0.26,
      depthWrite: false,
    }),
  )
  rain.material.onBeforeCompile = (shader) => {
    shader.uniforms.wind = wind
    shader.vertexShader =
      'uniform float wind;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n transformed.y=mod(position.y-wind*177.,24.)-12.;',
      )
  }
  scene.add(rain)
  const weather = document.querySelector('#weather')
  const modes = ['Afternoon', 'Overcast', 'Rain']
  let mode = 0
  weather.onclick = () => {
    mode = (mode + 1) % 3
    weather.textContent = modes[mode]
  }
  const hemi = scene.children.find((o) => o.isHemisphereLight)
  return (camera, t) => {
    wind.value = t * 0.11
    storm.value = [0, 0.58, 1][mode]
    breeze.value = t
    cloudShade.value = 1 - storm.value * 0.36
    rain.visible = mode === 2
    rain.position.copy(camera.position)
    sky.position.copy(camera.position)
    sun.intensity = 2.05 - 1.58 * storm.value
    hemi.intensity = 1.56 + 0.18 * storm.value
    scene.fog.density = 0.005 + 0.0055 * storm.value
    scene.fog.color.set(mode === 2 ? 0x8195a7 : 0xc0d2e2)
    road.color.set(mode === 2 ? 0xa5b5ce : 0xffffff)
    road.roughness = mode === 2 ? 0.27 : 0.93
  }
}

// Individual sprays of leaves, with transparent space between outer twigs.
function spray(random) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 384
  const ctx = canvas.getContext('2d')
  const tau = 2 * Math.PI
  for (let i = 0; i < 90; i++) {
    const theta = random() * tau,
      radius = Math.sqrt(random()) * 135
    const x = 192 + radius * Math.cos(theta),
      y = 192 + radius * Math.sin(theta)
    const sun = 0.22 * random() + (290 - y - 0.31 * x) / 430
    ctx.strokeStyle = '#433f2a'
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.moveTo(192, 218)
    ctx.quadraticCurveTo(x, 235, x, y)
    ctx.stroke()
    for (let j = 0; j < 125; j++) {
      const a = random() * tau,
        r = Math.sqrt(random()) * (22 + random() * 24)
      const dx = Math.cos(a) * r,
        dy = Math.sin(a) * r
      const light = Math.max(10, 13 + sun * 42 + random() * 16 - dy * 0.29)
      ctx.fillStyle =
        'hsl(' +
        (109 - light * 0.53 + random() * 9) +
        ', ' +
        (28 + random() * 25) +
        '%, ' +
        light +
        '%)'
      ctx.beginPath()
      ctx.ellipse(
        x + dx,
        y + dy,
        2 + random() * 3.5,
        1.2 + random() * 1.8,
        a + 0.4,
        0,
        tau,
      )
      ctx.fill()
    }
  }
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

export function grove(scene, frame, length, random) {
  const bark = document.createElement('canvas')
  bark.width = 128
  bark.height = 256
  const c = bark.getContext('2d')
  c.fillStyle = '#695849'
  c.fillRect(0, 0, 128, 256)
  for (let i = 0; i < 2900; i++) {
    const x = random() * 128,
      y = random() * 256
    c.fillStyle = random() < 0.5 ? '#251b148f' : '#cab69941'
    c.fillRect(x, y, random() * 2, random() * 29 + 1)
  }
  const map = new T.CanvasTexture(bark)
  map.colorSpace = T.SRGBColorSpace
  const count = 114,
    limbs = 10
  const wood = new T.InstancedMesh(
    new T.CylinderGeometry(0.52, 1, 1, 8),
    new T.MeshLambertMaterial({ map }),
    count * (3 + limbs * 3),
  )
  const up = new T.Vector3(0, 1, 0),
    obj = new T.Object3D()
  let next = 0
  function limb(a, b, r) {
    const axis = b.clone().sub(a)
    obj.position.lerpVectors(a, b, 0.5)
    obj.scale.set(r, axis.length() + r * 0.52, r)
    obj.quaternion.setFromUnitVectors(up, axis.normalize())
    obj.updateMatrix()
    wood.setMatrixAt(next++, obj.matrix)
  }
  const crowns = Array.from({ length: 3 }, () => {
    const mat = new T.MeshBasicMaterial({ map: spray(random), alphaTest: 0.39 })
    // Only the small leaf sprays face the viewer. The limbs and spray
    // centers remain in world space, so the canopy has depth in motion.
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.breeze = breeze
      shader.uniforms.cloudShade = cloudShade
      shader.vertexShader =
        'uniform float breeze;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
       vec4 center=instanceMatrix[3];
       vec4 mvPosition=modelViewMatrix*center;
       float phase=center.x*.54+center.z*.33;
       mvPosition.xy+=transformed.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
       mvPosition.x+=.062*sin(phase+breeze*1.64)*(uv.y+.12);
       gl_Position=projectionMatrix*mvPosition;
     `,
        )
      shader.fragmentShader =
        'uniform float cloudShade;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          '#include <color_fragment>\n diffuseColor.rgb*=cloudShade;',
        )
    }
    return new T.InstancedMesh(new T.PlaneGeometry(), mat, count * 7)
  })
  const shade = document.createElement('canvas')
  shade.width = shade.height = 128
  const pen = shade.getContext('2d'),
    falloff = pen.createRadialGradient(64, 64, 0, 64, 64, 64)
  falloff.addColorStop(0, '#081406de')
  falloff.addColorStop(0.53, '#0a140976')
  falloff.addColorStop(1, '#0b140800')
  pen.fillStyle = falloff
  pen.fillRect(0, 0, 128, 128)
  const shadows = new T.InstancedMesh(
    new T.PlaneGeometry().rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(shade),
      transparent: true,
      depthWrite: false,
    }),
    count,
  )
  let leaf = 0
  for (let i = 0; i < count; i++) {
    const d = ((i + random() * 0.58) * length) / count,
      offset = -13.9 - random() * 1.7
    const { v: base, a } = frame(d, offset)
    obj.position.copy(base)
    obj.position.y -= 0.014
    obj.rotation.set(
      Math.atan((frame(d + 1, offset).v.y - frame(d - 1, offset).v.y) / 2),
      a,
      0,
      'YXZ',
    )
    obj.scale.set(4.7, 1, 7.1)
    obj.updateMatrix()
    shadows.setMatrixAt(i, obj.matrix)
    const h = 6.4 + random() * 4.7,
      spread = h * (0.23 + random() * 0.14)
    const tint = new T.Color().setHSL(
      0.216 + random() * 0.115,
      0.23 + random() * 0.25,
      0.64 + random() * 0.21,
    )
    const at = (x, y, z) => new T.Vector3(x, y * h, z).add(base)
    const fork = at(
      random() * 0.44 - 0.22,
      0.25 + random() * 0.096,
      random() * 0.34 - 0.17,
    )
    const middle = at(random() * 0.86 - 0.43, 0.54, random() * 0.69 - 0.345)
    const top = at(random() - 0.5, 0.849, random() - 0.5)
    limb(at(0, -0.035, 0), fork, h * 0.036)
    limb(fork, middle, h * 0.021)
    limb(middle, top, h * 0.012)
    function foliage(point, size) {
      const batch = crowns[leaf % 3],
        index = Math.floor(leaf++ / 3)
      obj.position.copy(point)
      obj.rotation.set(0, 0, 0)
      obj.scale.set(
        size * (1 + random() * 0.24),
        size * (0.74 + random() * 0.41),
        1,
      )
      obj.updateMatrix()
      batch.setMatrixAt(index, obj.matrix)
      batch.setColorAt(
        index,
        tint.clone().multiplyScalar(0.35 + ((point.y - base.y) / h) ** 2 * 1.3),
      )
    }
    foliage(top, h * 0.44)
    const twist = random() * 6.28
    for (let k = 0; k < limbs; k++) {
      const t = k / limbs,
        angle = twist + k * 2.4,
        r = spread * (1 - 0.47 * t) * (0.72 + random() * 0.37)
      const origin = fork.clone().lerp(middle, t)
      const tip = (rot, len, height) =>
        at(
          Math.sin(angle + rot) * r * len,
          height,
          Math.cos(angle + rot) * r * len,
        )
      const y = 0.427 + t * 0.399 + random() * 0.104
      const joint = tip(0, 0.58, y - 0.126),
        end = tip(0.17, 1, y),
        twig = tip(-0.34, 0.86, y + 0.068)
      limb(origin, joint, h * 0.013 * (1 - 0.46 * t))
      limb(joint, end, h * 0.0067)
      limb(joint, twig, h * 0.005)
      foliage(end, h * (0.255 + random() * 0.153))
      foliage(twig, h * (0.235 + random() * 0.104))
    }
  }
  scene.add(wood, shadows, ...crowns)
}
