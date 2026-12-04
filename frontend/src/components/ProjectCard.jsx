import { Link } from 'react-router'
import { formatDate, plural } from '../lib/format'

const STAMPS = {
  ok: { text: 'успею ✓', cls: 'text-ok border-ok' },
  risk: { text: 'не успею', cls: 'text-danger border-danger' },
  none: { text: 'нет плана', cls: 'text-muted border-line' },
}

const toDay = (iso) => Date.parse(iso) / 86400000

// Полоски мини-диаграммы из элементов последнего плана
function miniBars(plan) {
  if (!plan?.items?.length) return null
  const first = Math.min(...plan.items.map((i) => toDay(i.start_date)))
  const last = Math.max(...plan.items.map((i) => toDay(i.end_date)))
  return {
    span: last - first + 1,
    bars: plan.items.map((i) => ({
      key: i.task_id,
      start: toDay(i.start_date) - first + 1,
      length: toDay(i.end_date) - toDay(i.start_date) + 1,
      color: i.is_late ? 'bg-late' : i.is_critical ? 'bg-crit' : 'bg-muted/40',
    })),
  }
}

export default function ProjectCard({ project, status }) {
  const stamp = STAMPS[status]
  const mini = miniBars(project.plan)
  const meta = [
    project.plan ? `Финиш ${formatDate(project.plan.finish_date)}` : 'План ещё не построен',
    project.deadline && `срок ${formatDate(project.deadline)}`,
    project.plan && project.plan.strategy.toUpperCase(),
  ].filter(Boolean).join(' · ')

  return (
    <Link
      to={`/projects/${project.id}`}
      className={`bg-surface border-[1.5px] rounded-3xl p-6 flex flex-col gap-4 transition hover:-translate-y-1 hover:shadow-[6px_6px_0_var(--crit)] ${
        status === 'risk' ? 'border-danger' : 'border-line'
      }`}
    >
      <div className="flex justify-between items-start gap-3">
        <h2 className="font-display font-bold text-lg leading-snug">{project.title}</h2>
        <span className={`shrink-0 font-display font-bold text-[11px] uppercase border-2 rounded-lg px-2 py-1 -rotate-3 ${stamp.cls}`}>
          {stamp.text}
        </span>
      </div>
      <p className="text-sm text-muted">{meta}</p>

      {mini ? (
        <div className="bg-surface-2 rounded-xl p-3 flex flex-col gap-1.5">
          {mini.bars.map((b) => (
            <div key={b.key} className="grid h-2" style={{ gridTemplateColumns: `repeat(${mini.span}, minmax(0, 1fr))` }}>
              <div className={`rounded ${b.color}`} style={{ gridColumn: `${b.start} / span ${b.length}` }} />
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-surface-2 rounded-xl p-3 text-sm text-muted">Добавь задачи и нажми «Составить план»</div>
      )}

      <div className="flex justify-between text-sm mt-auto">
        <span className="text-muted">
          {project.taskCount} {plural(project.taskCount, ['задача', 'задачи', 'задач'])} · {project.totalHours} ч
        </span>
        <span className="font-semibold">Открыть →</span>
      </div>
    </Link>
  )
}