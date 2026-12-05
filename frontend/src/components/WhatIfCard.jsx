import { useEffect, useState } from 'react'
import { api } from '../api'
import { formatDate } from '../lib/format'

const MAX_DELAY = 24 // часов на ползунке

// Короткий вывод по ответу сервера
function verdictOf(result, changes) {
  if (changes.length === 0) {
    return { text: 'Ничего не сдвинется — задержка помещается в свободное время рабочего дня.', tone: 'text-ok' }
  }
  const finish =
    result.finish_shift_days === 0
      ? `Финиш не сдвинется — ${formatDate(result.new_finish_date)}`
      : `Финиш ${formatDate(result.old_finish_date)} → ${formatDate(result.new_finish_date)}`

  if (result.was_feasible && !result.is_feasible) return { text: `${finish} · план станет невыполнимым`, tone: 'text-danger' }
  if (!result.is_feasible) return { text: `${finish} · опоздания были и раньше`, tone: 'text-danger' }
  return { text: `${finish} · всё ещё успеваем`, tone: 'text-ok' }
}

export default function WhatIfCard({ projectId, tasks, strategy, className = '' }) {
  const [taskId, setTaskId] = useState(tasks[0]?.id ?? null)
  const [delay, setDelay] = useState(0)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Если выбранную задачу удалили — берём первую
  const selected = tasks.find((t) => t.id === taskId) ?? tasks[0]

  useEffect(() => {
    if (!selected || delay === 0) return
    let cancelled = false

    // Ждём 300 мс после последнего движения ползунка, чтобы не дёргать сервер на каждый шаг
    const timer = setTimeout(async () => {
      setLoading(true)
      try {
        const r = await api(`/api/projects/${projectId}/what-if`, {
          method: 'POST',
          body: { task_id: selected.id, delay_hours: delay, strategy },
        })
        if (!cancelled) {
          setResult(r)
          setError('')
        }
      } catch (e) {
        if (!cancelled) setError(e.message)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }, 300)

    // Ползунок сдвинули снова — старый запрос нам больше не нужен
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [projectId, selected, delay, strategy])

  const shown = delay > 0 && result?.task_id === selected?.id ? result : null
  const changes = shown ? shown.changes.filter((c) => c.shift_days !== 0) : []

  let body
  if (delay > 0 && error) {
    body = <span className="text-sm text-danger">{error}</span>
  } else if (!shown) {
    body = <span className="text-sm text-muted">{delay === 0 ? 'Сдвинь ползунок — покажу, что изменится.' : 'Считаем…'}</span>
  } else {
    const verdict = verdictOf(shown, changes)
    body = (
      <>
        <span className={`text-sm font-semibold ${verdict.tone}`}>{verdict.text}</span>
        {changes.map((c) => (
          <div key={c.task_id} className="flex justify-between gap-3 text-sm">
            <span>{c.task_title}</span>
            <span className={c.is_late ? 'text-danger font-medium' : 'text-muted'}>
              {formatDate(c.old_end_date)} → {formatDate(c.new_end_date)}
              {c.is_late && ' · опоздает'}
            </span>
          </div>
        ))}
        {shown.new_warnings.map((w) => (
          <span key={w} className="text-xs text-danger">{w}</span>
        ))}
      </>
    )
  }

  return (
    <div className={`bg-surface border-[1.5px] border-line rounded-3xl p-6 flex flex-col gap-5 ${className}`}>
      <div className="flex flex-col gap-1">
        <h2 className="font-display font-bold text-xl">Что если задача задержится?</h2>
        <p className="text-sm text-muted">Алгоритм пересчитает план с задержкой. В базу ничего не сохраняется.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {tasks.map((t) => (
          <button
            key={t.id}
            onClick={() => setTaskId(t.id)}
            aria-pressed={selected?.id === t.id}
            className={`h-10 px-4 rounded-full border-[1.5px] text-sm font-semibold ${
              selected?.id === t.id ? 'bg-fg text-bg border-fg' : 'border-line hover:border-crit'
            }`}
          >
            {t.title}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex justify-between items-baseline gap-3">
          <label htmlFor="delay" className="text-sm font-semibold">Задержка: {selected?.title}</label>
          <span className="font-display font-bold text-xl">+{delay} ч</span>
        </div>
        <input
          id="delay"
          type="range"
          min={0}
          max={MAX_DELAY}
          step={1}
          value={delay}
          onChange={(e) => setDelay(Number(e.target.value))}
          className="w-full h-7 accent-crit"
        />
        <div className="flex justify-between text-xs text-muted">
          <span>0</span>
          <span>{MAX_DELAY} ч</span>
        </div>
      </div>

      <div className={`bg-surface-2 rounded-2xl p-4 flex flex-col gap-3 transition ${loading ? 'opacity-60' : ''}`}>
        {body}
      </div>
    </div>
  )
}