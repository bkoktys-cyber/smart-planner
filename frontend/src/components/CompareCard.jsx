import { useEffect, useState } from 'react'
import { api } from '../api'
import { formatDate, plural } from '../lib/format'

const NAMES = { edf: 'EDF', priority: 'Priority' }

export default function CompareCard({ projectId, tasks, links, current, onApply, busy, className = '' }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  // Пересчитываем при любом изменении задач или связей
  useEffect(() => {
    let cancelled = false
    api(`/api/projects/${projectId}/compare-strategies`)
      .then((d) => {
        if (!cancelled) {
          setData(d)
          setError('')
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e.message)
      })
    return () => {
      cancelled = true
    }
  }, [projectId, tasks, links])

  return (
    <div className={`bg-surface border-[1.5px] border-line rounded-3xl p-6 flex flex-col gap-4 ${className}`}>
      <div className="flex flex-col gap-1">
        <h2 className="font-display font-bold text-xl">Сравнение стратегий</h2>
        <p className="text-sm text-muted">Алгоритм строит план обеими стратегиями и выбирает лучший.</p>
      </div>

      {error && <p className="text-sm text-danger">{error}</p>}
      {!data && !error && <p className="text-sm text-muted">Считаем…</p>}

      {data?.results.map((r) => {
        const best = r.strategy === data.recommended
        let status = 'успевает ✓'
        let tone = 'text-ok'
        if (!r.is_feasible) {
          tone = 'text-danger'
          status =
            r.late_tasks > 0
              ? `${r.late_tasks} ${plural(r.late_tasks, ['опоздание', 'опоздания', 'опозданий'])}`
              : 'не успевает к сроку проекта'
        }

        return (
          <div key={r.strategy} className={`rounded-2xl border-[1.5px] p-4 flex flex-col gap-3 ${best ? 'border-crit' : 'border-line'}`}>
            <div className="flex items-center justify-between gap-3">
              <span className="font-display font-bold text-lg">{NAMES[r.strategy] ?? r.strategy}</span>
              {best && (
                <span className="text-xs font-bold uppercase bg-crit text-crit-text rounded-full px-3 py-1">рекомендуем</span>
              )}
            </div>
            <div className="flex justify-between gap-3 text-sm">
              <span className="text-muted">Финиш {formatDate(r.finish_date)}</span>
              <span title={r.warnings.join('\n')} className={`font-semibold ${tone}`}>{status}</span>
            </div>
            {r.strategy === current ? (
              <span className="text-xs text-muted">Сейчас в плане</span>
            ) : (
              <button
                onClick={() => onApply(r.strategy)}
                disabled={busy}
                className={`h-10 rounded-xl text-sm font-bold disabled:opacity-50 ${
                  best ? 'bg-lime text-ink' : 'border-[1.5px] border-line hover:border-crit'
                }`}
              >
                Применить {NAMES[r.strategy] ?? r.strategy}
              </button>
            )}
          </div>
        )
      })}

      <p className="text-xs text-muted">
        Правило выбора: сначала выполнимый план, затем меньше опозданий, затем более ранний финиш.
      </p>
    </div>
  )
}