// Rivals share the same limits for a whole race. No position-based teleporting.
const levels = {
  Easy: { pace: 30.4, accel: 11, pass: 0, recover: 1.14 },
  Medium: { pace: 35.4, accel: 14, pass: 4.8, recover: 1 },
  Hard: { pace: 37.5, accel: 16, pass: 7, recover: 0.85 },
}
let selected = 'Medium'
export function choose(name) {
  if (!Object.hasOwn(levels, name)) return
  selected = name
  for (const b of document.querySelectorAll('[data-level]'))
    b.setAttribute('aria-pressed', b.dataset.level === name)
  try {
    localStorage.setItem('turbo-difficulty', name)
  } catch {}
}
export function setupDifficulty() {
  for (const group of document.querySelectorAll('.difficulty')) {
    for (const name of Object.keys(levels)) {
      const b = document.createElement('button')
      b.textContent = name
      b.dataset.level = name
      b.onclick = () => choose(name)
      group.append(b)
    }
  }
  try {
    choose(localStorage.getItem('turbo-difficulty'))
  } catch {}
  choose(selected)
}
export function difficulty() {
  return selected
}
export function rivalStep(r, pack, dt, time, grade) {
  const profile = levels[selected]
  r.spinOut = Math.max(0, r.spinOut - dt)
  r.slow = Math.max(0, r.slow - dt / profile.recover)
  const target =
    profile.pace -
    (7 - r.i) * 0.66 -
    10 * grade +
    Math.sin(time * 0.83 + r.i) * 1.6
  r.speed = Math.min(
    r.speed + dt * (profile.accel + (r.i - 4) * 0.32),
    r.slow ? 14 : target,
  )
  let lane = 5.9 * Math.sin(r.d * 0.023 + r.i * 2.4)
  if (profile.pass) {
    const blocker = pack.find(
      (b) =>
        b !== r &&
        !b.finish &&
        b.d > r.d &&
        b.d - r.d < 11 &&
        Math.abs(r.x - b.x) < 2.7,
    )
    if (blocker) lane = blocker.x + (blocker.x > 0 ? -3.2 : 3.2)
  }
  const step = (profile.pass || 3.3) * dt
  r.x += Math.max(-step, Math.min(step, lane - r.x))
  const player = pack[0]
  if (Math.abs(r.d - player.d) < 3 && Math.abs(r.x - player.x) < 2.28)
    r.x = Math.max(
      -8.6,
      Math.min(8.6, player.x + (r.x > player.x ? 2.3 : -2.3)),
    )
}
