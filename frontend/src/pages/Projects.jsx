import { Link } from 'react-router'

export default function Projects() {
  return (
    <section className="py-16 flex flex-col gap-4">
      <h1 className="font-display font-extrabold text-4xl">Мои проекты</h1>
      <Link to="/projects/1" className="text-muted underline">Открыть проект №1</Link>
    </section>
  )
}