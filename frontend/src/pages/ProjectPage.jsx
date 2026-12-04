import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../api'
import { formatDate, plural } from '../lib/format'
import TaskForm from '../components/TaskForm'

const STAMPS = {
  ok: { text: 'успею ✓', cls: 'text-ok border-ok' },
  risk: { text: 'не успею', cls: 'text-danger border-danger' },
  none: { text: 'нет плана', cls: 'text-muted border-line' },
}

const STRATEGIES = [
  ['edf', 'EDF', 'Сначала задачи с ближайшим сроком'],
  ['priority', 'Priority', 'Сначала самые важные задачи'],
]

function formatDateTime(iso) {
  return new Date(iso).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

export default function ProjectPage() {
  const { id } = useParams()
  const [project, setProject] = useState(null)
  const [tasks, setTasks] = useState([])
  const [plan, setPlan] = useState(null)
  const [error, setError] = useState('')
  const [adding, setAdding] = useState(false)
  const [strategy, setStrategy] = useState('edf')
  const [building, setBuilding] = useState(false)
  const [buildError, setBuildError] = useState('')
  const [changed, setChanged] = useState(false) // задачи менялись после последнего плана

  const load = useCallback(async () => {
    try {
      const [p, t, schedules] = await Promise.all([
        api(`/api/projects/${id}`),
        api(`/api/projects/${id}/tasks`),
        api(`/api/projects/${id}/schedules`),
      ])
      setProject(p)
      setTasks(t)
      const latest = schedules.length ? await api(`/api/schedules/${schedules[0].id}`) : null
      setPlan(latest)
      if (latest) setStrategy(latest.strategy)
    } catch (e) {
      setError(e.message)
    }
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  async function buildPlan() {
    setBuildError('')
    setBuilding(true)
    try {
      const result = await api(`/api/projects/${id}/schedules`, { method: 'POST', body: { strategy } })
      setPlan(result)
      setChanged(false)
    } catch (e) {
      setBuildError(e.message)
    } finally {
      setBuilding(false)
    }
  }

  if (error) return <p className="py-16 text-danger">{error}</p>
  if (!project) return <p className="py-16 text-muted">Загружаем проект…</p>

  const planByTask = Object.fromEntries((plan?.items ?? []).map((i) => [i.task_id, i]))
  const missingInPlan = plan && tasks.some((t) => !planByTask[t.id])
  const stale = Boolean(plan) && (changed || missingInPlan)

  const status = !plan ? 'none' : plan.is_feasible ? 'ok' : 'risk'
  const stamp = STAMPS[status]
  const totalHours = tasks.reduce((sum, t) => sum + t.duration_hours, 0)
  const meta = [
    project.deadline && `Срок ${formatDate(project.deadline)}`,
    `${tasks.length} ${plural(tasks.length, ['задача', 'задачи', 'задач'])}`,
    `${totalHours} ч`,
    plan && `финиш ${formatDate(plan.finish_date)}`,
  ].filter(Boolean).join(' · ')

  return (
    <section className="py-10 flex flex-col gap-8">
      <div className="flex flex-wrap justify-between items-end gap-5">
        <div className="flex flex-col gap-2">
          <Link to="/projects" className="text-sm text-muted hover:text-fg">← Мои проекты</Link>
          <h1 className="font-display font-extrabold text-4xl sm:text-5xl tracking-tight">{project.title}</h1>
          <p className="text-muted">{meta}</p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <span
            className={`font-display font-extrabold text-lg uppercase border-[3px] rounded-xl px-4 py-2 -rotate-3 transition ${stamp.cls} ${stale ? 'opacity-40' : ''}`}
          >
            {stamp.text}
          </span>
          <button onClick={() => setAdding(true)} className="h-12 px-5 rounded-xl border-[1.5px] border-line font-semibold hover:border-crit">
            + Задача
          </button>
        </div>
      </div>

      {/* ---------- План ---------- */}
      <div className="bg-surface border-[1.5px] border-line rounded-3xl p-6 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-display font-bold text-xl">План</h2>
            <span className="text-sm text-muted">
              {plan
                ? `Построен ${formatDateTime(plan.created_at)} · ${plan.strategy.toUpperCase()}`
                : 'Ещё не строили'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex bg-surface-2 rounded-xl p-1">
              {STRATEGIES.map(([key, label, hint]) => (
                <button
                  key={key}
                  onClick={() => setStrategy(key)}
                  title={hint}
                  aria-pressed={strategy === key}
                  className={`h-10 px-4 rounded-lg text-sm font-bold ${strategy === key ? 'bg-fg text-bg' : 'text-muted hover:text-fg'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              onClick={buildPlan}
              disabled={building || tasks.length === 0}
              className="h-12 px-5 rounded-xl bg-lime text-ink font-bold disabled:opacity-50"
            >
              {building ? 'Считаем…' : plan ? 'Перестроить план' : 'Составить план'}
            </button>
          </div>
        </div>

        <p className="text-sm text-muted -mt-2">{STRATEGIES.find(([key]) => key === strategy)[2]}.</p>

        {stale && (
          <div className="flex items-center gap-3 rounded-2xl border border-crit px-4 py-3 text-sm">
            <span className="w-2 h-2 rounded-full bg-crit shrink-0" />
            Задачи изменились после построения плана — нажми «Перестроить план», чтобы обновить даты.
          </div>
        )}

        {buildError && (
          <p role="alert" className="text-danger text-sm border border-danger rounded-2xl px-4 py-3">{buildError}</p>
        )}

        {plan && (
          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold">Предупреждения</span>
            {plan.warnings.length === 0 ? (
              <span className="text-sm text-muted">Нет — все задачи успевают к своим срокам.</span>
            ) : (
              plan.warnings.map((w) => (
                <span key={w} className="text-sm text-danger">{w}</span>
              ))
            )}
          </div>
        )}

        {!plan && tasks.length > 0 && (
          <p className="text-sm text-muted">Нажми «Составить план» — алгоритм разложит задачи по рабочим дням и найдёт критический путь.</p>
        )}
      </div>

      {adding && (
        <TaskForm
          projectId={id}
          onCancel={() => setAdding(false)}
          onSaved={() => {
            setAdding(false)
            setChanged(true)
            load()
          }}
        />
      )}

      {/* ---------- Задачи ---------- */}
      <div className="bg-surface border-[1.5px] border-line rounded-3xl p-6 flex flex-col gap-2">
        <h2 className="font-display font-bold text-xl mb-2">Задачи</h2>

        {tasks.length === 0 ? (
          <p className="text-muted py-6">Пока нет задач. Добавь первую — например, «Сбор требований» на 4 часа.</p>
        ) : (
          <ul className="flex flex-col">
            {tasks.map((t) => {
              const item = planByTask[t.id]
              let dot = 'bg-line'
              if (item) dot = item.is_late ? 'bg-late' : item.is_critical ? 'bg-crit' : 'border-2 border-muted'
              return (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-4 border-b border-line last:border-0">
                  <div className="flex items-center gap-3">
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${dot}`} />
                    <div className="flex flex-col">
                      <span className="font-semibold">{t.title}</span>
                      <span className="text-sm text-muted">
                        {t.duration_hours} ч · приоритет {t.priority}
                        {t.deadline && ` · срок ${formatDate(t.deadline)}`}
                      </span>
                    </div>
                  </div>
                  {item ? (
                    <span className={`text-sm font-medium ${item.is_late ? 'text-danger' : ''}`}>
                      {formatDate(item.start_date)} — {formatDate(item.end_date)}
                      {item.is_late && ' · опоздает'}
                    </span>
                  ) : (
                    plan && <span className="text-sm text-muted">нет в плане</span>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}