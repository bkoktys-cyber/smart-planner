import { Link } from 'react-router'

// Экран «сюда нельзя / такого нет»: вместо одинокой красной строки —
// понятный заголовок, объяснение и кнопка, куда идти дальше
export default function ErrorState({ code, title, text, to = '/projects', action = 'К моим проектам' }) {
  return (
    <section className="py-16 flex flex-col items-start gap-4">
      {code && <span className="font-display font-extrabold text-7xl text-muted">{code}</span>}
      <h1 className="font-display font-bold text-2xl">{title}</h1>
      {text && <p className="text-muted max-w-md">{text}</p>}
      <Link to={to} className="h-12 px-5 rounded-xl bg-lime text-ink font-bold flex items-center">
        {action}
      </Link>
    </section>
  )
}