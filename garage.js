import { reaction } from './expression.js'
import * as T from 'three'
import { frame, scene, renderer, names, paints, kart } from './world.js'
import * as audio from './audio.js'

const colors = [
  'Cherry',
  'Grape',
  'Lagoon',
  'Orange',
  'Bubblegum',
  'Blue',
  'Lime',
  'Sunshine',
]
const options = {
  style: ['Goggles', 'Team cap', 'Headphones'],
  body: ['Spyder', 'GT Sport', 'Apex RS'],
  tires: ['Alloy slicks', 'Bronze rain', 'Carbon low profile'],
}
const settings = { driver: 0, style: 0, body: 0, tires: 0, paint: 0 }
const $ = (s) => document.querySelector(s)
const panel = $('#garage')
let dragging = false,
  lastX = 0,
  rotation = 0

// Generate driver portraits from the same models used on track.
function portraits(models) {
  const stage = new T.Scene(),
    cam = new T.OrthographicCamera(-1.12, 1.12, 1.26, -0.98, 0.1, 15)
  cam.position.z = -4
  cam.lookAt(0, 0, 0)
  const light = new T.DirectionalLight(0xfff3d9, 2.1)
  light.position.set(-2, 4, -4)
  stage.add(new T.HemisphereLight(0xfffaff, 0xc4ccff, 1.8), light)
  const target = new T.WebGLRenderTarget(112, 112),
    pixels = new Uint8Array(112 * 112 * 4)
  target.texture.colorSpace = T.SRGBColorSpace
  renderer.setClearAlpha(0)
  renderer.setRenderTarget(target)
  for (const { head, name, i } of models) {
    const model = head.clone()
    model.scale.setScalar(1)
    model.position.set(0, 0, 0)
    model.rotation.set(0, 0.14, 0)
    stage.add(model)
    renderer.render(stage, cam)
    renderer.readRenderTargetPixels(target, 0, 0, 112, 112, pixels)
    const portrait = document.createElement('canvas')
    portrait.width = portrait.height = 112
    portrait
      .getContext('2d')
      .putImageData(
        new ImageData(new Uint8ClampedArray(pixels.buffer), 112, 112),
        0,
        0,
      )
    const b = document.createElement('button')
    b.dataset.driver = i
    b.append(portrait, name)
    $('#drivers').append(b)
    stage.remove(model)
  }
  renderer.setRenderTarget(null)
  renderer.setClearAlpha(1)
  target.dispose()
}

export function garage(racers, bubble, title, home, start, now) {
  const originals = racers.map(({ root, head, shade, name, wheels }) => ({
    root,
    head,
    shade,
    name,
    wheels,
  }))
  const field = $('#playerName')
  function namePlayer() {
    field.placeholder = names[settings.driver]
    racers[0].alias = field.value.trim().replace(/\s+/g, ' ')
  }
  try {
    field.value = (localStorage.getItem('turbo-name') || '').slice(
      0,
      field.maxLength,
    )
  } catch {}
  namePlayer()
  field.addEventListener('input', () => {
    namePlayer()
    try {
      if (racers[0].alias) localStorage.setItem('turbo-name', racers[0].alias)
      else localStorage.removeItem('turbo-name')
    } catch {}
  })
  field.addEventListener('blur', () => {
    field.value = racers[0].alias
  })
  let custom
  function preview() {
    const { driver, paint } = settings
    if (custom) {
      custom.root.remove(bubble)
      scene.remove(custom.root, custom.shade)
      custom.root.traverse((m) => {
        if (!m.isMesh) return
        m.geometry.dispose()
        m.material.map?.dispose()
        m.material.dispose()
      })
      custom.shade.geometry.dispose()
    }
    for (const base of originals) {
      base.root.visible = base.shade.visible = false
    }
    namePlayer()
    custom = kart(driver, settings)
    custom.root.add(bubble)
    Object.assign(racers[0], custom, { name: names[driver] })
    for (let i = 1; i < racers.length; i++)
      Object.assign(racers[i], originals[i === driver ? 0 : i])
    title()
    racers[1].root.visible = racers[1].shade.visible = false
    for (const key of ['driver', 'paint']) {
      panel
        .querySelectorAll('[data-' + key + ']')
        .forEach((el) =>
          el.setAttribute('aria-pressed', +el.dataset[key] === settings[key]),
        )
    }
    for (const key in options)
      $('#' + key).textContent = options[key][settings[key]]
    $('#paintName').textContent = colors[paint]
  }
  function persist() {
    try {
      localStorage.setItem('turbo-garage', JSON.stringify(settings))
    } catch {}
  }
  try {
    const saved = JSON.parse(localStorage.getItem('turbo-garage'))
    if (saved) {
      for (const key in settings)
        if (
          Number.isInteger(saved[key]) &&
          saved[key] >= 0 &&
          saved[key] < (options[key]?.length ?? 8)
        )
          settings[key] = saved[key]
      portraits(originals.map((m, i) => ({ ...m, i })))
      preview()
      title()
    }
  } catch {}
  $('#customize').onclick = () => {
    audio.init()
    if (!$('#drivers').childElementCount)
      portraits(originals.map((m, i) => ({ ...m, i })))
    $('#menu').hidden = true
    panel.hidden = false
    rotation = 0
    preview()
  }
  paints.forEach((paint, i) => {
    const b = document.createElement('button')
    b.style.background = '#' + paint.toString(16).padStart(6, '0')
    b.dataset.paint = i
    b.setAttribute('aria-label', colors[i])
    $('#paints').append(b)
  })
  panel.onclick = (e) => {
    const b = e.target.closest('button')
    if (!b || b.dataset.level || b.id === 'trailChoice') return
    if (b.id === 'weather') return
    if (b.id === 'back' || b.id === 'raceNow') {
      panel.hidden = true
      if (b.id === 'weather') return
      if (b.id === 'back') home()
      else start()
      return
    }
    const { driver, paint, step } = b.dataset
    if (driver !== undefined) settings.driver = Number(driver)
    if (paint !== undefined) settings.paint = Number(paint)
    if (step) {
      const key = b.parentElement.querySelector('strong').id,
        n = options[key].length
      settings[key] = (settings[key] + Number(step) + n) % n
    }
    persist()
    audio.note(420, 0.125, 840, 0, 0.14)
    preview()
    if (driver !== undefined) {
      audio.speak(settings.driver, 'taunt1')
      reaction(racers[0].head, 'taunt1', now())
    }
  }
  const canvas = renderer.domElement
  canvas.addEventListener('pointerdown', (e) => {
    if (panel.hidden) return
    canvas.setPointerCapture(e.pointerId)
    lastX = e.clientX
    dragging = true
  })
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return
    rotation += (e.clientX - lastX) * 0.012
    lastX = e.clientX
  })
  canvas.addEventListener('lostpointercapture', () => (dragging = false))
  return () => {
    if (panel.hidden) return
    racers[1].root.visible = racers[1].shade.visible = false
    racers[0].root.rotation.y = rotation - 1.02 + baseAngle
  }
}

const baseAngle = frame(49).a
