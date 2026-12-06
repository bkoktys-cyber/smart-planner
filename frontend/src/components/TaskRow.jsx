import { formatDate } from '../lib/format'

const iconButton = 'w-10 h-10 rounded-lg text-muted hover:text-fg hover:bg-surface-2 flex items-center justify-center'

// Состояние задачи одной строкой: готово / даты в плане / нет в плане
function statusOf(task, item, hasPlan) {
  if (task.status === 'done') return { text: 'готово ✓', cls: 'text-ok font-semibold' }
  if (item) {
    return {
      text: `${formatDate(item.start_date)} — ${formatDate(item.end_date)}${item.is_late ? ' · опоздает' : ''}`,
      cls: item.is_late ? 'text-danger font-medium' : 'font-medium',
    }
  }
  if (hasPlan) return { text: 'нет в плане', cls: 'text-muted' }
  return null
}

export default function TaskRow({
  task,
  item, // задача в плане (или null)
  hasPlan,
  after, // названия задач, после которых идёт эта
  blocked, // нельзя отметить: не сделаны задачи, которые идут до неё
  hint, // подсказка для кружка
  error, // объяснение, почему галочку поставить или снять нельзя
  confirming,
  onToggleDone,
  onEdit,
  onAskDelete,
  onCancelDelete,
  onDelete,
}) {
  const done = task.status === 'done'
  // обводка кружка — состояние задачи в плане
  let ring = 'border-line'
  if (item) ring = item.is_late ? 'border-late' : item.is_critical ? 'border-crit' : 'border-muted'
  const status = statusOf(task, item, hasPlan)

  let checkClass = `${ring} hover:border-ok`
  if (done) checkClass = 'bg-ok border-ok text-bg'
  else if (blocked) checkClass = 'border-dashed border-muted opacity-60'

  return (
    <li className="flex items-start gap-3 py-4 border-b border-line last:border-0">
      <button
        onClick={onToggleDone}
        aria-pressed={done}
        aria-label={done ? `Вернуть «${task.title}» в работу` : `Отметить «${task.title}» выполненной`}
        title={hint}
        className={`group mt-0.5 w-7 h-7 rounded-full shrink-0 border-2 flex items-center justify-center transition ${checkClass}`}
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={done ? '' : blocked ? 'hidden' : 'text-ok opacity-0 group-hover:opacity-100'}
        >
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </button>

      <div className="flex-1 min-w-0 flex flex-col">
        <span className={`font-semibold ${done ? 'line-through text-muted' : ''}`}>{task.title}</span>
        <span className="text-sm text-muted">
          {task.duration_hours} ч · приоритет {task.priority}
          {task.deadline && ` · срок ${formatDate(task.deadline)}`}
        </span>
        {after.length > 0 && <span className="text-xs text-muted">после: {after.join(', ')}</span>}
        {/* телефон: статус под названием */}
        {status && <span className={`sm:hidden mt-1 text-sm ${status.cls}`}>{status.text}</span>}
        {error && <span role="alert" className="mt-1 text-sm text-danger">{error}</span>}
      </div>

      {/* компьютер: статус справа */}
      {status && <span className={`hidden sm:block self-center text-sm whitespace-nowrap ${status.cls}`}>{status.text}</span>}

      <div className="flex items-center gap-1 self-center shrink-0">
        {confirming ? (
          <>
            <span className="text-sm mr-1">Удалить?</span>
            <button onClick={onDelete} className="h-9 px-3 rounded-lg bg-danger text-bg font-semibold">Да</button>
            <button onClick={onCancelDelete} className="h-9 px-3 rounded-lg border border-line">Нет</button>
          </>
        ) : (
          <>
            <button onClick={onEdit} aria-label={`Изменить «${task.title}»`} className={iconButton}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z" />
              </svg>
            </button>
            <button onClick={onAskDelete} aria-label={`Удалить «${task.title}»`} className={`${iconButton} hover:text-danger`}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
              </svg>
            </button>
          </>
        )}
      </div>
    </li>
  )
}