import { getJson, post, postJson } from './client'

export type User = {
  id: number
  email: string
}

export type Session = {
  token: string
  user: User
}

export type Credentials = {
  email: string
  password: string
}

export function register(credentials: Credentials): Promise<Session> {
  return postJson('/api/auth/register', credentials)
}

export function login(credentials: Credentials): Promise<Session> {
  return postJson('/api/auth/login', credentials)
}

export function logout(token: string): Promise<void> {
  return post('/api/auth/logout', token)
}

export async function getMe(token: string): Promise<User> {
  return (await getJson<{ user: User }>('/api/auth/me', undefined, token)).user
}
