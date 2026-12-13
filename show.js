import { reaction } from './expression.js'
import lines from './lines.json'
import { names } from './world.js'
import * as audio from './audio.js'
const canvas = document.querySelector('#confetti'),
  c = canvas.getContext('2d'),
  talk = document.querySelector('#talk')

let pieces = [],
  expires = 0,
  speaker = null,
  last = -20
export function hush() {
  speaker = null
  audio.silence()
  talk.hidden = true
  last = -20
}
export function say(r, cue, clock, force = false) {
  if (!force && clock - last < 5) return false
  hush()
  const driver = names.indexOf(r.name)
  const line = lines[driver][cue]
  last = clock
  expires =
    clock + Math.max(/^lead[1-6]$/.test(cue) ? 2.9 : 2.25, line.length * 0.07)
  talk.hidden = false
  talk.textContent = (r.alias || r.name) + '   “' + line + '”'
  speaker = r
  reaction(r.head, cue, clock, r.lookSide || 1)
  audio.speak(driver, cue)
  return true
}
export function celebrate() {
  canvas.hidden = false
  canvas.width = innerWidth
  canvas.height = innerHeight
  pieces = Array.from({ length: 360 }, (_, i) => {
    const s = i % 2 ? 1 : -1
    return {
      x: s > 0 ? 0 : innerWidth,
      y: innerHeight * 0.83,
      vx: s * (0.1 + Math.random() * 0.74) * innerWidth,
      vy: -(0.78 + Math.random() * 0.91) * innerHeight,
      a: Math.random() * 6,
      life: 0,
      delay: Math.floor(i / 120) * 0.56,
      color: ['#ffd628', '#f63561', '#0be5ee', '#fff', '#92ee46', '#9972ff'][
        i % 6
      ],
    }
  })
  audio.impact()
  audio.cheer()
  for (const [i, f] of [392, 523, 659, 784, 659, 784, 1047].entries()) {
    audio.note(f, 0.56, f, i * 0.147, 0.23, 'sawtooth')
    audio.note(f / 2, 0.66, f / 2, i * 0.147, 0.32, 'triangle')
  }
}
export function clearShow() {
  canvas.hidden = true
  pieces = []
  hush()
}
export function show(dt, t) {
  if (t > expires) {
    speaker = null
    talk.hidden = true
  }
  if (canvas.hidden) return
  c.clearRect(0, 0, canvas.width, canvas.height)
  for (const p of pieces) {
    p.delay -= dt
    if (p.delay > 0) continue
    p.life += dt
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.vx *= Math.exp(-1.05 * dt)
    p.vy = Math.min(canvas.height * 0.33, p.vy + dt * canvas.height * 1.02)
    p.a += dt * 6
    c.save()
    c.translate(p.x + Math.sin(p.a) * 14, p.y)
    c.rotate(p.a)
    c.fillStyle = p.color
    c.fillRect(-5, -3, 11, 7 * Math.cos(p.a * 1.3))
    c.restore()
  }
  if (pieces[0].life > 7) canvas.hidden = true
}

export function speaking() {
  return speaker
}
