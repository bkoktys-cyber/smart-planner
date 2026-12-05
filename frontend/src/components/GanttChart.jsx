import { addDays, diffDays, formatDate, plural, todayIso, weekday } from '../lib/format'

const WEEKDAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']
const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь']
const NAME_COL = 180 // px — колонка с названиями задач
const DAY_COL = 40 // px — минимальная ширина одного дня
const MAX_TAIL = 14 // срок проекта дальше финиша больше чем на 2 недели — шкалу до него не тянем

const isWeekend = (iso) => weekday(iso) === 0 || weekday(iso) === 6
const monthOf = (iso) => MONTHS[Number(iso.slice(5, 7)) - 1]
const BOX = 'w-4 h-2.5 rounded-sm'

function barClass(item) {
  if (item.is_late) return 'bg-late text-white dark:text-ink'
  if (item.is_critical) return 'bg-crit text-crit-text'
  return 'border-[1.5px] border-muted'
}

function Stat({ label, value, danger }) {
  return (
    <div className="bg-surface-2 rounded-2xl px-4 py-3 flex flex-col gap-1">
      <span className="text-xs text-muted">{label}</span>
      <span className={`font-display font-bold text-lg ${danger ? 'text-danger' : ''}`}>{value}</span>
    </div>
  )
}

function LegendItem({ swatch, children }) {
  return (
    <span className="flex items-center gap-2">
      <span className={swatch} />
      {children}
    </span>
  )
}

