import { useSyncExternalStore } from 'react'
import { getMe, logout, type Session, type User } from '../api/auth'
import { ApiError } from '../api/client'

// The session lives in localStorage and its token goes in the Authorization
// header. A cookie would not work: the deployed API and frontend are on
// different sites, so browsers would treat it as third-party.
const STORAGE_KEY = 'session'

const listeners = new Set<() => void>()
let session = read()

function read(): Session | null {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<Session> | null
    if (typeof value?.token !== 'string' || typeof value.user?.email !== 'string') return null
    return { token: value.token, user: value.user }
  } catch {
    // Storage is blocked or holds something else; treat it as signed out.
    return null
  }
}

function notify() {
  listeners.forEach((listener) => listener())
}

function update(next: Session | null) {
  session = next
  try {
    if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage can be blocked by the browser; the session then lasts until reload.
  }
  notify()
}

// Signing in or out in one tab does the same in the others.
function onStorage(event: StorageEvent) {
  // A null key means another tab cleared the whole storage.
  if (event.key !== STORAGE_KEY && event.key !== null) return
  session = read()
  notify()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

// Always on, not only while subscribed: a page without a subscriber would miss
// another tab's change and keep the old value.
window.addEventListener('storage', onStorage)

export function useUser(): User | null {
  return useSyncExternalStore(subscribe, () => session?.user ?? null)
}

export function signIn(next: Session) {
  update(next)
}

export function signOut() {
  if (!session) return
  const { token } = session
  update(null)
  // The browser is signed out either way. If this fails, the server's copy of
  // the session ends when it expires.
  logout(token).catch(() => {})
}

// Calls an endpoint that needs a signed-in user. If the API says the session is
// over, the browser signs out too, and RequireUser shows the login page.
export async function withToken<T>(call: (token: string) => Promise<T>): Promise<T> {
  const token = session?.token ?? ''
  try {
    return await call(token)
  } catch (error) {
    if (error instanceof ApiError && error.status === 401 && session?.token === token) update(null)
    throw error
  }
}

// Asks the API whether the stored session is still good. Run once at startup,
// so an expired session doesn't look signed in until the first failing request.
export async function checkSession() {
  if (!session) return
  const { token } = session
  try {
    await getMe(token)
  } catch (error) {
    // Only a clear "no" signs out; an unreachable server says nothing about it.
    if (error instanceof ApiError && error.status === 401 && session?.token === token) update(null)
  }
}
