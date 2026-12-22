const API_BASE_URL = import.meta.env.VITE_API_URL ?? ''

export class ApiError extends Error {
  readonly status: number
  // The API's own explanation, written for the user, and the form field it is about.
  readonly reason?: string
  readonly field?: string

  constructor(path: string, status: number, body?: { error?: string; field?: string }) {
    super(`Request to ${path} failed with status ${status}`)
    this.status = status
    this.reason = body?.error
    this.field = body?.field
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  // Sent as JSON.
  body?: unknown
  // The signed-in user's session token, for endpoints that need one.
  token?: string
  signal?: AbortSignal
  // Finish the request even if the page is closed meanwhile.
  keepalive?: boolean
}

async function request(path: string, { method, body, token, signal, keepalive }: RequestOptions): Promise<Response> {
  const headers = new Headers()
  if (body !== undefined) headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
    keepalive,
  })
  if (!response.ok) {
    // A proxy or crashed server may answer with something other than JSON.
    const details = await response.json().catch(() => undefined)
    throw new ApiError(path, response.status, details)
  }
  return response
}

export async function getJson<T>(path: string, signal?: AbortSignal, token?: string): Promise<T> {
  return (await (await request(path, { signal, token })).json()) as T
}

export async function postJson<T>(path: string, body?: unknown, token?: string): Promise<T> {
  return (await (await request(path, { method: 'POST', body, token })).json()) as T
}

export async function putJson<T>(path: string, token: string): Promise<T> {
  return (await (await request(path, { method: 'PUT', token })).json()) as T
}

export async function deleteJson<T>(path: string, token: string): Promise<T> {
  return (await (await request(path, { method: 'DELETE', token })).json()) as T
}

// For endpoints that answer without a body.
export async function post(path: string, token: string): Promise<void> {
  await request(path, { method: 'POST', token, keepalive: true })
}
