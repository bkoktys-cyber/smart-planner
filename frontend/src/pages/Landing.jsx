import { Fragment, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth'

// ---------- Демо на первом экране ----------
// Упрощённая копия того, что делает планировщик на сервере, только прямо в браузере:
// без входа и без запросов. 6 часов в день, выходные пропускаем.
const DEMO_TASKS = [
  { name: 'Сбор требований', hours: 4, critical: true },
  { name: 'Проектирование БД', hours: 6, critical: true },
  { name: 'Backend', hours: 10, critical: true, deadline: 3 }, // срок — четверг 03.12
  { name: 'Frontend', hours: 8, critical: false }, // у Frontend есть резерв
  { name: 'Тестирование', hours: 4, critical: true },
]
const DAY_NUMBERS = ['30', '1', '2', '3', '4', '5', '6', '7', '8', '9']
const DATES = ['30.11', '01.12', '02.12', '03.12', '04.12', '05.12', '06.12', '07.12', '08.12', '09.12']
const WORK_DAYS = [0, 1, 2, 3, 4, 7, 8, 9] // номера рабочих дней: 5 и 6 — суббота и воскресенье
const HOURS_PER_DAY = 6

function demoPlan(delay) {
  let day = 0 // номер в WORK_DAYS
  let free = HOURS_PER_DAY // сколько часов осталось в текущем дне
  return DEMO_TASKS.map((task) => {
    const hours = task.hours + (task.name === 'Backend' ? delay : 0)
    if (free === 0) {
      day += 1
      free = HOURS_PER_DAY
    }
    const start = WORK_DAYS[day]
    let rest = hours
    while (rest > 0) {
      if (free === 0) {
        day += 1
        free = HOURS_PER_DAY
      }
      const used = Math.min(free, rest)
      free -= used
      rest -= used
    }
    const end = WORK_DAYS[day]
    return { ...task, hours, start, end, late: task.deadline !== undefined && end > task.deadline }
  })
}

function barClass(row) {
  if (row.late) return 'bg-late text-white dark:text-ink'
  if (row.critical) return 'bg-crit text-crit-text'
  return 'border-[1.5px] border-muted'
}

function DemoCard() {
  const [delay, setDelay] = useState(0)
  const rows = demoPlan(delay)
  const backend = rows[2]
  const late = backend.late
  const grid = { gridTemplateColumns: `132px repeat(${DAY_NUMBERS.length}, minmax(0, 1fr))` }

  return (
    <div className="flex-[1_1_520px] min-w-0 bg-surface border-[1.5px] border-line rounded-3xl p-6 flex flex-col gap-5 shadow-[8px_8px_0_var(--crit)]">
      <div className="flex justify-between items-center gap-3">
        <div className="flex flex-col">
          <span className="font-bold">Курсовой проект</span>
          <span className="text-sm text-muted">Финиш {DATES[rows.at(-1).end]} · 6 ч в день</span>
        </div>
        <span className={`font-display font-bold text-sm uppercase border-[2.5px] rounded-lg px-3 py-1.5 -rotate-3 transition ${late ? 'text-danger border-danger' : 'text-ok border-ok'}`}>
          {late ? 'не успею' : 'успею ✓'}
        </span>
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[500px]">
          <div className="grid text-[11px] text-muted pb-1.5" style={grid}>
            <span>дек</span>
            {DAY_NUMBERS.map((n, i) => (
              <span key={n} className={`text-center ${i === 5 || i === 6 ? '' : 'text-fg'}`}>{n}</span>
            ))}
          </div>
          {rows.map((r) => (
            <div key={r.name} className="grid h-10 items-center" style={grid}>
              <span className="text-[13px] font-medium truncate pr-2" style={{ gridRow: 1, gridColumn: 1 }}>{r.name}</span>
              <div
                className={`h-6 mx-0.5 rounded-md flex items-center px-2 text-[11px] font-bold whitespace-nowrap overflow-hidden ${barClass(r)}`}
                style={{ gridRow: 1, gridColumn: `${r.start + 2} / ${r.end + 3}` }}
              >
                {r.hours} ч
              </div>
              <div className="self-stretch bg-bg/60 pointer-events-none" style={{ gridRow: 1, gridColumn: '7 / span 2' }} />
            </div>
          ))}
        </div>
      </div>

      <div className="bg-surface-2 rounded-2xl p-4 flex flex-col gap-2.5">
        <div className="flex justify-between items-baseline gap-3">
          <label htmlFor="demo-delay" className="text-sm font-semibold">Что если Backend задержится?</label>
          <span className="font-display font-bold text-lg">+{delay} ч</span>
        </div>
        <input
          id="demo-delay"
          type="range"
          min={0}
          max={12}
          step={2}
          value={delay}
          onChange={(e) => setDelay(Number(e.target.value))}
          className="w-full h-7 accent-crit"
        />
        <span className={`text-sm ${late ? 'text-danger' : 'text-muted'}`}>
          {late ? `Backend закончится ${DATES[backend.end]} — позже своего срока 03.12` : 'Backend успевает к своему сроку 03.12'}
        </span>
      </div>
    </div>
  )
}

// ---------- Остальные блоки ----------
const STEPS = [
  ['01', 'Опиши задачи', 'Сколько часов, какой приоритет и дедлайн, что после чего идёт. Цикл в зависимостях не сохранится — мы его поймаем.'],
  ['02', 'Алгоритм строит план', 'Топологическая сортировка, метод критического пути и раскладка по рабочим дням с учётом выходных.'],
  ['03', 'Узнай заранее', 'Какие задачи нельзя задерживать, что будет при задержке и какая стратегия успевает всё.'],
]

function Feature({ title, text, children }) {
  return (
    <div className="bg-surface border-[1.5px] border-line rounded-3xl p-7 flex flex-col gap-5">
      <h3 className="font-display font-bold text-xl">{title}</h3>
      {children}
      <p className="text-[15px] leading-relaxed text-muted mt-auto">{text}</p>
    </div>
  )
}

export default function Landing() {
  const { user } = useAuth()
  const start = user ? { to: '/projects', label: 'Мои проекты' } : { to: '/register', label: 'Создать проект' }

  return (
    <div className="flex flex-col">
      {/* Первый экран */}
      <section className="flex flex-wrap items-center gap-12 py-12 lg:py-20">
        <div className="flex-[1_1_460px] min-w-0 flex flex-col gap-7">
          <span className="self-start text-sm font-semibold text-muted border border-line rounded-full px-3 py-1.5">
            Планировщик с методом критического пути
          </span>
          <h1 className="font-display font-extrabold text-5xl sm:text-6xl xl:text-[68px] leading-[1.02] tracking-[-0.04em]">
            Скажи дедлайну:
            <br />
            <span className="bg-lime text-ink dark:bg-transparent dark:text-lime px-2.5 -ml-2.5 rounded-xl">успею.</span>
          </h1>
          <p className="text-lg leading-relaxed text-muted max-w-[520px]">
            Добавь задачи и связи между ними — успею построит план по дням, найдёт задачи, которые нельзя задерживать,
            и заранее скажет, если дедлайн не сходится.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link to={start.to} className="h-13 px-6 rounded-2xl bg-lime text-ink font-bold flex items-center">
              {start.label}
            </Link>
            <a href="#how" className="h-13 px-6 rounded-2xl border-[1.5px] border-fg font-semibold flex items-center">
              Как это работает
            </a>
          </div>
        </div>
        <DemoCard />
      </section>

      {/* Как это работает — тёмная полоса в обеих темах */}
      <section id="how" className="scroll-mt-6 rounded-[28px] bg-ink dark:bg-surface dark:border dark:border-line text-[#F2F0EA] px-6 py-14 sm:px-12 sm:py-20 flex flex-col gap-12">
        <h2 className="font-display font-bold text-3xl sm:text-4xl tracking-tight max-w-[720px]">
          Ты описываешь задачи. Алгоритм — всё остальное.
        </h2>
        <div className="grid gap-10 md:grid-cols-3">
          {STEPS.map(([n, title, text]) => (
            <div key={n} className="flex flex-col gap-3 border-t border-white/15 pt-6">
              <span className="font-display font-extrabold text-5xl text-lime leading-none">{n}</span>
              <h3 className="text-xl font-bold">{title}</h3>
              <p className="leading-relaxed text-[#A09E98]">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Возможности */}
      <section id="features" className="scroll-mt-6 grid gap-5 md:grid-cols-3 py-16 lg:py-24">
        <Feature title="Критический путь" text="Задачи, задержка которых сдвигает весь проект. А у Frontend — 8 часов запаса.">
          <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
            {['Требования', 'БД', 'Backend', 'Тесты'].map((name, i) => (
              <Fragment key={name}>
                {i > 0 && <span className="text-muted">→</span>}
                <span className="bg-crit text-crit-text rounded-lg px-3 py-1.5">{name}</span>
              </Fragment>
            ))}
          </div>
        </Feature>

        <Feature title="Что если" text="Увидь последствия задержки до того, как она случилась. Ничего не сохраняется — просто проверка.">
          <div className="flex flex-wrap items-baseline gap-3">
            <span className="font-display font-extrabold text-4xl">+6 ч</span>
            <span className="text-muted">к Backend → финиш 08.12</span>
          </div>
        </Feature>

        <Feature title="Две стратегии" text="Сначала ближайший срок или сначала самое важное — успею сравнит и подскажет, что лучше.">
          <div className="flex flex-col gap-2 text-[15px]">
            <div className="flex justify-between">
              <span className="font-bold">EDF</span>
              <span className="font-semibold text-ok">0 опозданий</span>
            </div>
            <div className="flex justify-between">
              <span className="font-bold">Priority</span>
              <span className="font-semibold text-danger">1 опоздание</span>
            </div>
          </div>
        </Feature>
      </section>

      {/* Призыв */}
      <section className="rounded-[28px] bg-lime text-ink px-6 py-12 sm:px-14 sm:py-16 flex flex-wrap justify-between items-center gap-7">
        <h2 className="font-display font-extrabold text-3xl sm:text-[44px] leading-[1.05] tracking-tight max-w-[640px]">
          Дедлайн через две недели? Проверим, что успеешь.
        </h2>
        <Link to={start.to} className="h-14 px-7 rounded-2xl bg-ink text-[#F2F0EA] font-bold flex items-center">
          {user ? 'К моим проектам' : 'Создать первый проект'}
        </Link>
      </section>

      <footer className="mt-16 py-8 border-t border-line flex flex-wrap justify-between gap-3 text-sm text-muted">
        <span>
          <strong className="font-display text-fg">успею</strong> · учебный проект на FastAPI, React и PostgreSQL · 2026
        </span>
        <a href="https://github.com/bkoktys-cyber/smart-planner" target="_blank" rel="noreferrer" className="hover:text-fg">
          GitHub
        </a>
      </footer>
    </div>
  )
}