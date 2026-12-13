let ctx,
  master,
  engine,
  rpm,
  noise,
  wind,
  beat = 0,
  next = 0
export let enabled = true
export function init() {
  if (ctx) {
    ctx.resume()
    return
  }
  ctx = new AudioContext()
  master = ctx.createGain()
  master.connect(ctx.destination)
  master.gain.value = enabled ? 0.55 : 0
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  noise = ctx.createBufferSource()
  noise.buffer = buffer
  noise.loop = true
  noise.start()
  wind = ctx.createGain()
  wind.gain.value = 0
  const filter = ctx.createBiquadFilter()
  filter.frequency.value = 1100
  noise.connect(filter).connect(wind).connect(master)
  rpm = ctx.createGain()
  rpm.gain.value = 0
  rpm.connect(master)
  engine = ctx.createOscillator()
  engine.type = 'triangle'
  engine.connect(rpm)
  engine.start()
}
export function toggle() {
  enabled = !enabled
  init()
  master.gain.setTargetAtTime(enabled ? 0.55 : 0, ctx.currentTime, 0.02)
}
export function note(
  f,
  d = 0.2,
  end = f,
  delay = 0,
  volume = 0.18,
  type = 'sine',
) {
  if (!ctx) return
  const t = ctx.currentTime + delay,
    o = ctx.createOscillator(),
    g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(f, t)
  o.frequency.exponentialRampToValueAtTime(end, t + d)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(volume, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + d)
  o.connect(g).connect(master)
  o.start(t)
  o.stop(t + d)
}
export function chord(notes) {
  notes.forEach((f, i) => note(f, 0.42, f, i * 0.095, 0.24, 'triangle'))
}
export function sound(speed, drift, active) {
  if (!ctx) return
  const t = ctx.currentTime
  engine.frequency.setTargetAtTime(46 + speed * 2.8 + sinus(t), t, 0.05)
  rpm.gain.setTargetAtTime(active ? 0.045 + speed * 0.0015 : 0, t, 0.06)
  wind.gain.setTargetAtTime(
    active ? 0.045 + speed * 0.002 + (drift ? 0.22 : 0) : 0,
    t,
    0.06,
  )
  if (active && t >= next) {
    const bass = [110, 147, 165, 131][(beat >> 3) % 4]
    if (beat % 2 === 0) note(bass, 0.21, bass, 0, 0.115, 'triangle')
    if (beat % 4 === 0) note(145, 0.18, 38, 0, 0.23)
    if (beat % 8 === 3 || beat % 8 === 6)
      note(bass * 3, 0.13, bass * 3, 0, 0.045, 'square')
    beat++
    next = t + 0.119
  }
}
function sinus(t) {
  return 2 * Math.sin(t * 39)
}

// Layer filtered stadium noise with rising whistles.
export function cheer() {
  if (!ctx) return
  const t = ctx.currentTime
  for (const hz of [530, 950, 1540]) {
    const filter = ctx.createBiquadFilter(),
      level = ctx.createGain()
    filter.type = 'bandpass'
    filter.Q.value = 2
    filter.frequency.value = hz
    level.gain.setValueAtTime(0, t)
    level.gain.linearRampToValueAtTime(0.26, t + 0.28)
    level.gain.exponentialRampToValueAtTime(0.0001, t + 2.8)
    noise.connect(filter).connect(level).connect(master)
    setTimeout(() => noise.disconnect(filter), 3000)
  }
  note(1240, 0.48, 1670, 0.16, 0.045)
  note(1520, 0.58, 1410, 0.49, 0.03)
}
