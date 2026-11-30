import {
  UNAUTHORIZED_EVENT,
  clearTokens,
  getAccessToken,
  getRefreshToken,
  storeTokens,
} from '../auth/tokens'

export interface ApiErrorPayload {
  code: string
  detail: string
  fields?: Record<string, unknown>
}

export class ApiError extends Error {
  readonly code: string
  readonly status?: number
  readonly fields?: Record<string, unknown>

  constructor(payload: ApiErrorPayload, status?: number) {
    super(payload.detail)
    this.name = 'ApiError'
    this.code = payload.code
    this.status = status
    this.fields = payload.fields
  }
}

function send(path: string, options: RequestInit): Promise<Response> {
  const token = getAccessToken()
  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json')
  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json')
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  return fetch(`/api${path}`, { ...options, headers })
}

async function refreshAccessToken(): Promise<boolean> {
  const refresh = getRefreshToken()
  if (!refresh) {
    return false
  }
  const response = await fetch('/api/auth/refresh/', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh }),
  })
  if (!response.ok) {
    return false
  }
  const body = (await response.json()) as { access: string }
  storeTokens(body.access)
  return true
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const isAuthRoute = path.startsWith('/auth/login') || path.startsWith('/auth/refresh')
  let response = await send(path, options)

  if (response.status === 401 && !isAuthRoute && getAccessToken()) {
    if (await refreshAccessToken()) {
      response = await send(path, options)
    }
    if (response.status === 401) {
      clearTokens()
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))
    }
  }

  const body: unknown = response.status === 204 ? undefined : await response.json()

  if (!response.ok) {
    const payload = body as Partial<ApiErrorPayload> | null
    throw new ApiError(
      {
        code: payload?.code ?? 'REQUEST_FAILED',
        detail: payload?.detail ?? 'Não foi possível concluir a solicitação.',
        fields: payload?.fields,
      },
      response.status,
    )
  }

  return body as T
}
