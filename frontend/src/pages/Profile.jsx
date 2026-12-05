import { useEffect, useState } from 'react'
import { api } from '../api'
import { useAuth } from '../auth'
import { plural } from '../lib/format'

const ROLE_NAMES = { admin: 'администратор', user: 'пользователь' }

export default function Profile() {
  const { user, setUser } = useAuth()
  const [name, setName] = useState(user.name)
  const [hours, setHours] = useState(user.work_hours_per_day)
  const [projectsCount, setProjectsCount] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  // Сколько у меня проектов — берём из обычного списка проектов
  useEffect(() => {
    api('/api/projects')
      .then((list) => setProjectsCount(list.length))
      .catch(() => {}) // не получилось — просто не покажем число
  }, [])

  async function save(e) {
    e.preventDefault()
    setMessage('')
    setError('')
    if (!name.trim()) return setError('Как тебя зовут?')

    // Отправляем только изменённое
    const changes = {}
    if (name.trim() !== user.name) changes.name = name.trim()
    if (hours !== user.work_hours_per_day) changes.work_hours_per_day = hours
    if (Object.keys(changes).length === 0) return setMessage('Ничего не изменилось')

    setBusy(true)
    try {
      const updated = await api('/api/auth/me', { method: 'PATCH', body: changes })
      setUser(updated) // шапка и остальные страницы сразу видят новые данные
      setMessage(
        'work_hours_per_day' in changes
          ? 'Сохранено ✓ Перестрой планы проектов, чтобы учесть новые часы.'
          : 'Сохранено ✓',
      )
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="py-10 flex flex-col gap-8 max-w-2xl">
      <h1 className="font-display font-extrabold text-4xl sm:text-5xl tracking-tight">Профиль</h1>

      <div className="bg-surface border-[1.5px] border-line rounded-3xl p-6 flex items-center gap-5">
        <span className="w-16 h-16 shrink-0 rounded-full bg-lime text-ink font-display font-extrabold text-2xl flex items-center justify-center">
          {user.name.charAt(0).toUpperCase()}
        </span>
        <div className="flex flex-col gap-1 min-w-0">
          <span className="font-display font-bold text-xl truncate">{user.name}</span>
          <span className="text-sm text-muted truncate">{user.email}</span>
          <span className="text-sm text-muted">
            Роль:{' '}
            <span className={`font-semibold ${user.role === 'admin' ? 'text-ok' : 'text-fg'}`}>
              {ROLE_NAMES[user.role] ?? user.role}
            </span>
            {projectsCount !== null && ` · ${projectsCount} ${plural(projectsCount, ['проект', 'проекта', 'проектов'])}`}
            {' · '}с нами с {new Date(user.created_at).toLocaleDateString('ru-RU')}
          </span>
        </div>
      </div>

      <form noValidate onSubmit={save} className="bg-surface border-[1.5px] border-line rounded-3xl p-6 flex flex-col gap-6">
        <label className="flex flex-col gap-2 text-sm font-medium">
          Имя
          <input
            value={name}
            maxLength={100}
            onChange={(e) => setName(e.target.value)}
            className="h-11 rounded-xl border border-line bg-bg px-4 focus:border-crit focus:outline-none"
          />
        </label>

        <div className="flex flex-col gap-2">
          <div className="flex justify-between items-baseline gap-3">
            <label htmlFor="hours" className="text-sm font-medium">Часов работы в день</label>
            <span className="font-display font-bold text-2xl">{hours} ч</span>
          </div>
          <input
            id="hours"
            type="range"
            min={1}
            max={12}
            step={1}
            value={hours}
            onChange={(e) => setHours(Number(e.target.value))}
            className="w-full h-7 accent-crit"
          />
          <p className="text-sm text-muted">
            Столько часов в день алгоритм кладёт в план — это {hours * 5} ч за рабочую неделю. Выходные не считаются.
          </p>
        </div>

        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        {message && <p className="text-sm text-ok">{message}</p>}

        <button type="submit" disabled={busy} className="self-start h-12 px-6 rounded-xl bg-lime text-ink font-bold disabled:opacity-60">
          {busy ? 'Сохраняем…' : 'Сохранить'}
        </button>
      </form>
    </section>
  )
}