import { useParams } from 'react-router'

export default function ProjectPage() {
  const { id } = useParams()
  return <h1 className="font-display font-extrabold text-4xl py-16">Проект №{id}</h1>
}