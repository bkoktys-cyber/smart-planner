// '2026-12-07' → '07.12'
export function formatDate(iso) {
  if (!iso) return '—'
  const [, month, day] = iso.split('-')
  return `${day}.${month}`
}

// plural(5, ['задача', 'задачи', 'задач']) → 'задач'
export function plural(n, [one, few, many]) {
  const m10 = n % 10
  const m100 = n % 100
  if (m10 === 1 && m100 !== 11) return one
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few
  return many
}
// ---------- Даты для диаграммы Ганта ----------
// Даты приходят строками 'YYYY-MM-DD'. Считаем в UTC, чтобы часовой пояс не сдвигал день.
const DAY_MS = 24 * 60 * 60 * 1000
const toUtc = (iso) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)))

// '2026-12-05' + 2 → '2026-12-07'
export function addDays(iso, n) {
  return new Date(toUtc(iso) + n * DAY_MS).toISOString().slice(0, 10)
}

// Сколько дней от from до to
export function diffDays(from, to) {
  return Math.round((toUtc(to) - toUtc(from)) / DAY_MS)
}

// День недели: 0 — воскресенье, 1 — понедельник … 6 — суббота
export function weekday(iso) {
  return new Date(toUtc(iso)).getUTCDay()
}

// Сегодняшняя дата по местному времени в формате 'YYYY-MM-DD'
export function todayIso() {
  const d = new Date()
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
}