import { useEffect, useState } from 'react'
import { api } from '../api'
import { plural } from '../lib/format'
import ProjectCard from '../components/ProjectCard'
import NewProjectForm from '../components/NewProjectForm'
import { ProjectsSkeleton } from '../components/Skeleton'
import ErrorState from '../components/ErrorState'

// К каждому проекту догружаем задачи и последний построенный план
async function loadDetails(project) {
  const [tasks, schedules] = await Promise.all([
    api(`/api/projects/${project.id}/tasks`),
    api(`/api/projects/${project.id}/schedules`),
  ])
  const plan = schedules.length ? await api(`/api/schedules/${schedules[0].id}`) : null
  return {
    ...project,
    taskCount: tasks.length,
    totalHours: tasks.reduce((sum, t) => sum + t.duration_hours, 0),
    plan,
  }
}

const statusOf = (p) => (!p.plan ? 'none' : p.plan.is_feasible ? 'ok' : 'risk')

const FILTERS = [
  ['all', 'Все'],
  ['ok', 'Успею'],
  ['risk', 'Есть риски'],
  ['none', 'Без плана'],
]

export default function Projects() {
  const [projects, setProjects] = useState(null)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    api('/api/projects')
      .then((list) => Promise.all(list.map(loadDetails)))
      .then(setProjects)
      .catch((e) => setError(e.message))
  }, [])

  if (error) return <ErrorState title="Не удалось загрузить проекты" text={error} to="/" action="На главную" />
  if (!projects) return <ProjectsSkeleton />

  const risky = projects.filter((p) => statusOf(p) === 'risk').length
  const visible = projects.filter((p) => filter === 'all' || statusOf(p) === filter)

  function handleCreated(project) {
    setProjects([...projects, { ...project, taskCount: 0, totalHours: 0, plan: null }])
    setCreating(false)
  }

  return (
    <section className="py-12 flex flex-col gap-6">
      <div className="flex flex-wrap justify-between items-end gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="font-display font-extrabold text-4xl sm:text-5xl tracking-tight">Мои проекты</h1>
          <p className="text-muted">
            {projects.length} {plural(projects.length, ['проект', 'проекта', 'проектов'])}
            {risky > 0 && ` · ${risky} ${plural(risky, ['требует', 'требуют', 'требуют'])} внимания`}
          </p>
        </div>
        <button onClick={() => setCreating(true)} className="h-12 px-5 rounded-xl bg-lime text-ink font-bold">
          + Новый проект
        </button>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map(([key, label]) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`shrink-0 h-10 px-4 rounded-full border text-sm font-semibold ${
              filter === key ? 'bg-fg text-bg border-fg' : 'border-line text-fg'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {creating && <NewProjectForm onCreated={handleCreated} onCancel={() => setCreating(false)} />}
        {visible.map((p) => (
          <ProjectCard key={p.id} project={p} status={statusOf(p)} />
        ))}
        {!creating && projects.length === 0 && (
          <button
            onClick={() => setCreating(true)}
            className="border-[1.5px] border-dashed border-line rounded-3xl p-8 min-h-60 flex flex-col items-center justify-center gap-2 text-muted"
          >
            <span className="text-3xl">+</span>
            <span className="font-semibold">Создай первый проект</span>
            <span className="text-sm">Добавь задачи — план соберётся сам</span>
          </button>
        )}
      </div>
    </section>
  )
}