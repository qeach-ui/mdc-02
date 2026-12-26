// 01.04 отдельный слой сервисов для запросов к Laravel API (вход, список, создание и обновление мероприятий)
// 01.05 добавлены запросы для номинаций и настройки полей формы заявки выбранного мероприятия

import type { EventStatus, FestivalEvent } from '../data/events'
import type { User } from '../types/auth'
import type { FormFieldItem, FormFieldType, Nomination } from '../types/nomination'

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

export type NominationPayload = {
  category: string
  title: string
  description: string
  requirements: string
}

export type FormFieldPayload = {
  label: string
  type: FormFieldType
  isRequired: boolean
  options: string[]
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

type ApiFormField = {
  id: number
  nomination_id: number
  label: string
  type: FormFieldType
  is_required: boolean
  options: string[] | null
  sort_order: number
}

type ApiNomination = {
  id: number
  event_id: number
  category: string
  title: string
  description: string
  requirements: string
  form_fields?: ApiFormField[]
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

function mapApiFormField(item: ApiFormField): FormFieldItem {
  return {
    id: String(item.id),
    nominationId: String(item.nomination_id),
    label: item.label,
    type: item.type,
    isRequired: Boolean(item.is_required),
    options: item.options ?? [],
    sortOrder: item.sort_order,
  }
}

function mapApiNomination(item: ApiNomination): Nomination {
  return {
    id: String(item.id),
    eventId: String(item.event_id),
    category: item.category,
    title: item.title,
    description: item.description,
    requirements: item.requirements,
    formFields: (item.form_fields ?? []).map(mapApiFormField),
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

// 01.05 загрузка номинаций и их полей формы только для выбранного мероприятия
export async function getNominationsRequest(
  token: string,
  eventId: string,
): Promise<Nomination[]> {
  const result = await apiRequest<{ data: ApiNomination[] }>(
    `/events/${eventId}/nominations`,
    { method: 'GET' },
    token,
  )
  return result.data.map(mapApiNomination)
}

// 01.05 создание новой номинации внутри мероприятия
export async function createNominationRequest(
  token: string,
  eventId: string,
  payload: NominationPayload,
): Promise<Nomination> {
  const result = await apiRequest<{ data: ApiNomination }>(
    `/events/${eventId}/nominations`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token,
  )
  return mapApiNomination(result.data)
}

// 01.05 удаление номинации
export async function deleteNominationRequest(
  token: string,
  nominationId: string,
): Promise<void> {
  await apiRequest(`/nominations/${nominationId}`, { method: 'DELETE' }, token)
}

// 01.05 добавление поля формы заявки в выбранную номинацию
export async function createFormFieldRequest(
  token: string,
  nominationId: string,
  payload: FormFieldPayload,
): Promise<FormFieldItem> {
  const result = await apiRequest<{ data: ApiFormField }>(
    `/nominations/${nominationId}/fields`,
    {
      method: 'POST',
      body: JSON.stringify({
        label: payload.label,
        type: payload.type,
        is_required: payload.isRequired,
        options: payload.type === 'select' ? payload.options : null,
      }),
    },
    token,
  )
  return mapApiFormField(result.data)
}

// 01.05 удаление поля формы
export async function deleteFormFieldRequest(
  token: string,
  fieldId: string,
): Promise<void> {
  await apiRequest(`/form-fields/${fieldId}`, { method: 'DELETE' }, token)
}
