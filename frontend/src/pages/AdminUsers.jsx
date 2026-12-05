import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api'
import { useAuth } from '../auth'
import { plural } from '../lib/format'

export default function AdminUsers() {
  const { user } = useAuth()
  const isAdmin = user.role === 'admin'
  const [users, setUsers] = useState(null)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(async () => {
    try {
      setUsers(await api('/api/users'))
    } catch (e) {
      setError(e.message)
    }
  }, [])

  useEffect(() => {
    if (isAdmin) load()
  }, [isAdmin, load])

  async function toggleRole(u) {
    setBusyId(u.id)
    setError('')
    try {
      await api(`/api/users/${u.id}/role`, {
        method: 'PATCH',
        body: { role: u.role === 'admin' ? 'user' : 'admin' },
      })
      await load()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusyId(null)
    }
  }

  // Ссылку видит только админ, но адрес можно ввести руками — поэтому проверяем и здесь.
  // Настоящая защита всё равно на сервере: без роли admin API ответит 403.
  if (!isAdmin) {
    return (
      <section className="py-16 flex flex-col items-start gap-4">
        <span className="font-display font-extrabold text-7xl text-muted">403</span>
        <h1 className="font-display font-bold text-2xl">Сюда можно только администратору</h1>
        <p className="text-muted">У твоего аккаунта роль «пользователь».</p>
        <Link to="/projects" className="h-12 px-5 rounded-xl bg-lime text-ink font-bold flex items-center">
          К моим проектам
        </Link>
      </section>
    )
  }

  const admins = users?.filter((u) => u.role === 'admin').length ?? 0

  return (
    <section className="py-10 flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-display font-extrabold text-4xl sm:text-5xl tracking-tight">Пользователи</h1>
        {users && (
          <p className="text-muted">
            {users.length} {plural(users.length, ['пользователь', 'пользователя', 'пользователей'])} · {admins}{' '}
            {plural(admins, ['админ', 'админа', 'админов'])}
          </p>
        )}
      </div>

      {error && <p role="alert" className="text-sm text-danger border border-danger rounded-xl px-4 py-3">{error}</p>}
      {!users && !error && <p className="text-muted">Загружаем…</p>}

      {users && (
        <ul className="bg-surface border-[1.5px] border-line rounded-3xl px-6 py-2 flex flex-col">
          {users.map((u) => {
            const isMe = u.id === user.id
            return (
              <li key={u.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4 border-b border-line last:border-0">
                <span className="w-10 h-10 shrink-0 rounded-full bg-surface-2 font-bold flex items-center justify-center">
                  {u.name.charAt(0).toUpperCase()}
                </span>
                <div className="flex flex-col min-w-0 flex-1 basis-48">
                  <span className="font-semibold truncate">
                    {u.name}
                    {isMe && <span className="text-muted font-normal"> · это ты</span>}
                  </span>
                  <span className="text-sm text-muted truncate">{u.email}</span>
                </div>
                <span
                  className={`text-xs font-bold uppercase rounded-full px-3 py-1 ${
                    u.role === 'admin' ? 'bg-crit text-crit-text' : 'border border-line text-muted'
                  }`}
                >
                  {u.role === 'admin' ? 'админ' : 'пользователь'}
                </span>
                <span className="text-sm text-muted">
                  {u.projects_count} {plural(u.projects_count, ['проект', 'проекта', 'проектов'])} · {u.work_hours_per_day} ч/день · с{' '}
                  {new Date(u.created_at).toLocaleDateString('ru-RU')}
                </span>
                {isMe ? (
                  <span className="text-sm text-muted sm:ml-auto">свою роль менять нельзя</span>
                ) : (
                  <button
                    onClick={() => toggleRole(u)}
                    disabled={busyId === u.id}
                    className="sm:ml-auto h-10 px-4 rounded-xl border-[1.5px] border-line text-sm font-semibold hover:border-crit disabled:opacity-50"
                  >
                    {u.role === 'admin' ? 'Сделать пользователем' : 'Сделать админом'}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}