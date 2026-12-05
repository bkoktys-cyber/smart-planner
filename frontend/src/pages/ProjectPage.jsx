import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../api'
import { formatDate, plural } from '../lib/format'
import TaskForm from '../components/TaskForm'
import LinksCard from '../components/LinksCard'
import GanttChart from '../components/GanttChart'
import WhatIfCard from '../components/WhatIfCard'
import CompareCard from '../components/CompareCard'
import ProjectSettings from '../components/ProjectSettings'

const STAMPS = {
  ok: { text: 'успею ✓', cls: 'text-ok border-ok' },
  risk: { text: 'не успею', cls: 'text-danger border-danger' },
  none: { text: 'нет плана', cls: 'text-muted border-line' },
}

const STRATEGIES = [
  ['edf', 'EDF', 'Сначала то, что горит: задачи с ближайшим сроком'],
  ['priority', 'Priority', 'Сначала то, что важно: задачи с высоким приоритетом'],
]

function formatDateTime(iso) {
  return new Date(iso).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

const iconButton = 'w-10 h-10 rounded-lg text-muted hover:text-fg hover:bg-surface-2 flex items-center justify-center'

export default function ProjectPage() {
  const { id } = useParams()
  const [project, setProject] = useState(null)
  const [tasks, setTasks] = useState([])
  const [links, setLinks] = useState([])
  const [plan, setPlan] = useState(null)
  const [error, setError] = useState('')
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [confirmId, setConfirmId] = useState(null)
  const [strategy, setStrategy] = useState('edf')
  const [building, setBuilding] = useState(false)
  const [buildError, setBuildError] = useState('')
  const [changed, setChanged] = useState(false) // задачи или связи менялись после плана
  const [settingsOpen, setSettingsOpen] = useState(false)

  const load = useCallback(async () => {
    try {
      const [p, t, l, schedules] = await Promise.all([
        api(`/api/projects/${id}`),
        api(`/api/projects/${id}/tasks`),
        api(`/api/projects/${id}/links`),
        api(`/api/projects/${id}/schedules`),
      ])
      setProject(p)
      setTasks(t)
      setLinks(l)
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

  // Что-то поменяли — отмечаем, что план устарел, и перезагружаем данные
  function afterChange() {
    setChanged(true)
    load()
  }

  async function buildPlan(s = strategy) {
    setBuildError('')
    setBuilding(true)
    try {
      const result = await api(`/api/projects/${id}/schedules`, { method: 'POST', body: { strategy: s } })
      setPlan(result)
      setChanged(false)
    } catch (e) {
      setBuildError(e.message)
    } finally {
      setBuilding(false)
    }
  }

  // «Применить» из сравнения стратегий: переключаем и сразу перестраиваем план
  function applyStrategy(s) {
    setStrategy(s)
    buildPlan(s)
  }

  async function deleteTask(taskId) {
    try {
      await api(`/api/tasks/${taskId}`, { method: 'DELETE' })
      setConfirmId(null)
      afterChange()
    } catch (e) {
      setBuildError(e.message)
    }
  }

  if (error) return <p className="py-16 text-danger">{error}</p>
  if (!project) return <p className="py-16 text-muted">Загружаем проект…</p>

  const titles = Object.fromEntries(tasks.map((t) => [t.id, t.title]))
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
          <span className={`font-display font-extrabold text-lg uppercase border-[3px] rounded-xl px-4 py-2 -rotate-3 transition ${stamp.cls} ${stale ? 'opacity-40' : ''}`}>
            {stamp.text}
          </span>
          <button onClick={() => setAdding(true)} className="h-12 px-5 rounded-xl border-[1.5px] border-line font-semibold hover:border-crit">
            + Задача
          </button>
          <button
            onClick={() => setSettingsOpen(true)}
            aria-label="Настройки проекта"
            title="Настройки проекта"
            className="w-12 h-12 rounded-xl border-[1.5px] border-line text-muted hover:text-fg hover:border-crit flex items-center justify-center"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" />
              <circle cx="15" cy="6" r="2" />
              <circle cx="9" cy="12" r="2" />
              <circle cx="17" cy="18" r="2" />
            </svg>
          </button>
        </div>
      </div>
      {settingsOpen && (
        <ProjectSettings
          project={project}
          tasksCount={tasks.length}
          onClose={() => setSettingsOpen(false)}
          onSaved={(changes) => {
            setSettingsOpen(false)
            if ('deadline' in changes) setChanged(true) // новый срок проекта — план надо пересчитать
            load()
          }}
        />
      )}
      {/* ---------- План ---------- */}
      <div className="bg-surface border-[1.5px] border-line rounded-3xl p-6 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-display font-bold text-xl">План</h2>
            <span className="text-sm text-muted">
              {plan ? `Построен ${formatDateTime(plan.created_at)} · ${plan.strategy.toUpperCase()}` : 'Ещё не строили'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex bg-surface-2 rounded-xl p-1">
              {STRATEGIES.map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setStrategy(key)}
                  aria-pressed={strategy === key}
                  className={`h-10 px-4 rounded-lg text-sm font-bold ${strategy === key ? 'bg-fg text-bg' : 'text-muted hover:text-fg'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button onClick={() => buildPlan()} disabled={building || tasks.length === 0} className="h-12 px-5 rounded-xl bg-lime text-ink font-bold disabled:opacity-50">
              {building ? 'Считаем…' : plan ? 'Перестроить план' : 'Составить план'}
            </button>
          </div>
        </div>

        <p className="text-sm text-muted -mt-2">{STRATEGIES.find(([key]) => key === strategy)[2]}.</p>

        {stale && (
          <div className="flex items-center gap-3 rounded-2xl border border-crit px-4 py-3 text-sm">
            <span className="w-2 h-2 rounded-full bg-crit shrink-0" />
            Задачи или связи изменились после построения плана — нажми «Перестроить план».
          </div>
        )}

        {buildError && <p role="alert" className="text-danger text-sm border border-danger rounded-2xl px-4 py-3">{buildError}</p>}

        {plan && <GanttChart plan={plan} tasks={tasks} projectDeadline={project.deadline} stale={stale} />}

        {plan && (
          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold">Предупреждения</span>
            {plan.warnings.length === 0 ? (
              <span className="text-sm text-muted">Нет — все задачи успевают к своим срокам.</span>
            ) : (
              plan.warnings.map((w) => <span key={w} className="text-sm text-danger">{w}</span>)
            )}
          </div>
        )}

        {!plan && tasks.length > 0 && (
          <p className="text-sm text-muted">Нажми «Составить план» — алгоритм разложит задачи по рабочим дням и найдёт критический путь.</p>
        )}
      </div>

      {/* ---------- «Что если» и сравнение стратегий ---------- */}
      {tasks.length > 0 && (
        <div className="grid gap-5 lg:grid-cols-5 items-start">
          <WhatIfCard projectId={id} tasks={tasks} strategy={plan?.strategy ?? strategy} className="lg:col-span-3" />
          <CompareCard
            projectId={id}
            tasks={tasks}
            links={links}
            current={plan?.strategy}
            onApply={applyStrategy}
            busy={building}
            className="lg:col-span-2"
          />
        </div>
      )}

      {adding && (
        <TaskForm
          projectId={id}
          onCancel={() => setAdding(false)}
          onSaved={() => {
            setAdding(false)
            afterChange()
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
              if (editingId === t.id) {
                return (
                  <li key={t.id} className="py-3">
                    <TaskForm
                      projectId={id}
                      task={t}
                      onCancel={() => setEditingId(null)}
                      onSaved={() => {
                        setEditingId(null)
                        afterChange()
                      }}
                    />
                  </li>
                )
              }

              const item = planByTask[t.id]
              let dot = 'bg-line'
              if (item) dot = item.is_late ? 'bg-late' : item.is_critical ? 'bg-crit' : 'border-2 border-muted'
              const after = links.filter((l) => l.successor_id === t.id).map((l) => titles[l.predecessor_id])

              return (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-4 border-b border-line last:border-0">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${dot}`} />
                    <div className="flex flex-col min-w-0">
                      <span className="font-semibold">{t.title}</span>
                      <span className="text-sm text-muted">
                        {t.duration_hours} ч · приоритет {t.priority}
                        {t.deadline && ` · срок ${formatDate(t.deadline)}`}
                      </span>
                      {after.length > 0 && <span className="text-xs text-muted">после: {after.join(', ')}</span>}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 ml-auto">
                    {item ? (
                      <span className={`text-sm font-medium mr-2 ${item.is_late ? 'text-danger' : ''}`}>
                        {formatDate(item.start_date)} — {formatDate(item.end_date)}
                        {item.is_late && ' · опоздает'}
                      </span>
                    ) : (
                      plan && <span className="text-sm text-muted mr-2">нет в плане</span>
                    )}

                    {confirmId === t.id ? (
                      <span className="flex items-center gap-2 text-sm">
                        Удалить?
                        <button onClick={() => deleteTask(t.id)} className="h-9 px-3 rounded-lg bg-danger text-bg font-semibold">Да</button>
                        <button onClick={() => setConfirmId(null)} className="h-9 px-3 rounded-lg border border-line">Нет</button>
                      </span>
                    ) : (
                      <>
                        <button onClick={() => setEditingId(t.id)} aria-label={`Изменить «${t.title}»`} className={iconButton}>
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z" />
                          </svg>
                        </button>
                        <button onClick={() => setConfirmId(t.id)} aria-label={`Удалить «${t.title}»`} className={`${iconButton} hover:text-danger`}>
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                          </svg>
                        </button>
                      </>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {/* ---------- Связи ---------- */}
      <LinksCard projectId={id} tasks={tasks} links={links} onChanged={afterChange} />
    </section>
  )
}