import { useState } from 'react'
import { useNavigate } from 'react-router'
import { api } from '../api'
import { plural } from '../lib/format'
import DatePicker from './DatePicker'
import Modal from './Modal'

export default function ProjectSettings({ project, tasksCount, onSaved, onClose }) {
  const navigate = useNavigate()
  const [title, setTitle] = useState(project.title)
  const [deadline, setDeadline] = useState(project.deadline ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)

  async function save(e) {
    e.preventDefault()
    if (!title.trim()) return setError('Придумай название проекту')

    // Как в форме задачи: отправляем только то, что изменилось
    const data = { title: title.trim(), deadline: deadline || null }
    const changes = Object.fromEntries(
      Object.entries(data).filter(([key, value]) => value !== (project[key] ?? null)),
    )
    if (Object.keys(changes).length === 0) return onClose()

    setBusy(true)
    setError('')
    try {
      await api(`/api/projects/${project.id}`, { method: 'PATCH', body: changes })
      onSaved(changes)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  async function remove() {
    setBusy(true)
    setError('')
    try {
      await api(`/api/projects/${project.id}`, { method: 'DELETE' })
      // replace — чтобы кнопка «Назад» не вела на удалённый проект
      navigate('/projects', { replace: true })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal title="Настройки проекта" onClose={onClose}>
      <form noValidate onSubmit={save} className="flex flex-col gap-4">
        <label className="flex flex-col gap-2 text-sm font-medium">
          Название
          <input
            value={title}
            maxLength={200}
            onChange={(e) => setTitle(e.target.value)}
            className="h-11 rounded-xl border border-line bg-bg px-4 focus:border-crit focus:outline-none"
          />
        </label>

        <div className="flex flex-col gap-2 text-sm font-medium">
          <span>Срок проекта (необязательно)</span>
          <DatePicker value={deadline} onChange={setDeadline} />
        </div>

        {error && <p role="alert" className="text-danger text-sm">{error}</p>}

        <div className="flex gap-3">
          <button type="submit" disabled={busy} className="flex-1 h-11 rounded-xl bg-lime text-ink font-bold disabled:opacity-60">
            Сохранить
          </button>
          <button type="button" onClick={onClose} className="h-11 px-4 rounded-xl border border-line">
            Отмена
          </button>
        </div>
      </form>

      {/* ---------- Опасная зона ---------- */}
      <div className="border-t border-line pt-5 flex flex-wrap items-center justify-between gap-3">
        {confirming ? (
          <>
            <span className="text-sm">
              Удалить «{project.title}»
              {tasksCount > 0 && ` и ${tasksCount} ${plural(tasksCount, ['задачу', 'задачи', 'задач'])}`}? Это нельзя отменить.
            </span>
            <div className="flex gap-2">
              <button onClick={remove} disabled={busy} className="h-10 px-4 rounded-xl bg-danger text-bg font-semibold disabled:opacity-60">
                Да, удалить
              </button>
              <button onClick={() => setConfirming(false)} className="h-10 px-4 rounded-xl border border-line">
                Нет
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-col">
              <span className="text-sm font-semibold">Удалить проект</span>
              <span className="text-sm text-muted">Вместе с задачами, связями и всеми планами.</span>
            </div>
            <button
              onClick={() => setConfirming(true)}
              className="h-10 px-4 rounded-xl border-[1.5px] border-danger text-danger font-semibold hover:bg-danger hover:text-bg"
            >
              Удалить проект
            </button>
          </>
        )}
      </div>
    </Modal>
  )
}