import { Routes, Route } from 'react-router'
import Header from './components/Header'
import RequireAuth from './components/RequireAuth'
import Landing from './pages/Landing'
import AuthPage from './pages/AuthPage'
import Projects from './pages/Projects'
import ProjectPage from './pages/ProjectPage'
import Profile from './pages/Profile'
import AdminUsers from './pages/AdminUsers'
import ErrorState from './components/ErrorState'

export default function App() {
  return (
    <div className="min-h-screen">
      <Header />
      <main className="max-w-6xl mx-auto px-6">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/register" element={<AuthPage mode="register" />} />
          <Route path="/projects" element={<RequireAuth><Projects /></RequireAuth>} />
          <Route path="/projects/:id" element={<RequireAuth><ProjectPage /></RequireAuth>} />
          <Route path="/profile" element={<RequireAuth><Profile /></RequireAuth>} />
          <Route path="/admin/users" element={<RequireAuth><AdminUsers /></RequireAuth>} />
          <Route
          path="*"
          element={<ErrorState code="404" title="Такой страницы нет" text="Проверь адрес или вернись на главную." to="/" action="На главную" />}
          />
        </Routes>
      </main>
    </div>
  )
}