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

export default function ProjectPage() {
  const { id } = useParams()
  const [project, setProject] = useState(null)
  const [tasks, setTasks] = useState([])
  const [plan, setPlan] = useState(null)
  const [error, setError] = useState('')
  const [adding, setAdding] = useState(false)

  // Загружаем проект, его задачи и последний построенный план
  const load = useCallback(async () => {
    try {
      const [p, t, schedules] = await Promise.all([
        api(`/api/projects/${id}`),
        api(`/api/projects/${id}/tasks`),
        api(`/api/projects/${id}/schedules`),
      ])
      setProject(p)
      setTasks(t)
      setPlan(schedules.length ? await api(`/api/schedules/${schedules[0].id}`) : null)
    } catch (e) {
      setError(e.message)
    }
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  if (error) return <p className="py-16 text-danger">{error}</p>
  if (!project) return <p className="py-16 text-muted">Загружаем проект…</p>

  const status = !plan ? 'none' : plan.is_feasible ? 'ok' : 'risk'
  const stamp = STAMPS[status]
  const totalHours = tasks.reduce((sum, t) => sum + t.duration_hours, 0)
  const planByTask = Object.fromEntries((plan?.items ?? []).map((i) => [i.task_id, i]))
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
          <span className={`font-display font-extrabold text-lg uppercase border-[3px] rounded-xl px-4 py-2 -rotate-3 ${stamp.cls}`}>
            {stamp.text}
          </span>
          <button onClick={() => setAdding(true)} className="h-12 px-5 rounded-xl border-[1.5px] border-line font-semibold hover:border-crit">
            + Задача
          </button>
        </div>
      </div>

      {adding && (
        <TaskForm
          projectId={id}
          onCancel={() => setAdding(false)}
          onSaved={() => {
            setAdding(false)
            load()
          }}
        />
      )}

      <div className="bg-surface border-[1.5px] border-line rounded-3xl p-6 flex flex-col gap-2">
        <h2 className="font-display font-bold text-xl mb-2">Задачи</h2>

        {tasks.length === 0 ? (
          <p className="text-muted py-6">
            Пока нет задач. Добавь первую — например, «Сбор требований» на 4 часа.
          </p>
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
                  {item && (
                    <span className={`text-sm font-medium ${item.is_late ? 'text-danger' : ''}`}>
                      {formatDate(item.start_date)} — {formatDate(item.end_date)}
                    </span>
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