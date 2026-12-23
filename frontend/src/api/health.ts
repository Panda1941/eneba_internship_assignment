import { getJson } from './client'

export type Health = {
  status: 'ok' | 'degraded'
  database: 'up' | 'down'
}

export function getHealth(): Promise<Health> {
  return getJson<Health>('/api/health')
}
