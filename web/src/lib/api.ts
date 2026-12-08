import { mockLogin, mockSchools } from './mock'

const RAW_BASE_URL = import.meta.env.VITE_API_URL ?? ''
const BASE_URL = RAW_BASE_URL.replace(/\/+$/, '')
const MOCKS_ENABLED = import.meta.env.VITE_USE_MOCKS === 'true'

export const apiMode: 'mock' | 'live' = MOCKS_ENABLED || BASE_URL === '' ? 'mock' : 'live'
const USE_MOCKS = apiMode === 'mock'

export type Role = 'STUDENT' | 'ADMIN' | 'SUPER_ADMIN' | 'ARTISAN' | 'VENDOR' | 'PRINT_SHOP' | 'TUTOR'

export type School = {
  id: string
  name: string
  shortName: string
  slug: string
  state: string
  city: string
  type: string
}

export type User = {
  id: string
  phone: string
  name: string
  email: string | null
  role: Role
  schoolId: string
  school?: { id: string; name: string; shortName: string } | null
  department?: string | null
  studentId?: string | null
  isVerified: boolean
}

export type Session = { user: User; token: string }

export type Credentials = { phone: string; password: string }

const TOKEN_KEY = 'campuspadi.token'

export const tokenStore = {
  get: (): string | null => {
    try {
      return localStorage.getItem(TOKEN_KEY)
    } catch {
      return null
    }
  },
  set: (token: string) => {
    try {
      localStorage.setItem(TOKEN_KEY, token)
    } catch {
      return undefined
    }
  },
  clear: () => {
    try {
      localStorage.removeItem(TOKEN_KEY)
    } catch {
      return undefined
    }
  },
}

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { ...(init.headers as Record<string, string> | undefined) }
  const token = tokenStore.get()

  if (init.body) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, { ...init, headers })
  } catch {
    throw new ApiError('Cannot reach the CampusPadi API. Check your connection.', 0)
  }

  const text = await response.text()
  let payload: unknown = null
  if (text) {
    try {
      payload = JSON.parse(text)
    } catch {
      payload = null
    }
  }

  const body = (payload ?? {}) as { message?: unknown; error?: unknown }

  if (!response.ok) {
    const message =
      typeof body.message === 'string'
        ? body.message
        : typeof body.error === 'string'
          ? body.error
          : `Request failed with status ${response.status}`
    throw new ApiError(message, response.status)
  }

  return payload as T
}

async function login(credentials: Credentials): Promise<Session> {
  if (USE_MOCKS) return mockLogin(credentials)

  const response = await request<{ message: string; data: Session }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials),
  })

  return response.data
}

async function schools(): Promise<School[]> {
  if (USE_MOCKS) return mockSchools()

  const response = await request<{ message: string; data: School[] }>('/api/schools?limit=100')

  return response.data
}

async function health(): Promise<{ status: string; timestamp: string }> {
  if (USE_MOCKS) return { status: 'OK', timestamp: new Date().toISOString() }

  return request<{ status: string; timestamp: string }>('/api/health')
}

export const api = { mode: apiMode, login, schools, health }
