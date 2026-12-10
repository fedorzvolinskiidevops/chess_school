export interface AuthUser {
  id: string
  email: string
  role: string
}

export class UnauthorizedError extends Error {
  constructor() {
    super('unauthorized')
    this.name = 'UnauthorizedError'
  }
}

const ACCESS_KEY = 'cs_access_token'
const REFRESH_KEY = 'cs_refresh_token'
const USER_KEY = 'cs_user'

interface TokenResponse {
  user: AuthUser
  access_token: string
  refresh_token: string
}

export function currentUser(): AuthUser | null {
  const raw = localStorage.getItem(USER_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as AuthUser
  } catch {
    return null
  }
}

function getAccessToken(): string {
  return localStorage.getItem(ACCESS_KEY) ?? ''
}

function getRefreshToken(): string {
  return localStorage.getItem(REFRESH_KEY) ?? ''
}

function saveSession(data: TokenResponse) {
  localStorage.setItem(USER_KEY, JSON.stringify(data.user))
  localStorage.setItem(ACCESS_KEY, data.access_token)
  localStorage.setItem(REFRESH_KEY, data.refresh_token)
}

export function clearSession() {
  localStorage.removeItem(USER_KEY)
  localStorage.removeItem(ACCESS_KEY)
  localStorage.removeItem(REFRESH_KEY)
}

export async function login(email: string, password: string): Promise<AuthUser> {
  const response = await fetch('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  if (response.status === 401) {
    throw new Error('Неверный email или пароль')
  }
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }
  const data = (await response.json()) as TokenResponse
  saveSession(data)
  return data.user
}

export async function register(email: string, password: string): Promise<AuthUser> {
  const response = await fetch('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  if (response.status === 409) {
    throw new Error('Этот email уже зарегистрирован')
  }
  if (response.status === 400) {
    const body = (await response.json().catch(() => ({}))) as { error?: string }
    throw new Error(body.error ?? 'Проверьте email и пароль (минимум 8 символов)')
  }
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }
  const data = (await response.json()) as TokenResponse
  saveSession(data)
  return data.user
}

async function refreshSession(): Promise<void> {
  const response = await fetch('/api/v1/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: getRefreshToken() }),
  })
  if (!response.ok) {
    throw new UnauthorizedError()
  }
  saveSession((await response.json()) as TokenResponse)
}

let refreshing: Promise<void> | null = null

export const sessionExpiredEvent = 'cs:session-expired'

function headersWithAuth(init: RequestInit): HeadersInit {
  return { ...init.headers, Authorization: `Bearer ${getAccessToken()}` }
}

export async function authFetch(path: string, init: RequestInit = {}): Promise<Response> {
  let response = await fetch(path, { ...init, headers: headersWithAuth(init) })
  if (response.status !== 401 || !getRefreshToken()) {
    return response
  }
  refreshing = refreshing ?? refreshSession().finally(() => {
    refreshing = null
  })
  try {
    await refreshing
  } catch {
    clearSession()
    window.dispatchEvent(new Event(sessionExpiredEvent))
    throw new UnauthorizedError()
  }
  return fetch(path, { ...init, headers: headersWithAuth(init) })
}

export async function logout(): Promise<void> {
  const refreshToken = getRefreshToken()
  clearSession()
  if (!refreshToken) return
  try {
    await fetch('/api/v1/auth/logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
    })
  } catch {
    // session is cleared locally regardless
  }
}
