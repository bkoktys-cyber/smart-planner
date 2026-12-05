import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { api } from '../api'
import { plural } from '../lib/format'
import DatePicker from './DatePicker'

export default function ProjectSettings({ project, tasksCount, onSaved, onClose }) {
  const navigate = useNavigate()
  const dialogRef = useRef(null)
  const [title, setTitle] = useState(project.title)
  const [deadline, setDeadline] = useState(project.deadline ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)

  // Открываем как модальное окно: браузер сам затемнит фон,
  // не выпустит фокус наружу и закроет окно по Esc
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog.open) dialog.showModal()
  }, [])

  const close = () => dialogRef.current.close() // вызовет событие close → onClose

  // Клик по затемнённому фону (мимо окна) — тоже закрыть
  function handleBackdropClick(e) {
    if (e.target === dialogRef.current) close()
  }

  async function save(e) {
    e.preventDefault()
    if (!title.trim()) return setError('Придумай название проекту')

    // Как в форме задачи: отправляем только то, что изменилось
    const data = { title: title.trim(), deadline: deadline || null }
    const changes = Object.fromEntries(
      Object.entries(data).filter(([key, value]) => value !== (project[key] ?? null)),
    )
    if (Object.keys(changes).length === 0) return close()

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
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={handleBackdropClick}
      aria-labelledby="settings-title"
      className="m-auto w-[min(560px,calc(100%-2rem))] overflow-visible rounded-3xl border-[1.5px] border-line bg-surface p-0 text-fg backdrop:bg-black/60 backdrop:backdrop-blur-sm"
    >
      <div className="p-6 flex flex-col gap-6">
        <div className="flex items-center justify-between gap-4">
          <h2 id="settings-title" className="font-display font-bold text-xl">Настройки проекта</h2>
          <button
            type="button"
            onClick={close}
            aria-label="Закрыть"
            className="w-10 h-10 rounded-lg text-muted hover:text-fg hover:bg-surface-2 flex items-center justify-center"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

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
            <button type="button" onClick={close} className="h-11 px-4 rounded-xl border border-line">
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
      </div>
    </dialog>
  )
}