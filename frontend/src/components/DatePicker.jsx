import { useEffect, useRef, useState } from 'react'

const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь']
const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']
const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

// Даты храним строками 'YYYY-MM-DD' и собираем вручную.
// toISOString() переводит время в UTC, и в Москве полночь превращается во «вчера».
export function toIso(d) {
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${month}-${day}`
}

export function fromIso(s) {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

export default function DatePicker({ value, onChange, min = toIso(new Date()), placeholder = 'Без дедлайна' }) {
  const [open, setOpen] = useState(false)
  const start = fromIso(value || min)
  const [view, setView] = useState({ year: start.getFullYear(), month: start.getMonth() })
  const ref = useRef(null)

  // Закрываем по клику вне календаря
  useEffect(() => {
    if (!open) return
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  // Сетка 6×7: начинаем с понедельника недели, в которую попало 1-е число
  const first = new Date(view.year, view.month, 1)
  const shift = (first.getDay() + 6) % 7 // getDay(): 0 — воскресенье, а нам нужно 0 — понедельник
  const days = Array.from({ length: 42 }, (_, i) => addDays(first, i - shift))

  const minDate = fromIso(min)
  const canGoBack = first > new Date(minDate.getFullYear(), minDate.getMonth(), 1)
  const todayIso = toIso(new Date())

  function move(delta) {
    const d = new Date(view.year, view.month + delta, 1)
    setView({ year: d.getFullYear(), month: d.getMonth() })
  }

  function pick(d) {
    onChange(toIso(d))
    setOpen(false)
  }

  const today = new Date()
  const quick = [
    ['Через неделю', addDays(today, 7)],
    ['Через 2 недели', addDays(today, 14)],
    ['Конец месяца', new Date(today.getFullYear(), today.getMonth() + 1, 0)],
  ].filter(([, d]) => toIso(d) >= min)

  let label = placeholder
  if (value) {
    const d = fromIso(value)
    label = `${d.getDate()} ${MONTHS_GEN[d.getMonth()]} ${d.getFullYear()}`
  }

  return (
    <div className="relative" ref={ref} onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className={`w-full h-11 rounded-xl border bg-bg px-4 flex items-center justify-between text-left ${open ? 'border-crit' : 'border-line'}`}
      >
        <span className={value ? 'text-fg' : 'text-muted'}>{label}</span>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-muted" aria-hidden="true">
          <rect x="3" y="5" width="18" height="16" rx="3" />
          <path d="M3 10h18M8 3v4M16 3v4" />
        </svg>
      </button>

      {open && (
        <div className="absolute z-20 mt-2 w-[300px] max-w-[calc(100vw-48px)] bg-surface border-[1.5px] border-line rounded-2xl p-4 shadow-[6px_6px_0_var(--crit)] flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <button type="button" onClick={() => move(-1)} disabled={!canGoBack} aria-label="Предыдущий месяц" className="w-9 h-9 rounded-lg text-lg hover:bg-surface-2 disabled:opacity-30">‹</button>
            <span className="font-display font-bold text-sm">{MONTHS[view.month]} {view.year}</span>
            <button type="button" onClick={() => move(1)} aria-label="Следующий месяц" className="w-9 h-9 rounded-lg text-lg hover:bg-surface-2">›</button>
          </div>

          <div className="grid grid-cols-7 text-center text-xs text-muted">
            {WEEKDAYS.map((w) => <span key={w} className="py-1">{w}</span>)}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {days.map((d) => {
              const iso = toIso(d)
              const disabled = iso < min
              const selected = iso === value
              const outside = d.getMonth() !== view.month
              let cls = 'hover:bg-surface-2'
              if (selected) cls = 'bg-lime text-ink font-bold'
              else if (disabled) cls = 'text-muted/40 cursor-not-allowed'
              else if (outside) cls = 'text-muted hover:bg-surface-2'
              return (
                <button
                  key={iso}
                  type="button"
                  disabled={disabled}
                  onClick={() => pick(d)}
                  className={`h-9 rounded-lg text-sm font-medium ${cls} ${iso === todayIso && !selected ? 'ring-1 ring-crit' : ''}`}
                >
                  {d.getDate()}
                </button>
              )
            })}
          </div>

          {quick.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {quick.map(([text, d]) => (
                <button key={text} type="button" onClick={() => pick(d)} className="h-8 px-3 rounded-full border border-line text-xs font-semibold hover:border-crit">
                  {text}
                </button>
              ))}
            </div>
          )}

          {value && (
            <button type="button" onClick={() => { onChange(''); setOpen(false) }} className="self-start text-xs text-muted hover:text-fg">
              Убрать дату
            </button>
          )}
        </div>
      )}
    </div>
  )
}