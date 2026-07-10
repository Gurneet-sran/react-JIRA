const LOGGED_OUT_KEY = 'kanban-logged-out'
export const AUTH_SESSION_CHANGED = 'auth-session-changed'

export function markLoggedOut(): void {
  sessionStorage.setItem(LOGGED_OUT_KEY, '1')
  window.dispatchEvent(new Event(AUTH_SESSION_CHANGED))
}

export function clearLoggedOut(): void {
  sessionStorage.removeItem(LOGGED_OUT_KEY)
  window.dispatchEvent(new Event(AUTH_SESSION_CHANGED))
}

export function isLoggedOut(): boolean {
  return sessionStorage.getItem(LOGGED_OUT_KEY) === '1'
}
