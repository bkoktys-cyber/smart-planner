// Запросы идут на тот же адрес, что и сайт: Vite перешлёт /api на сервер (см. vite.config.js)
const API_URL = ''

export function getToken() {
  return localStorage.getItem('token')
}

export function setToken(token) {
  if (token) localStorage.setItem('token', token)
  else localStorage.removeItem('token')
}

export async function api(path, { method = 'GET', body, form } = {}) {
  const headers = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  let payload
  if (form) {
    payload = new URLSearchParams(form) // вход: FastAPI ждёт форму, а не JSON
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }

  let res
  try {
    res = await fetch(API_URL + path, { method, headers, body: payload })
  } catch {
    // fetch падает, только если сервер вообще не ответил: выключен или нет сети
    throw new Error('Сервер недоступен. Проверь, что он запущен, и попробуй ещё раз')
  }
  if (res.status === 204) return null
  // Токен протух или недействителен — выходим из аккаунта
  if (res.status === 401 && token) {
    setToken(null)
    window.dispatchEvent(new Event('auth:logout'))
  }


  const data = await res.json().catch(() => null)
    if (!res.ok) {
    const detail = data?.detail
    let message = 'Проверьте введённые данные'
    if (typeof detail === 'string') message = detail
    else if (Array.isArray(detail) && detail[0]?.msg) message = detail[0].msg.replace(/^Value error, /, '')
    throw new Error(message)
  }
  return data
}