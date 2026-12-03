import { Routes, Route } from 'react-router'
import Header from './components/Header'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Projects from './pages/Projects'
import ProjectPage from './pages/ProjectPage'

export default function App() {
  return (
    <div className="min-h-screen">
      <Header />
      <main className="max-w-6xl mx-auto px-6">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/projects/:id" element={<ProjectPage />} />
          <Route path="*" element={<p className="py-16 text-muted">Страница не найдена</p>} />
        </Routes>
      </main>
    </div>
  )
}