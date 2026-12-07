// «Скелетоны» — серые заглушки в форме будущего содержимого, пока данные грузятся.
// motion-safe: «дыхание» включается, только если в настройках системы не просили уменьшить анимацию
const BONE = 'bg-surface-2 rounded-lg motion-safe:animate-pulse'

export function Bone({ className = '' }) {
  return <div className={`${BONE} ${className}`} aria-hidden="true" />
}

function ProjectCardSkeleton() {
  return (
    <div className="bg-surface border-[1.5px] border-line rounded-3xl p-6 flex flex-col gap-5">
      <div className="flex justify-between items-start gap-4">
        <Bone className="h-6 w-48 max-w-[60%]" />
        <Bone className="h-8 w-24 rounded-xl" />
      </div>
      <Bone className="h-4 w-56 max-w-full" />
      <Bone className="h-24 w-full rounded-2xl" />
      <div className="flex justify-between">
        <Bone className="h-4 w-28" />
        <Bone className="h-4 w-20" />
      </div>
    </div>
  )
}

// «Мои проекты»: заголовок, кнопка, фильтры и четыре карточки
export function ProjectsSkeleton() {
  return (
    <section className="py-10 flex flex-col gap-8" aria-busy="true" aria-label="Загружаем проекты">
      <div className="flex flex-wrap justify-between items-end gap-5">
        <div className="flex flex-col gap-3">
          <Bone className="h-12 sm:h-14 w-72 max-w-full" />
          <Bone className="h-5 w-24" />
        </div>
        <Bone className="h-12 w-44 rounded-xl" />
      </div>
      <div className="flex flex-wrap gap-2">
        {['w-16', 'w-20', 'w-28', 'w-24'].map((w) => (
          <Bone key={w} className={`h-10 rounded-full ${w}`} />
        ))}
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <ProjectCardSkeleton key={i} />
        ))}
      </div>
    </section>
  )
}

// Страница проекта: шапка и карточка плана с полосками «как на диаграмме»
export function ProjectPageSkeleton() {
  return (
    <section className="py-10 flex flex-col gap-8" aria-busy="true" aria-label="Загружаем проект">
      <div className="flex flex-wrap justify-between items-end gap-5">
        <div className="flex flex-col gap-3">
          <Bone className="h-4 w-28" />
          <Bone className="h-12 w-72 max-w-full" />
          <Bone className="h-5 w-80 max-w-full" />
        </div>
        <div className="flex gap-4">
          <Bone className="h-12 w-32 rounded-xl" />
          <Bone className="h-12 w-28 rounded-xl" />
          <Bone className="h-12 w-12 rounded-xl" />
        </div>
      </div>
      <div className="bg-surface border-[1.5px] border-line rounded-3xl p-6 flex flex-col gap-5">
        <div className="flex flex-wrap justify-between gap-4">
          <div className="flex flex-col gap-2">
            <Bone className="h-6 w-24" />
            <Bone className="h-4 w-48" />
          </div>
          <Bone className="h-12 w-64 max-w-full rounded-xl" />
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Bone key={i} className="h-16 rounded-2xl" />
          ))}
        </div>
        <div className="flex flex-col gap-3">
          {['w-1/4', 'ml-[12%] w-1/3', 'ml-[30%] w-1/4', 'ml-[48%] w-1/5'].map((cls) => (
            <Bone key={cls} className={`h-8 ${cls}`} />
          ))}
        </div>
      </div>
    </section>
  )
}

// Список строк — для страницы «Пользователи»
export function ListSkeleton({ rows = 3 }) {
  return (
    <div className="bg-surface border-[1.5px] border-line rounded-3xl px-6 py-2 flex flex-col" aria-busy="true" aria-label="Загружаем">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 py-4 border-b border-line last:border-0">
          <Bone className="w-10 h-10 rounded-full shrink-0" />
          <div className="flex flex-col gap-2 flex-1">
            <Bone className="h-4 w-40" />
            <Bone className="h-3 w-56 max-w-full" />
          </div>
          <Bone className="h-10 w-36 rounded-xl hidden sm:block" />
        </div>
      ))}
    </div>
  )
}