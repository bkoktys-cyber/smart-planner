import { useState } from 'react'
import { api } from '../api'
import DatePicker from './DatePicker'

function FieldError({ children }) {
  return (
    <span role="alert" className="text-danger text-xs font-medium flex items-center gap-1.5">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="10" />
        <path d="M12 7v6M12 17h.01" />
      </svg>
      {children}
    </span>
  )
}

export default function NewProjectForm({ onCreated, onCancel }) {
  const [title, setTitle] = useState('')
  const [deadline, setDeadline] = useState('')
  const [titleError, setTitleError] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (!title.trim()) {
      setTitleError('Придумай название проекту')
      return
    }
    setBusy(true)
    try {
      const project = await api('/api/projects', {
        method: 'POST',
        body: { title: title.trim(), ...(deadline && { deadline }) },
      })
      onCreated(project)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    // noValidate — отключаем встроенные подсказки браузера, проверяем сами
    <form noValidate onSubmit={handleSubmit} className="bg-surface border-[1.5px] border-crit rounded-3xl p-6 flex flex-col gap-4">
      <h2 className="font-display font-bold text-lg">Новый проект</h2>

      <div className="flex flex-col gap-2 text-sm font-medium">
        <label htmlFor="project-title">Название</label>
        <input
          id="project-title"
          autoFocus
          maxLength={200}
          value={title}
          placeholder="Например, Курсовой проект"
          aria-invalid={Boolean(titleError)}
          onChange={(e) => {
            setTitle(e.target.value)
            setTitleError('')
          }}
          className={`w-full h-11 rounded-xl border bg-bg px-4 placeholder:text-muted focus:outline-none ${
            titleError ? 'border-danger' : 'border-line focus:border-crit'
          }`}
        />
        {titleError && <FieldError>{titleError}</FieldError>}
      </div>

      <div className="flex flex-col gap-2 text-sm font-medium">
        <span>Дедлайн (необязательно)</span>
        <DatePicker value={deadline} onChange={setDeadline} />
      </div>

      {error && <FieldError>{error}</FieldError>}

      <div className="flex gap-3 mt-auto">
        <button type="submit" disabled={busy} className="flex-1 h-11 rounded-xl bg-lime text-ink font-bold disabled:opacity-60">
          {busy ? 'Создаём…' : 'Создать'}
        </button>
        <button type="button" onClick={onCancel} className="h-11 px-4 rounded-xl border border-line">
          Отмена
        </button>
      </div>
    </form>
  )
}