import { useEffect, useState } from 'react'
import { api } from '../api'
import { formatDate, plural } from '../lib/format'

const MAX_DELAY = 24 // часов на ползунке

// Короткий вывод по ответу сервера
function verdictOf(result, changes) {
  if (changes.length === 0) {
    return { text: 'Ничего не сдвинется — задержки помещаются в свободное время рабочих дней.', tone: 'text-ok' }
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
  const active = tasks.filter((t) => t.status !== 'done')
  const [selectedId, setSelectedId] = useState(active[0]?.id ?? null)
  const [delays, setDelays] = useState({}) // сценарий: { id задачи: часы задержки }
  const [result, setResult] = useState(null) // { key, data } — ответ и сценарий, для которого он посчитан
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Если выбранную задачу выполнили или удалили — берём первую
  const selected = active.find((t) => t.id === selectedId) ?? active[0]
  const delay = delays[selected?.id] ?? 0

  // Сценарий для сервера: только ненулевые задержки невыполненных задач
  const scenario = active
    .filter((t) => delays[t.id] > 0)
    .map((t) => ({ task_id: t.id, delay_hours: delays[t.id] }))
  // Сценарий одной строкой: эффект перезапустится, только когда он реально поменялся
  const scenarioKey = JSON.stringify(scenario)
  const totalDelay = scenario.reduce((sum, d) => sum + d.delay_hours, 0)

  function changeDelay(value) {
    setDelays((prev) => ({ ...prev, [selected.id]: value }))
  }

  useEffect(() => {
    const items = JSON.parse(scenarioKey)
    if (items.length === 0) return
    let cancelled = false

    // Ждём 300 мс после последнего движения ползунка, чтобы не дёргать сервер на каждый шаг
    const timer = setTimeout(async () => {
      setLoading(true)
      try {
        const data = await api(`/api/projects/${projectId}/what-if`, {
          method: 'POST',
          body: { delays: items, strategy },
        })
        if (!cancelled) {
          setResult({ key: scenarioKey, data })
          setError('')
        }
      } catch (e) {
        if (!cancelled) setError(e.message)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }, 300)

    // Сценарий поменялся снова — старый запрос нам больше не нужен
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [projectId, scenarioKey, strategy, tasks])

  const shown = scenario.length > 0 ? result?.data : null
  const pending = scenario.length > 0 && (loading || result?.key !== scenarioKey) // ждём свежий ответ
  const changes = shown ? shown.changes.filter((c) => c.shift_days !== 0) : []

  let body
  if (scenario.length > 0 && error) {
    body = <span className="text-sm text-danger">{error}</span>
  } else if (!shown) {
    body = (
      <span className="text-sm text-muted">
        {scenario.length === 0
          ? 'Выбери задачу и сдвинь ползунок. Можно задержать несколько задач — посчитаю всё вместе.'
          : 'Считаем…'}
      </span>
    )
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
        <h2 className="font-display font-bold text-xl">Что если задачи задержатся?</h2>
        <p className="text-sm text-muted">Собери сценарий из задержек — алгоритм пересчитает план. В базу ничего не сохраняется.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {active.map((t) => {
          const isSelected = selected?.id === t.id
          return (
            <button
              key={t.id}
              onClick={() => setSelectedId(t.id)}
              aria-pressed={isSelected}
              className={`h-10 px-4 rounded-full border-[1.5px] text-sm font-semibold flex items-center gap-2 ${
                isSelected ? 'bg-fg text-bg border-fg' : 'border-line hover:border-crit'
              }`}
            >
              {t.title}
              {delays[t.id] > 0 && (
                <span className="text-xs font-bold bg-lime text-ink rounded-full px-2 py-0.5">+{delays[t.id]} ч</span>
              )}
            </button>
          )
        })}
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
          onChange={(e) => changeDelay(Number(e.target.value))}
          className="w-full h-7 accent-crit"
        />
        <div className="flex justify-between text-xs text-muted">
          <span>0</span>
          <span>{MAX_DELAY} ч</span>
        </div>
      </div>

      {scenario.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <span className="text-muted">
            В сценарии {scenario.length} {plural(scenario.length, ['задержка', 'задержки', 'задержек'])} · всего +{totalDelay} ч
          </span>
          <button onClick={() => setDelays({})} className="font-semibold hover:text-danger">
            Сбросить всё
          </button>
        </div>
      )}

      <div className={`bg-surface-2 rounded-2xl p-4 flex flex-col gap-3 transition ${pending ? 'opacity-60' : ''}`}>
        {body}
      </div>
    </div>
  )
}