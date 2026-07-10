const DUMMY_SESSION_KEY = 'kanban-dummy-session'

export interface DummySession {
  id: string
  name: string
  email: string
  avatarUrl: string
  role: string
  orgSlugs: string[]
}

export function setDummySession(session: DummySession): void {
  sessionStorage.setItem(DUMMY_SESSION_KEY, JSON.stringify(session))
  window.dispatchEvent(new Event('dummy-session-changed'))
}

export function getDummySession(): DummySession | null {
  const raw = sessionStorage.getItem(DUMMY_SESSION_KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as DummySession
    return { ...parsed, orgSlugs: parsed.orgSlugs ?? [] }
  } catch {
    return null
  }
}

export function clearDummySession(): void {
  sessionStorage.removeItem(DUMMY_SESSION_KEY)
  window.dispatchEvent(new Event('dummy-session-changed'))
}

export function hasDummySession(): boolean {
  return getDummySession() !== null
}
