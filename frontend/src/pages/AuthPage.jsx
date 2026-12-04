import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { useAuth } from '../auth'

const inputClass =
  'w-full h-12 rounded-xl border bg-surface px-4 text-fg placeholder:text-muted focus:outline-none'

function FieldError({ children }) {
  if (!children) return null
  return <span role="alert" className="text-danger text-xs font-medium">{children}</span>
}

export default function AuthPage({ mode }) {
  const isLogin = mode === 'login'
  const { user, login, register } = useAuth()
  const location = useLocation()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [busy, setBusy] = useState(false)

  // Уже вошли — уходим туда, куда человек шёл, или в проекты
  if (user) return <Navigate to={location.state?.from ?? '/projects'} replace />

  function validate() {
    const errors = {}
    if (!isLogin && !name.trim()) errors.name = 'Как тебя зовут?'
    if (!/^\S+@\S+\.\S+$/.test(email)) errors.email = 'Похоже, в email опечатка'
    if (isLogin && !password) errors.password = 'Введи пароль'
    if (!isLogin && password.length < 8) errors.password = 'Минимум 8 символов'
    return errors
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    const errors = validate()
    setFieldErrors(errors)
    if (Object.keys(errors).length) return

    setBusy(true)
    try {
      if (isLogin) await login(email, password)
      else await register(name, email, password)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  // Рамка поля: красная при ошибке, лаймовая при фокусе
  const border = (field) => (fieldErrors[field] ? 'border-danger' : 'border-line focus:border-crit')

  return (
    <div className="py-12 lg:py-20 grid lg:grid-cols-2 gap-10 items-stretch">
      <div className="hidden lg:flex flex-col justify-between bg-lime text-ink rounded-3xl p-10">
        <span className="font-display font-bold text-lg">успею</span>
        <div className="flex flex-col gap-4">
          <h2 className="font-display font-extrabold text-5xl leading-none tracking-tight">
            Скажи дедлайну: успею.
          </h2>
          <p className="text-lg max-w-sm">
            Добавь задачи — алгоритм построит план и заранее предупредит, если что-то не сходится.
          </p>
        </div>
      </div>

      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5 max-w-md w-full mx-auto lg:my-auto">
        <h1 className="font-display font-extrabold text-4xl tracking-tight">
          {isLogin ? 'С возвращением' : 'Создать аккаунт'}
        </h1>
        <p className="text-muted">
          {isLogin ? 'Нет аккаунта? ' : 'Уже есть аккаунт? '}
          <Link to={isLogin ? '/register' : '/login'} className="text-fg font-semibold underline underline-offset-4">
            {isLogin ? 'Зарегистрироваться' : 'Войти'}
          </Link>
        </p>

        {!isLogin && (
          <label className="flex flex-col gap-2 text-sm font-medium">
            Имя
            <input
              className={`${inputClass} ${border('name')}`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              autoComplete="name"
            />
            <FieldError>{fieldErrors.name}</FieldError>
          </label>
        )}

        <label className="flex flex-col gap-2 text-sm font-medium">
          Email
          <input
            className={`${inputClass} ${border('email')}`}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
          <FieldError>{fieldErrors.email}</FieldError>
        </label>

        <label className="flex flex-col gap-2 text-sm font-medium">
          Пароль
          <input
            className={`${inputClass} ${border('password')}`}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={isLogin ? 'current-password' : 'new-password'}
          />
          <FieldError>{fieldErrors.password}</FieldError>
        </label>

        {error && (
          <p role="alert" className="text-danger text-sm border border-danger rounded-xl px-4 py-3">{error}</p>
        )}

        <button type="submit" disabled={busy} className="h-12 rounded-xl bg-lime text-ink font-bold disabled:opacity-60">
          {busy ? 'Секунду…' : isLogin ? 'Войти' : 'Создать аккаунт'}
        </button>
      </form>
    </div>
  )
}