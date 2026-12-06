import { useState } from 'react'
import { api } from '../api'

// Свой вид выпадающего списка: иначе Safari на iPhone рисует его тоньше и по-своему
function TaskSelect({ label, placeholder, value, onChange, tasks }) {
  return (
    <div className="relative min-w-0 w-full sm:flex-1">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full appearance-none rounded-xl border border-line bg-bg pl-3 pr-10 focus:border-crit focus:outline-none"
      >
        <option value="">{placeholder}</option>
        {tasks.map((t) => (
          <option key={t.id} value={t.id}>{t.title}</option>
        ))}
      </select>
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
      >
        <path d="M6 9l6 6 6-6" />
      </svg>
    </div>
  )
}

export default function LinksCard({ projectId, tasks, links, onChanged }) {
  const [before, setBefore] = useState('')
  const [after, setAfter] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const titles = Object.fromEntries(tasks.map((t) => [t.id, t.title]))

  // Сервер описывает цикл номерами задач — подставляем названия
  const humanize = (message) =>
    message.startsWith('Связь создаст цикл')
      ? message.replace(/\d+/g, (n) => `«${titles[n] ?? n}»`)
      : message

  async function addLink(e) {
    e.preventDefault()
    setError('')
    if (!before || !after) return setError('Выбери обе задачи')
    if (before === after) return setError('Задача не может зависеть от самой себя')

    setBusy(true)
    try {
      await api(`/api/projects/${projectId}/links`, {
        method: 'POST',
        body: { predecessor_id: Number(before), successor_id: Number(after) },
      })
      setBefore('')
      setAfter('')
      onChanged()
    } catch (err) {
      setError(humanize(err.message))
    } finally {
      setBusy(false)
    }
  }

  async function removeLink(linkId) {
    setError('')
    try {
      await api(`/api/links/${linkId}`, { method: 'DELETE' })
      onChanged()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="bg-surface border-[1.5px] border-line rounded-3xl p-6 flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="font-display font-bold text-xl">Связи</h2>
        <p className="text-sm text-muted">Что нужно сделать раньше чего. Замкнутый круг алгоритм создать не даст.</p>
      </div>

      {links.length === 0 ? (
        <p className="text-sm text-muted">Связей пока нет — задачи считаются независимыми.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {links.map((link) => (
            <li key={link.id} className="flex items-center justify-between gap-3 bg-surface-2 rounded-xl pl-4 pr-1 py-1">
              <span className="text-sm py-2">
                <span className="font-semibold">{titles[link.predecessor_id]}</span>
                <span className="text-muted"> → потом → </span>
                <span className="font-semibold">{titles[link.successor_id]}</span>
              </span>
              <button
                onClick={() => removeLink(link.id)}
                aria-label="Удалить связь"
                className="w-10 h-10 shrink-0 rounded-lg text-muted hover:text-danger flex items-center justify-center"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}

      <form noValidate onSubmit={addLink} className="flex flex-col sm:flex-row sm:items-center gap-3">
        <TaskSelect label="Задача, которая идёт сначала" placeholder="Сначала…" value={before} onChange={setBefore} tasks={tasks} />
        <span className="text-sm text-muted text-center">→ потом →</span>
        <TaskSelect label="Задача, которая идёт потом" placeholder="Потом…" value={after} onChange={setAfter} tasks={tasks} />
        <button type="submit" disabled={busy || tasks.length < 2} className="h-11 px-5 rounded-xl bg-lime text-ink font-bold disabled:opacity-50">
          Добавить
        </button>
      </form>

      {error && <p role="alert" className="text-sm text-danger border border-danger rounded-xl px-4 py-3">{error}</p>}
    </div>
  )
}