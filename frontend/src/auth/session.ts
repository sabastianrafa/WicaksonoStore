const SESSION_DURATION_MS = 12 * 60 * 60 * 1000

const SESSION_KEYS = [
  'token',
  'tokenExpiresAt',
  'rememberMe',
  'authRole',
  'user',
  'userName',
  'userEmail',
  'userPhone',
]

interface SessionUser {
  name?: string
  email: string
  phone?: string | null
  role: string
}

export function saveAuthSession(
  user: SessionUser,
  token: string,
  rememberMe = false,
): void {
  localStorage.setItem('token', token)
  localStorage.setItem('authRole', user.role)
  localStorage.setItem('userName', user.name ?? '')
  localStorage.setItem('userEmail', user.email)
  localStorage.setItem('userPhone', user.phone ?? '')
  localStorage.setItem('user', JSON.stringify(user))

  if (rememberMe) {
    localStorage.removeItem('tokenExpiresAt')
    localStorage.setItem('rememberMe', 'true')
  } else {
    localStorage.setItem(
      'tokenExpiresAt',
      String(Date.now() + SESSION_DURATION_MS),
    )
    localStorage.removeItem('rememberMe')
  }
}

export function clearAuthSession(): void {
  SESSION_KEYS.forEach((key) => localStorage.removeItem(key))
}

export function getAuthToken(): string | null {
  const token = localStorage.getItem('token')
  if (!token) return null

  const expiresAtValue = localStorage.getItem('tokenExpiresAt')
  if (expiresAtValue === null) {
    if (localStorage.getItem('rememberMe') === 'true') return token

    clearAuthSession()
    return null
  }

  const expiresAt = Number(expiresAtValue)
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
    clearAuthSession()
    return null
  }

  return token
}

export function getAuthSessionExpiresAt(): number | null {
  if (!getAuthToken() || localStorage.getItem('rememberMe') === 'true') {
    return null
  }

  const expiresAt = Number(localStorage.getItem('tokenExpiresAt'))
  return Number.isFinite(expiresAt) ? expiresAt : null
}
