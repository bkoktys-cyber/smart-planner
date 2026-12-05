import { Link, NavLink } from 'react-router'
import { useAuth } from '../auth'
import Logo from './Logo'
import ThemeToggle from './ThemeToggle'

// Активная ссылка — яркая, остальные — приглушённые
const navClass = ({ isActive }) => (isActive ? 'text-fg' : 'text-muted hover:text-fg')

export default function Header() {
  const { user, logout } = useAuth()

  return (
    <header className="border-b border-line">
      <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
        <Link to="/"><Logo /></Link>
        <nav className="flex items-center gap-3 sm:gap-5 text-sm font-medium">
          {user && <NavLink to="/projects" className={navClass}>Проекты</NavLink>}
          {user?.role === 'admin' && <NavLink to="/admin/users" className={navClass}>Пользователи</NavLink>}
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
      </div>
    </header>
  )
}