export default function GanttChart({ plan, tasks, projectDeadline, stale }) {
  const items = [...plan.items].sort(
    (a, b) => a.start_date.localeCompare(b.start_date) || a.end_date.localeCompare(b.end_date),
  )
  if (items.length === 0) return null

  const taskById = Object.fromEntries(tasks.map((t) => [t.id, t]))
  const finish = plan.finish_date

  // ---- 1. Шкала: с понедельника недели старта до финиша (или до срока проекта)
  let last = finish
  if (projectDeadline && projectDeadline > finish && diffDays(finish, projectDeadline) <= MAX_TAIL) {
    last = projectDeadline
  }
  const first = items[0].start_date
  const from = addDays(first, -((weekday(first) + 6) % 7)) // откатываемся к понедельнику
  const count = Math.max(diffDays(from, last) + 2, 14) // +1 чтобы включить последний день, +1 запас
  const days = Array.from({ length: count }, (_, i) => addDays(from, i))
  const to = days.at(-1)
  const today = todayIso()

  const col = (iso) => diffDays(from, iso) + 2 // номер колонки грида (1-я — названия)
  const inRange = (iso) => iso >= from && iso <= to
  const grid = { gridTemplateColumns: `${NAME_COL}px repeat(${count}, minmax(${DAY_COL}px, 1fr))` }
  const months = monthOf(from) === monthOf(to) ? monthOf(from) : `${monthOf(from)} — ${monthOf(to)}`

  // ---- 2. Сводка
  const critical = items.filter((i) => i.is_critical)
  const criticalHours = critical.reduce((sum, i) => sum + (taskById[i.task_id]?.duration_hours ?? 0), 0)
  const reserve = projectDeadline ? diffDays(finish, projectDeadline) : null
  const dayWord = (n) => plural(Math.abs(n), ['день', 'дня', 'дней'])

  let reserveText = 'не задан'
  if (reserve !== null) {
    reserveText = reserve >= 0 ? `запас ${reserve} ${dayWord(reserve)}` : `опоздание ${-reserve} ${dayWord(reserve)}`
  }

  return (
    <div className={`flex flex-col gap-4 transition ${stale ? 'opacity-50' : ''}`}>
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Финиш" value={formatDate(finish)} />
        <Stat label="Срок проекта" value={reserveText} danger={reserve !== null && reserve < 0} />
        <Stat
          label="Критический путь"
          value={`${critical.length} ${plural(critical.length, ['задача', 'задачи', 'задач'])} · ${criticalHours} ч`}
        />
      </div>

      <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted">
        <LegendItem swatch={`${BOX} bg-crit`}>Критический путь</LegendItem>
        <LegendItem swatch={`${BOX} border-[1.5px] border-muted`}>Есть резерв</LegendItem>
        <LegendItem swatch={`${BOX} bg-late`}>Опаздывает</LegendItem>
        <LegendItem swatch={`${BOX} bg-bg border border-line`}>Выходные</LegendItem>
        <LegendItem swatch="w-0.5 h-3.5 rounded bg-danger">Срок задачи</LegendItem>
        <LegendItem swatch="h-3.5 border-r-2 border-dashed border-danger">Срок проекта</LegendItem>
      </div>

      {/* ---- 3. Диаграмма: на узком экране прокручивается вбок */}
      <div className="overflow-x-auto">
        <div style={{ minWidth: NAME_COL + count * DAY_COL }}>
          {/* Шапка с днями */}
          <div className="grid text-xs border-b border-line pb-2" style={grid}>
            <span className="sticky left-0 z-10 bg-surface self-end text-muted">{months}</span>
            {days.map((d) => (
              <div key={d} className={`flex flex-col items-center gap-1 ${isWeekend(d) ? 'text-muted' : ''}`}>
                <span>{WEEKDAYS[weekday(d)]}</span>
                <span
                  title={d === today ? 'Сегодня' : d === projectDeadline ? 'Срок проекта' : undefined}
                  className={`w-7 h-7 rounded-full flex items-center justify-center font-semibold ${
                    d === today ? 'bg-crit text-crit-text' : d === projectDeadline ? 'text-danger ring-1 ring-danger' : ''
                  }`}
                >
                  {Number(d.slice(8))}
                </span>
              </div>
            ))}
          </div>

          {/* Строки задач. Все элементы строки лежат в одной строке грида (gridRow: 1)
              и накладываются друг на друга: кто ниже в коде, тот выше на экране */}
          {items.map((item) => {
            const task = taskById[item.task_id]
            const hours = task?.duration_hours
            const deadline = task?.deadline
            const cell = (iso) => ({ gridRow: 1, gridColumn: col(iso) })
            const sub = [
              hours && `${hours} ч`,
              deadline && `срок ${formatDate(deadline)}`,
              !item.is_critical && `резерв ${item.slack_hours} ч`,
            ].filter(Boolean).join(' · ')

            return (
              <div key={item.task_id} className="grid min-h-14 items-center border-b border-line/50 last:border-0" style={grid}>
                {/* полоска задачи: от колонки старта до колонки финиша включительно */}
                <div
                  title={`${item.task_title}: ${formatDate(item.start_date)} — ${formatDate(item.end_date)}`}
                  className={`h-8 mx-0.5 rounded-lg flex items-center justify-center px-1 text-xs font-bold whitespace-nowrap overflow-hidden ${barClass(item)}`}
                  style={{ gridRow: 1, gridColumn: `${col(item.start_date)} / ${col(item.end_date) + 1}` }}
                >
                  {hours} ч
                </div>

                {/* выходные поверх полоски — видно, что работа стоит */}
                {days.filter(isWeekend).map((d) => (
                  <div key={d} className="self-stretch bg-bg/60 pointer-events-none" style={cell(d)} />
                ))}

                {projectDeadline && inRange(projectDeadline) && (
                  <div className="self-stretch justify-self-end border-r-2 border-dashed border-danger" style={cell(projectDeadline)} />
                )}

                {deadline && inRange(deadline) && (
                  <div
                    title={`Срок «${item.task_title}»: ${formatDate(deadline)}`}
                    className="self-stretch justify-self-end w-0.5 my-2 rounded bg-danger"
                    style={cell(deadline)}
                  />
                )}

                {/* название прилипает к левому краю при прокрутке */}
                <div className="sticky left-0 z-10 bg-surface self-stretch flex flex-col justify-center min-w-0 pr-3 py-2" style={{ gridRow: 1, gridColumn: 1 }}>
                  <span className="text-sm font-semibold truncate">{item.task_title}</span>
                  <span className={`text-xs ${item.is_late ? 'text-danger' : 'text-muted'}`}>{sub}</span>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}