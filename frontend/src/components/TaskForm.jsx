import { useState } from 'react'
import { api } from '../api'
import DatePicker from './DatePicker'

const inputClass = 'w-full h-11 rounded-xl border bg-bg px-4 placeholder:text-muted focus:outline-none'

function FieldError({ children }) {
  if (!children) return null
  return <span role="alert" className="text-danger text-xs font-medium">{children}</span>
}

export default function TaskForm({ projectId, onSaved, onCancel }) {
  const [title, setTitle] = useState('')
  const [hours, setHours] = useState('')
  const [priority, setPriority] = useState(3)
  const [deadline, setDeadline] = useState('')
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    const next = {}
    const h = Number(hours)
    if (!title.trim()) next.title = 'Как называется задача?'
    if (!Number.isInteger(h) || h < 1 || h > 1000) next.hours = 'Целое число часов от 1 до 1000'
    setErrors(next)
    if (Object.keys(next).length) return

    setBusy(true)
    try {
      await api(`/api/projects/${projectId}/tasks`, {
        method: 'POST',
        body: { title: title.trim(), duration_hours: h, priority, ...(deadline && { deadline }) },
      })
      onSaved()
    } catch (err) {
      setErrors({ form: err.message })
      setBusy(false)
    }
  }

  const border = (field) => (errors[field] ? 'border-danger' : 'border-line focus:border-crit')

  return (
    <form noValidate onSubmit={handleSubmit} className="bg-surface border-[1.5px] border-crit rounded-3xl p-6 grid gap-4 sm:grid-cols-2">
      <h2 className="font-display font-bold text-lg sm:col-span-2">Новая задача</h2>

      <label className="flex flex-col gap-2 text-sm font-medium sm:col-span-2">
        Название
        <input
          autoFocus
          maxLength={200}
          value={title}
          placeholder="Например, Сбор требований"
          onChange={(e) => setTitle(e.target.value)}
          className={`${inputClass} ${border('title')}`}
        />
        <FieldError>{errors.title}</FieldError>
      </label>

      <label className="flex flex-col gap-2 text-sm font-medium">
        Сколько часов
        <input
          type="number"
          inputMode="numeric"
          min={1}
          value={hours}
          placeholder="4"
          onChange={(e) => setHours(e.target.value)}
          className={`${inputClass} ${border('hours')}`}
        />
        <FieldError>{errors.hours}</FieldError>
      </label>

      <div className="flex flex-col gap-2 text-sm font-medium">
        <span>Дедлайн (необязательно)</span>
        <DatePicker value={deadline} onChange={setDeadline} />
      </div>

      <div className="flex flex-col gap-2 text-sm font-medium sm:col-span-2">
        <span>Приоритет</span>
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPriority(p)}
              aria-pressed={priority === p}
              className={`w-11 h-11 rounded-xl border font-bold ${
                priority === p ? 'bg-fg text-bg border-fg' : 'border-line hover:border-crit'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
        <span className="text-xs text-muted">1 — можно отложить, 5 — самое важное</span>
      </div>

      <FieldError>{errors.form}</FieldError>

      <div className="flex gap-3 sm:col-span-2">
        <button type="submit" disabled={busy} className="flex-1 h-11 rounded-xl bg-lime text-ink font-bold disabled:opacity-60">
          {busy ? 'Сохраняем…' : 'Добавить задачу'}
        </button>
        <button type="button" onClick={onCancel} className="h-11 px-4 rounded-xl border border-line">Отмена</button>
      </div>
    </form>
  )
}