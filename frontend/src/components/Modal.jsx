import { useEffect, useRef } from 'react'

// Модальное окно на встроенном <dialog>: браузер сам затемняет фон,
// не выпускает фокус наружу и закрывает окно по Esc
export default function Modal({ title, onClose, children }) {
  const ref = useRef(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog.open) dialog.showModal()
    // если внутри есть поле с data-autofocus — ставим курсор в него
    dialog.querySelector('[data-autofocus]')?.focus()
  }, [])

  const close = () => ref.current.close() // вызовет событие close → onClose

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) close() // клик по затемнённому фону
      }}
      aria-labelledby="modal-title"
      className="m-auto w-[min(560px,calc(100%-2rem))] max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-h-none sm:overflow-visible rounded-3xl border-[1.5px] border-line bg-surface p-0 text-fg backdrop:bg-black/60 backdrop:backdrop-blur-sm"
    >
      <div className="p-6 flex flex-col gap-6">
        <div className="flex items-center justify-between gap-4">
          <h2 id="modal-title" className="font-display font-bold text-xl">{title}</h2>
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
        {children}
      </div>
    </dialog>
  )
}