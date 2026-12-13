let ctx,
  master,
  noise,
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
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -12
  limiter.ratio.value = 5
  master.connect(limiter).connect(ctx.destination)
  master.gain.value = enabled ? 0.55 : 0
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  noise = ctx.createBufferSource()
  noise.buffer = buffer
  noise.loop = true
  noise.start()
  setupAudio()
}
export function toggle() {
  silence()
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
// A loop contains 48 slightly different exhaust events at a reference 100 Hz.
// Vary the interval, amplitude, resonance and combustion noise per firing.
function exhaustLoop() {
  const samples = 480,
    cycles = 48
  const buffer = ctx.createBuffer(1, samples * cycles, 48000)
  const data = buffer.getChannelData(0)
  for (let n = 0; n < cycles; n++) {
    const start = n * samples + Math.floor(Math.random() * 16)
    const pressure = (n % 2 ? 0.65 : 0.92) * (0.76 + 0.24 * Math.random())
    const ring = 1.8 + 0.18 * Math.random()
    for (let i = 0; i < samples * 2; i++) {
      const x = i / samples
      const wave =
        Math.sin(6.283 * x) +
        0.54 * Math.sin(6.283 * x * ring) +
        0.32 * Math.sin(6.283 * x * 3.7)
      const rasp = (Math.random() - 0.5) * 0.95 * Math.exp(-x * 7)
      data[(start + i) % data.length] +=
        pressure * (wave * Math.exp(-x * 2.65) + rasp) * (1 - Math.exp(-80 * x))
    }
  }
  return buffer
}
function voice(source, mode, hz, q = 1) {
  const tone = ctx.createBiquadFilter(),
    level = ctx.createGain(),
    pan = ctx.createStereoPanner()
  tone.type = mode
  tone.frequency.value = hz
  tone.Q.value = q
  level.gain.value = 0
  source.connect(tone).connect(level).connect(pan).connect(master)
  return { source, cut: tone.frequency, level: level.gain, pan: pan.pan }
}
function motor(buffer) {
  const src = ctx.createBufferSource()
  src.buffer = buffer
  src.loop = true
  src.start(0, Math.random() * 0.35)
  return voice(src, 'lowpass', 880, 0.9)
}
let exhaust,
  intake,
  whine,
  skid,
  road,
  stands,
  rivals = [],
  lastGear = 1,
  shiftEnd = 0
function setupAudio() {
  const buffer = exhaustLoop()
  exhaust = motor(buffer)
  rivals = Array.from({ length: 7 }, () => motor(buffer))
  road = voice(noise, 'lowpass', 420)
  intake = voice(noise, 'bandpass', 650, 1.7)
  skid = voice(noise, 'bandpass', 1240, 19)
  stands = voice(noise, 'bandpass', 640, 2.4)
  const osc = ctx.createOscillator()
  osc.start()
  whine = voice(osc, 'lowpass', 2200)
}
export function transmission(speed) {
  const gear = 1 + [11, 19, 27, 35, 44].filter((v) => speed >= v).length
  const rpm = 1850 + speed * [0, 610, 365, 261, 204, 163, 133][gear]
  return { gear, rpm }
}
function target(param, value, decay = 0.042) {
  param.setTargetAtTime(value, ctx.currentTime, decay)
}
export function impact(power = 1) {
  note(115, 0.18, 34, 0, 0.37 * power, 'triangle')
  if (!ctx) return
  const level = ctx.createGain(),
    low = ctx.createBiquadFilter()
  low.frequency.value = 550
  level.gain.value = 0.7 * power
  level.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.17)
  noise.connect(low).connect(level).connect(master)
  setTimeout(() => noise.disconnect(low), 300)
}
export function sound(
  speed,
  scrub = 0,
  active,
  gas = false,
  boost = false,
  air = false,
  pack = [],
  grid = false,
) {
  if (!ctx) return
  const t = ctx.currentTime,
    { gear, rpm } = transmission(speed)
  if (active && lastGear !== gear) {
    shiftEnd = t + 0.095
    rush(0.16, 1450, 140, 0.42)
    impact(0.32)
  }
  lastGear = gear
  const loaded = gas || boost,
    level = active || grid ? 1 : 0
  const revs = grid
    ? gas
      ? 5500 + 410 * Math.sin(t * 12)
      : 1900
    : air && gas
      ? 9300
      : rpm
  const load = t < shiftEnd ? 0.12 : loaded ? 1 : 0.27
  const jitter = 1 + 0.008 * Math.sin(t * 43) + 0.006 * Math.sin(t * 61)
  target(exhaust.source.playbackRate, (revs / 6000) * jitter, 0.065)
  target(exhaust.cut, 320 + load * 1450 + revs * 0.063)
  target(exhaust.level, level * (0.38 + 0.53 * load))
  target(intake.cut, 220 + revs * 0.09)
  target(intake.level, level * load * (boost ? 0.28 : 0.14))
  target(whine.source.frequency, 230 + speed * 19)
  target(whine.level, level * speed * 0.00038)
  target(road.level, active && !air ? speed * 0.004 : 0)
  target(road.cut, 260 + speed * 24)
  target(skid.level, active && !air ? 0.78 * scrub ** 2 : 0)
  target(skid.cut, 800 + 190 * scrub + speed * 10 + 130 * Math.sin(t * 24))
  target(stands.level, level * (0.125 + 0.045 * Math.sin(t * 2.8)))
  target(stands.pan, 0.48)
  for (const [i, rival] of rivals.entries()) {
    const r = pack[i + 1],
      me = pack[0]
    if (!level || !r || r.finish) {
      target(rival.level, 0)
      continue
    }
    const dz = r.d - me.d,
      dx = r.x - me.x
    const distance = Math.hypot(dz, dx)
    const doppler = 1 - (Math.sign(dz) * (r.speed - speed)) / 345
    target(
      rival.source.playbackRate,
      (transmission(r.speed).rpm / 6000) * doppler * (0.94 + i * 0.019),
    )
    target(rival.pan, Math.max(-1, Math.min(1, dx / 5)))
    target(rival.level, 0.26 / (1 + (distance / 6) ** 2))
  }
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

// Keep dialogue on its own bus. Ease down the engine and music only while a
// line is audible. Reuse decoded lines on subsequent laps.
const clips = new Map()
let speech = null,
  generation = 0,
  voiceAnalyser,
  dialogue
const amplitudes = new Uint8Array(256)
export function silence() {
  generation++
  if (speech) {
    speech.onended = null
    speech.stop()
    speech.disconnect()
    speech = null
  }
  if (master) target(master.gain, enabled ? 0.55 : 0, 0.12)
}
export async function speak(driver, cue) {
  silence()
  if (!enabled || !ctx) return
  const request = generation
  if (!dialogue) {
    dialogue = ctx.createGain()
    dialogue.gain.value = 0.91
    voiceAnalyser = ctx.createAnalyser()
    voiceAnalyser.fftSize = 256
    dialogue.connect(voiceAnalyser).connect(ctx.destination)
  }
  const path =
    import.meta.env.BASE_URL + 'voices/' + driver + '-' + cue + '.mp3'
  try {
    if (!clips.has(path))
      clips.set(
        path,
        fetch(path)
          .then((r) => r.arrayBuffer())
          .then((data) => ctx.decodeAudioData(data)),
      )
    const buffer = await clips.get(path)
    if (request !== generation || !enabled) return
    target(master.gain, 0.24, 0.035)
    const line = ctx.createBufferSource()
    line.buffer = buffer
    line.connect(dialogue)
    speech = line
    line.onended = () => {
      if (speech === line) {
        speech = null
        if (
          /^(lead|taunt|pass)/.test(cue) &&
          enabled &&
          request === generation
        ) {
          speak(driver, 'giggle')
        }
        target(master.gain, enabled ? 0.55 : 0, 0.17)
      }
      line.disconnect()
    }
    line.start()
  } catch (err) {
    clips.delete(path)
    console.warn('Voice clip unavailable', path, err)
  }
}
export function mouthOpen() {
  if (!speech) return 0
  voiceAnalyser.getByteTimeDomainData(amplitudes)
  let rms = 0
  for (const v of amplitudes) rms += (v - 128) ** 2
  return Math.min(1, Math.sqrt(rms / amplitudes.length) / 16)
}

// Short filtered transients for a torque cut, collision and turbine spool-up.
export function rush(duration = 0.65, low = 250, high = 3500, power = 0.62) {
  if (!ctx) return
  const t = ctx.currentTime,
    f = ctx.createBiquadFilter(),
    amp = ctx.createGain()
  f.type = 'bandpass'
  f.Q.value = 1.4
  f.frequency.setValueAtTime(low, t)
  f.frequency.exponentialRampToValueAtTime(high, t + duration)
  amp.gain.setValueAtTime(0.001, t)
  amp.gain.linearRampToValueAtTime(power, t + 0.045)
  amp.gain.exponentialRampToValueAtTime(0.001, t + duration)
  noise.connect(f).connect(amp).connect(master)
  setTimeout(() => noise.disconnect(f), duration * 1000 + 180)
}
export function collision() {
  impact(1.8)
  rush(0.65, 4200, 160, 0.98)
  note(72, 0.65, 26, 0.07, 0.6, 'triangle')
  for (let j = 0; j < 5; j++)
    note(
      460 + j * 276,
      0.16 + j * 0.05,
      180 + j * 23,
      0.05 * j,
      0.079,
      'sawtooth',
    )
}
