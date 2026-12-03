import { useEffect, useState } from 'react'
import { api } from '../api'

export default function Landing() {
  const [status, setStatus] = useState('проверяем…')

  useEffect(() => {
    api('/api/health')
      .then(() => setStatus('работает ✓'))
      .catch(() => setStatus('не отвечает'))
  }, [])

  return (
    <section className="py-24 flex flex-col gap-6">
      <h1 className="font-display font-extrabold text-5xl sm:text-6xl tracking-tight leading-none">
        Скажи дедлайну:<br />
        <span className="text-crit">успею.</span>
      </h1>
      <p className="text-muted text-lg">Здесь будет главная страница.</p>
      <p className="text-sm">Сервер: <span className="font-semibold">{status}</span></p>
    </section>
  )
}