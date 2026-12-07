import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../api'
import { formatDate, plural } from '../lib/format'
import TaskForm from '../components/TaskForm'
import TaskRow from '../components/TaskRow'
import LinksCard from '../components/LinksCard'
import GanttChart from '../components/GanttChart'
import WhatIfCard from '../components/WhatIfCard'
import CompareCard from '../components/CompareCard'
import ProjectSettings from '../components/ProjectSettings'
import ErrorState from '../components/ErrorState'
import Modal from '../components/Modal'
import { ProjectPageSkeleton } from '../components/Skeleton'


const STAMPS = {
  ok: { text: 'успею ✓', cls: 'text-ok border-ok' },
  risk: { text: 'не успею', cls: 'text-danger border-danger' },
  none: { text: 'нет плана', cls: 'text-muted border-line' },
  done: { text: 'всё готово', cls: 'text-ok border-ok' },
}

const STRATEGIES = [
  ['edf', 'EDF', 'Сначала то, что горит: задачи с ближайшим сроком'],
  ['priority', 'Priority', 'Сначала то, что важно: задачи с высоким приоритетом'],
]

function formatDateTime(iso) {
  return new Date(iso).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

const quoted = (list) => list.map((t) => `«${t.title}»`).join(', ')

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
  const [rowError, setRowError] = useState(null) // { taskId, message } — ошибка у конкретной задачи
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

  // Связи и галочки: какие задачи до этой ещё не сделаны, какие после неё уже сделаны
  const taskById = (taskId) => tasks.find((t) => t.id === taskId)
  const unfinishedBefore = (taskId) =>
    links
      .filter((l) => l.successor_id === taskId)
      .map((l) => taskById(l.predecessor_id))
      .filter((t) => t && t.status !== 'done')
  const finishedAfter = (taskId) =>
    links
      .filter((l) => l.predecessor_id === taskId)
      .map((l) => taskById(l.successor_id))
      .filter((t) => t && t.status === 'done')

  // Галочка «сделано»: done ↔ todo. Те же правила, что на сервере, — проверяем сразу, без запроса
  async function toggleDone(task) {
    setRowError(null)
    const done = task.status === 'done'
    const blockers = done ? finishedAfter(task.id) : unfinishedBefore(task.id)
    if (blockers.length > 0) {
      const message = done ? `Сначала верни в работу: ${quoted(blockers)}` : `Сначала заверши: ${quoted(blockers)}`
      return setRowError({ taskId: task.id, message })
    }
    try {
      await api(`/api/tasks/${task.id}`, { method: 'PATCH', body: { status: done ? 'todo' : 'done' } })
      afterChange()
    } catch (e) {
      setRowError({ taskId: task.id, message: e.message })
    }
  }

  async function deleteTask(taskId) {
    setRowError(null)
    try {
      await api(`/api/tasks/${taskId}`, { method: 'DELETE' })
      setConfirmId(null)
      afterChange()
    } catch (e) {
      setRowError({ taskId, message: e.message })
    }
  }

  if (error) {
    return (
      <ErrorState
        code={error.includes('не найден') ? '404' : undefined}
        title={error}
        text="Возможно, проект удалили или ссылка ведёт на чужой проект."
      />
    )
  }
  if (!project) return <ProjectPageSkeleton />

  const titles = Object.fromEntries(tasks.map((t) => [t.id, t.title]))
  const activeTasks = tasks.filter((t) => t.status !== 'done')
  const doneCount = tasks.length - activeTasks.length
  const allDone = tasks.length > 0 && activeTasks.length === 0

  const planByTask = Object.fromEntries((plan?.items ?? []).map((i) => [i.task_id, i]))
  const missingInPlan = Boolean(plan) && activeTasks.some((t) => !planByTask[t.id]) // новая задача или сняли галочку
  const doneInPlan = Boolean(plan) && tasks.some((t) => t.status === 'done' && planByTask[t.id]) // поставили галочку
  const stale = Boolean(plan) && !allDone && (changed || missingInPlan || doneInPlan)

  let status = !plan ? 'none' : plan.is_feasible ? 'ok' : 'risk'
  if (allDone) status = 'done'
  const stamp = STAMPS[status]

  const remainingHours = activeTasks.reduce((sum, t) => sum + t.duration_hours, 0)
  const meta = [
    project.deadline && `Срок ${formatDate(project.deadline)}`,
    `${tasks.length} ${plural(tasks.length, ['задача', 'задачи', 'задач'])}`,
    doneCount > 0 && `${doneCount} сделано`,
    doneCount > 0 ? `осталось ${remainingHours} ч` : `${remainingHours} ч`,
    plan && !allDone && `финиш ${formatDate(plan.finish_date)}`,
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

      {/* ---------- Модальные окна ---------- */}
      {adding && (
        <Modal title="Новая задача" onClose={() => setAdding(false)}>
          <TaskForm
            projectId={id}
            framed={false}
            onCancel={() => setAdding(false)}
            onSaved={() => {
              setAdding(false)
              afterChange()
            }}
          />
        </Modal>
      )}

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
            <button onClick={() => buildPlan()} disabled={building || activeTasks.length === 0} className="h-12 px-5 rounded-xl bg-lime text-ink font-bold disabled:opacity-50">
              {building ? 'Считаем…' : plan ? 'Перестроить план' : 'Составить план'}
            </button>
          </div>
        </div>

        <p className="text-sm text-muted -mt-2">{STRATEGIES.find(([key]) => key === strategy)[2]}.</p>

        {allDone ? (
          <div className="rounded-2xl bg-surface-2 px-5 py-6 flex flex-col gap-1">
            <span className="font-display font-bold text-lg">Все задачи выполнены 🎉</span>
            <span className="text-sm text-muted">
              Планировать нечего. Сними галочку с задачи или добавь новую — и план снова можно будет построить.
            </span>
          </div>
        ) : (
          <>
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

            {!plan && activeTasks.length > 0 && (
              <p className="text-sm text-muted">Нажми «Составить план» — алгоритм разложит задачи по рабочим дням и найдёт критический путь.</p>
            )}
          </>
        )}
      </div>

      {/* ---------- «Что если» и сравнение стратегий ---------- */}
      {activeTasks.length > 0 && (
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

      {/* ---------- Задачи ---------- */}
      <div className="bg-surface border-[1.5px] border-line rounded-3xl p-6 flex flex-col gap-2">
        <h2 className="font-display font-bold text-xl mb-2">Задачи</h2>

        {tasks.length === 0 ? (
          <p className="text-muted py-6">Пока нет задач. Нажми «+ Задача» — например, «Сбор требований» на 4 часа.</p>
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

              const done = t.status === 'done'
              const before = done ? [] : unfinishedBefore(t.id)
              const blocked = before.length > 0
              let hint = done ? 'Вернуть в работу' : 'Отметить выполненной'
              if (blocked) hint = `Сначала заверши: ${quoted(before)}`

              return (
                <TaskRow
                  key={t.id}
                  task={t}
                  item={done ? null : planByTask[t.id]}
                  hasPlan={Boolean(plan)}
                  after={links.filter((l) => l.successor_id === t.id).map((l) => titles[l.predecessor_id])}
                  blocked={blocked}
                  hint={hint}
                  error={rowError?.taskId === t.id ? rowError.message : ''}
                  confirming={confirmId === t.id}
                  onToggleDone={() => toggleDone(t)}
                  onEdit={() => setEditingId(t.id)}
                  onAskDelete={() => setConfirmId(t.id)}
                  onCancelDelete={() => setConfirmId(null)}
                  onDelete={() => deleteTask(t.id)}
                />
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