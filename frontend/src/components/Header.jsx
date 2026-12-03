import { Link, NavLink } from 'react-router'
import Logo from './Logo'
import ThemeToggle from './ThemeToggle'

export default function Header() {
  return (
    <header className="border-b border-line">
      <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
        <Link to="/"><Logo /></Link>
        <nav className="flex items-center gap-3 sm:gap-6 text-sm font-medium">
          <NavLink to="/projects" className="text-muted hover:text-fg">Проекты</NavLink>
          <ThemeToggle />
          <Link to="/login" className="bg-lime text-ink font-semibold px-4 h-11 rounded-xl flex items-center">
            Войти
          </Link>
        </nav>
      </div>
    </header>
  )
}