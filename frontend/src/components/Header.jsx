import { useEffect, useState } from 'react'
import { Link, NavLink } from 'react-router'
import { useAuth } from '../auth'
import Logo from './Logo'
import ThemeToggle from './ThemeToggle'

// Активная ссылка — яркая, остальные — приглушённые
const navClass = ({ isActive }) => (isActive ? 'text-fg' : 'text-muted hover:text-fg')
const menuClass = ({ isActive }) =>
  `h-12 px-3 -mx-3 rounded-xl flex items-center text-base font-semibold ${
    isActive ? 'bg-surface-2 text-fg' : 'text-muted hover:text-fg'
  }`

export default function Header() {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false) // открыто ли меню на телефоне
  const close = () => setOpen(false)
  const isAdmin = user?.role === 'admin'

  // Esc закрывает меню
  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <header className="relative z-40 border-b border-line">
      <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
        <Link to="/" onClick={close}><Logo /></Link>

        {/* ---------- Компьютер ---------- */}
        <nav className="hidden md:flex items-center gap-5 text-sm font-medium">
          {user && <NavLink to="/projects" className={navClass}>Проекты</NavLink>}
          {isAdmin && <NavLink to="/admin/users" className={navClass}>Пользователи</NavLink>}
          <ThemeToggle />
          {user ? (
            <div className="flex items-center gap-3">
              <NavLink
                to="/profile"
                title={`Профиль · ${user.email}`}
                aria-label="Профиль"
                className={({ isActive }) =>
                  `w-10 h-10 rounded-full bg-lime text-ink font-bold flex items-center justify-center ${
                    isActive ? 'ring-2 ring-fg ring-offset-2 ring-offset-bg' : 'hover:opacity-80'
                  }`
                }
              >
                {user.name.charAt(0).toUpperCase()}
              </NavLink>
              <button onClick={logout} className="text-muted hover:text-fg min-h-11">Выйти</button>
            </div>
          ) : (
            <Link to="/login" className="bg-lime text-ink font-semibold px-4 h-11 rounded-xl flex items-center">
              Войти
            </Link>
          )}
        </nav>

        {/* ---------- Телефон: тема и кнопка меню ---------- */}
        <div className="flex md:hidden items-center gap-2">
          <ThemeToggle />
          <button
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? 'Закрыть меню' : 'Открыть меню'}
            className="w-11 h-11 rounded-xl flex items-center justify-center hover:bg-surface-2"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d={open ? 'M6 6l12 12M18 6L6 18' : 'M4 7h16M4 12h16M4 17h16'} />
            </svg>
          </button>
        </div>
      </div>

      {/* ---------- Выпадающее меню на телефоне ---------- */}
      {open && (
        <>
          {/* прозрачная подложка: нажатие мимо меню закрывает его */}
          <div className="fixed inset-0 z-30 md:hidden" onClick={close} aria-hidden="true" />
          <nav id="mobile-menu" className="md:hidden absolute inset-x-0 top-full z-40 bg-bg border-b border-line px-6 pt-2 pb-5 flex flex-col">
            {user ? (
              <>
                <div className="flex items-center gap-3 py-3 mb-2 border-b border-line">
                  <span className="w-11 h-11 shrink-0 rounded-full bg-lime text-ink font-bold flex items-center justify-center">
                    {user.name.charAt(0).toUpperCase()}
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="font-semibold truncate">{user.name}</span>
                    <span className="text-sm text-muted truncate">{user.email}</span>
                  </div>
                </div>
                <NavLink to="/projects" onClick={close} className={menuClass}>Проекты</NavLink>
                {isAdmin && <NavLink to="/admin/users" onClick={close} className={menuClass}>Пользователи</NavLink>}
                <NavLink to="/profile" onClick={close} className={menuClass}>Профиль</NavLink>
                <button
                  onClick={() => {
                    close()
                    logout()
                  }}
                  className="h-12 px-3 -mx-3 rounded-xl flex items-center text-base font-semibold text-danger"
                >
                  Выйти
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" onClick={close} className={menuClass}>Войти</NavLink>
                <NavLink to="/register" onClick={close} className={menuClass}>Регистрация</NavLink>
              </>
            )}
          </nav>
        </>
      )}
    </header>
  )
}