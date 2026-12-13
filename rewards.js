import * as audio from './audio.js'

const goals = [
  ['Drift', 'Release a charged drift'],
  ['Flip', 'Land an aerial flip'],
  ['Hit', 'Hit a rival with an item'],
]
const paints = [
  ['Glacier', '#37cbff', 0],
  ['Solar flare', '#ff8235', 1],
  ['Aurora', '#23ffc2', 4],
  ['Supernova', '#e88aff', 9],
]
const storageKey = 'turbo-career-v1'
let stars = 0,
  records = {},
  selected = 0
try {
  const saved = JSON.parse(localStorage.getItem(storageKey))
  if (Number.isSafeInteger(saved?.stars) && saved.stars >= 0) {
    stars = saved.stars
    records = saved.records || {}
    if (paints[saved.selected]?.[2] <= stars) selected = Number(saved.selected)
  }
} catch {}
const save = () => {
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify({ stars, records, selected }),
    )
  } catch {}
}
const button = document.querySelector('#trailChoice')
const status = document.querySelector('#goals')
const earned = new Set()
const available = () => paints.filter((p) => p[2] <= stars).length
export const trailColor = () => paints[selected][1]
function sync() {
  button.style.setProperty('--trail', trailColor())
  button.disabled = available() === 1
  button.textContent =
    paints[selected][0] +
    (button.disabled ? '  ·  Earn 1 ★ for Solar flare' : '   ›')
}
sync()
button.onclick = () => {
  selected = (selected + 1) % available()
  sync()
  save()
  audio.note(640, 0.2, 960)
}
let key, summary
export function begin(level, weather) {
  key = level + '-' + weather
  summary = ''
  earned.clear()
  status.innerHTML = goals
    .map(([label, hint]) => '<span title="' + hint + '">★ ' + label + '</span>')
    .join('')
}
export function award(label) {
  if (earned.has(label)) return
  const i = goals.findIndex((g) => g[0] === label)
  earned.add(label)
  status.children[i].classList.add('earned')
  audio.chord(earned.size === 3 ? [659, 830, 988, 1318] : [740, 988])
}
function format(seconds) {
  const ticks = Math.round(seconds * 100)
  return (
    Math.floor(ticks / 6000) +
    ':' +
    ((ticks % 6000) / 100).toFixed(2).padStart(5, '0')
  )
}
// Finalize once at the line. Watching the highlight reel again earns nothing.
export function finish(time) {
  if (summary) return
  const previous = Number(records[key]) || 0
  const best = !previous || time < previous
  if (best) records[key] = time
  const before = available()
  stars += earned.size
  const unlocked = available() > before
  if (unlocked) selected = available() - 1
  save()
  sync()
  const next = paints[available()]
  const result = best
    ? previous
      ? 'New best · −' + (previous - time).toFixed(2) + 's'
      : 'First finish'
    : 'Best ' + format(previous) + ' · +' + (time - previous).toFixed(2) + 's'
  const reward = unlocked
    ? 'Equipped ' + paints[selected][0] + ' turbo'
    : next
      ? next[2] - stars + ' ★ to ' + next[0] + ' turbo'
      : 'All turbo colors unlocked'
  const target = goals.find(([label]) => !earned.has(label))
  summary =
    '<section class="scorecard"><div><strong>' +
    result +
    '</strong><b>★ ' +
    stars +
    ' total</b></div><div>' +
    status.innerHTML +
    '</div><div>' +
    reward +
    '</div><small>' +
    (target
      ? 'Next race · ' + target[1]
      : 'All three goals! Beat ' + format(records[key]) + ' next.') +
    '</small></section>'
}
export const report = () => summary
