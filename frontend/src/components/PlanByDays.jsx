import { useAuth } from '../auth'
import { addDays, diffDays, formatDate, todayIso, weekday } from '../lib/format'

const WEEKDAYS = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб']
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']

const isWeekend = (iso) => weekday(iso) === 0 || weekday(iso) === 6

function nextWorkday(iso) {
  let day = addDays(iso, 1)
  while (isWeekend(day)) day = addDays(day, 1)
  return day
}

// «Завтра · пн, 7 декабря»
function dayLabel(iso, today) {
  const text = `${WEEKDAYS[weekday(iso)]}, ${Number(iso.slice(8))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`
  if (iso === today) return `Сегодня · ${text}`
  if (iso === addDays(today, 1)) return `Завтра · ${text}`
  return text.charAt(0).toUpperCase() + text.slice(1)
}

// Раскладываем часы задач по дням так же, как планировщик на сервере:
// один исполнитель, задачи идут друг за другом, в день не больше hoursPerDay часов
function buildDays(items, taskById, hoursPerDay) {
  const days = new Map() // дата → [{ item, hours }], в порядке дат
  let day = items[0].start_date
  let free = hoursPerDay
  for (const item of items) {
    if (item.start_date > day) {
      day = item.start_date // страховка: задача по плану начинается позже
      free = hoursPerDay
    }
    let rest = taskById[item.task_id]?.duration_hours ?? 0
    while (rest > 0) {
      if (free === 0) {
        day = nextWorkday(day)
        free = hoursPerDay
      }
      const used = Math.min(free, rest)
      if (!days.has(day)) days.set(day, [])
      days.get(day).push({ item, hours: used })
      free -= used
      rest -= used
    }
  }
  return days
}

function noteOf(item, date, deadline) {
  const parts = []
  if (item.start_date < date) parts.push('продолжение')
  if (item.end_date > date) parts.push(`до ${formatDate(item.end_date)}`)
  if (item.is_late) parts.push(deadline ? `опоздает · срок ${formatDate(deadline)}` : 'опоздает')
  else if (item.is_critical) parts.push('критическая')
  else parts.push(`резерв ${item.slack_hours} ч`)
  return parts.join(' · ')
}

function barClass(item) {
  if (item.is_late) return 'bg-late'
  if (item.is_critical) return 'bg-crit'
  return 'border-[1.5px] border-muted'
}

export default function PlanByDays({ plan, tasks }) {
  const { user } = useAuth()
  const hoursPerDay = user.work_hours_per_day // если меняли часы в профиле — план стоит перестроить
  const items = plan.items // уже в порядке выполнения
  if (items.length === 0) return null

  const taskById = Object.fromEntries(tasks.map((t) => [t.id, t]))
  const today = todayIso()

  // Дни плана, а между ними — разделители там, где были выходные
  const rows = []
  let prev = null
  for (const [date, entries] of buildDays(items, taskById, hoursPerDay)) {
    if (prev && diffDays(prev, date) > 1) rows.push({ gap: true, date })
    rows.push({ date, entries })
    prev = date
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-between items-baseline gap-3">
        <h3 className="font-display font-bold text-lg">План по дням</h3>
        <span className="text-sm text-muted">{hoursPerDay} ч в день</span>
      </div>

      {rows.map((row) =>
        row.gap ? (
          <div key={`gap-${row.date}`} className="flex items-center gap-3 text-xs text-muted px-1">
            <span className="flex-1 h-px bg-line" />
            выходные
            <span className="flex-1 h-px bg-line" />
          </div>
        ) : (
          <div key={row.date} className="bg-surface-2 rounded-2xl p-4 flex flex-col gap-3">
            <div className="flex justify-between items-baseline gap-3">
              <span className="font-bold">{dayLabel(row.date, today)}</span>
              <span className="text-xs text-muted shrink-0">
                {row.entries.reduce((sum, e) => sum + e.hours, 0)} из {hoursPerDay} ч
              </span>
            </div>
            {row.entries.map(({ item, hours }) => (
              <div key={item.task_id} className="flex items-center gap-3">
                <span className={`w-1.5 self-stretch min-h-9 rounded-full shrink-0 ${barClass(item)}`} />
                <div className="flex-1 min-w-0 flex flex-col">
                  <span className="font-semibold truncate">{item.task_title}</span>
                  <span className={`text-xs ${item.is_late ? 'text-danger' : 'text-muted'}`}>
                    {noteOf(item, row.date, taskById[item.task_id]?.deadline)}
                  </span>
                </div>
                <span className="font-display font-bold text-sm shrink-0">{hours} ч</span>
              </div>
            ))}
          </div>
        ),
      )}
    </div>
  )
}