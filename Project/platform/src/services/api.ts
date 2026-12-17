// 01.04 отдельный слой сервисов для запросов к Laravel API (вход, список, создание и обновление мероприятий)

import type { EventStatus, FestivalEvent } from '../data/events'
import type { User } from '../types/auth'

const TOKEN_STORAGE_KEY = 'festival_platform_token'

export type EventPayload = {
  title: string
  type: string
  format: string
  dates: string
  applicationDeadline: string
  status: EventStatus
  summary: string
  description: string
}

type ApiEvent = {
  id: number
  title: string
  type: string
  format: string
  dates: string
  application_deadline: string
  status: EventStatus
  summary: string | null
  description: string
}

function mapApiEvent(item: ApiEvent): FestivalEvent {
  return {
    id: String(item.id),
    title: item.title,
    type: item.type,
    format: item.format,
    dates: item.dates,
    applicationDeadline: item.application_deadline,
    status: item.status,
    summary: item.summary ?? '',
    description: item.description,
  }
}

export function getSavedToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY)
}

export function saveToken(token: string): void {
  localStorage.setItem(TOKEN_STORAGE_KEY, token)
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY)
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
  })

  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    const message =
      typeof data.message === 'string'
        ? data.message
        : `Ошибка запроса (код ${response.status})`
    throw new Error(message)
  }

  return data as T
}

export async function loginRequest(
  email: string,
  password: string,
): Promise<{ token: string; user: User }> {
  return apiRequest<{ token: string; user: User }>('/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

export async function getMeRequest(token: string): Promise<User> {
  const result = await apiRequest<{ user: User }>('/me', { method: 'GET' }, token)
  return result.user
}

export async function logoutRequest(token: string): Promise<void> {
  await apiRequest('/logout', { method: 'POST' }, token)
}

export async function getEventsRequest(token: string): Promise<FestivalEvent[]> {
  const result = await apiRequest<{ data: ApiEvent[] }>(
    '/events',
    { method: 'GET' },
    token,
  )
  return result.data.map(mapApiEvent)
}

export async function createEventRequest(
  token: string,
  payload: EventPayload,
): Promise<FestivalEvent> {
  const result = await apiRequest<{ data: ApiEvent }>(
    '/events',
    {
      method: 'POST',
      body: JSON.stringify({
        title: payload.title,
        type: payload.type,
        format: payload.format,
        dates: payload.dates,
        application_deadline: payload.applicationDeadline,
        status: payload.status,
        summary: payload.summary,
        description: payload.description,
      }),
    },
    token,
  )
  return mapApiEvent(result.data)
}

export async function updateEventRequest(
  token: string,
  eventId: string,
  payload: EventPayload,
): Promise<FestivalEvent> {
  const result = await apiRequest<{ data: ApiEvent }>(
    `/events/${eventId}`,
    {
      method: 'PUT',
      body: JSON.stringify({
        title: payload.title,
        type: payload.type,
        format: payload.format,
        dates: payload.dates,
        application_deadline: payload.applicationDeadline,
        status: payload.status,
        summary: payload.summary,
        description: payload.description,
      }),
    },
    token,
  )
  return mapApiEvent(result.data)
}
