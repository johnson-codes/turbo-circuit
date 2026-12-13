import * as T from 'three'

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

// Each tree is built from crossed layers of branches and leaf clusters.
export function grove(scene, frame, length, random) {
  for (let type = 0; type < 4; type++) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 512
    const c = canvas.getContext('2d')
    function branch(x, y, angle, len, depth) {
      const u = x + Math.sin(angle) * len,
        v = y - Math.cos(angle) * len
      c.strokeStyle = depth > 3 ? '#483729' : '#43392d'
      c.lineWidth = 1.62 ** depth
      c.lineCap = 'round'
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(u, v)
      c.stroke()
      if (depth) {
        for (const sign of [-1, 1])
          branch(
            u,
            v,
            angle * 0.74 + sign * (0.22 + random() * 0.54),
            len * (0.69 + random() * 0.17),
            depth - 1,
          )
      } else {
        for (let j = 0; j < 130; j++) {
          const a = random() * Math.PI * 2,
            r = Math.sqrt(random()) * 34
          const h = v + Math.sin(a) * r
          c.fillStyle =
            'hsl(' +
            (81 + type * 10 + random() * 10) +
            ', ' +
            (31 + random() * 23) +
            '%, ' +
            (18 + (370 - h) * 0.065 + random() * 16) +
            '%)'
          c.beginPath()
          c.ellipse(
            u + Math.cos(a) * r,
            h,
            2 + random() * 5,
            1.8 + random() * 2,
            a,
            0,
            Math.PI * 2,
          )
          c.fill()
        }
      }
    }
    for (let j = 0; j < 3; j++)
      branch(256, 512, (j - 1) * 0.047, 113 + j * 4, 7)
    const tex = new T.CanvasTexture(canvas)
    tex.colorSpace = T.SRGBColorSpace
    const trees = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1).translate(0, 0.5, 0),
      new T.MeshBasicMaterial({
        map: tex,
        alphaTest: 0.42,
        side: T.DoubleSide,
      }),
      64,
    )
    const obj = new T.Object3D()
    for (let j = 0; j < 32; j++) {
      const d = ((j * 4 + type) * length) / 128,
        x = -14.4 - random() * 3.2
      obj.position.copy(frame(d, x).v)
      obj.position.y -= 0.24
      const height = 6 + random() * 6
      obj.scale.set(height * (0.65 + random() * 0.3), height, 1)
      for (let k = 0; k < 2; k++) {
        obj.rotation.y = (k * Math.PI) / 2 + j
        obj.updateMatrix()
        trees.setMatrixAt(j * 2 + k, obj.matrix)
      }
    }
    scene.add(trees)
  }
}
