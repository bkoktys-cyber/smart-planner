import { createContext, useContext, useEffect, useState } from 'react'
import { api, getToken, setToken } from './api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // Если токен уже сохранён — сначала проверим его на сервере
  const [loading, setLoading] = useState(Boolean(getToken()))

  useEffect(() => {
    if (getToken()) {
      api('/api/auth/me')
        .then(setUser)
        .catch(() => {}) // при 401 api() сам удалит токен; если сервер недоступен — не разлогиниваем
        .finally(() => setLoading(false))
    }
    const onLogout = () => setUser(null)
    window.addEventListener('auth:logout', onLogout)
    return () => window.removeEventListener('auth:logout', onLogout)
  }, [])

  async function login(email, password) {
    const { access_token } = await api('/api/auth/login', {
      method: 'POST',
      form: { username: email, password },
    })
    setToken(access_token)
    setUser(await api('/api/auth/me'))
  }

  async function register(name, email, password) {
    await api('/api/auth/register', { method: 'POST', body: { name, email, password } })
    await login(email, password)
  }

  function logout() {
    setToken(null)
    setUser(null)
  }

  return (
      <AuthContext.Provider value={{ user, loading, login, register, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}