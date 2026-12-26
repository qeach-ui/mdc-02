// 01.04 отдельный слой сервисов для запросов к Laravel API (вход, список, создание и обновление мероприятий)
// 01.05 добавлены запросы для номинаций и настройки полей формы заявки выбранного мероприятия
// 01.06 добавлены запросы для черновиков, отправки заявок, версий, файлов и смены статуса

import type { EventStatus, FestivalEvent } from '../data/events'
import type { User } from '../types/auth'
import type {
  ApplicationAnswers,
  ApplicationFileValue,
  ApplicationItem,
  ApplicationStatus,
  ApplicationVersion,
} from '../types/application'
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

// 01.06 данные для сохранения черновика или отправки заявки по выбранной номинации
export type ApplicationPayload = {
  eventId: string
  nominationId: string
  answers: ApplicationAnswers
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

// 01.06 структура ответа API для заявки и ее версии
type ApiApplicationVersion = {
  id: number
  application_id: number
  version_number: number
  answers: ApplicationAnswers | null
  created_at: string
}

type ApiApplication = {
  id: number
  event_id: number
  nomination_id: number
  user_id: number
  status: ApplicationStatus
  draft_answers: ApplicationAnswers | null
  created_at: string
  updated_at: string
  user?: {
    id: number
    name: string
    email: string
  }
  nomination?: {
    id: number
    title: string
    category: string
  }
  versions?: ApiApplicationVersion[]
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

// 01.06 преобразование версии заявки из ответа API
function mapApiApplicationVersion(
  item: ApiApplicationVersion,
): ApplicationVersion {
  return {
    id: String(item.id),
    applicationId: String(item.application_id),
    versionNumber: item.version_number,
    answers: item.answers ?? {},
    createdAt: item.created_at,
  }
}

// 01.06 преобразование заявки из ответа API
function mapApiApplication(item: ApiApplication): ApplicationItem {
  return {
    id: String(item.id),
    eventId: String(item.event_id),
    nominationId: String(item.nomination_id),
    userId: String(item.user_id),
    status: item.status,
    draftAnswers: item.draft_answers ?? {},
    userName: item.user?.name ?? 'Участник',
    userEmail: item.user?.email ?? '',
    nominationTitle: item.nomination?.title ?? 'Номинация',
    nominationCategory: item.nomination?.category ?? '',
    versions: (item.versions ?? []).map(mapApiApplicationVersion),
    createdAt: item.created_at,
    updatedAt: item.updated_at,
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
  }

  // 01.06 для загрузки файлов браузер сам выставляет Content-Type с границей multipart
  const isFormData =
    typeof FormData !== 'undefined' && options.body instanceof FormData

  if (!isFormData) {
    headers['Content-Type'] = 'application/json'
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

// 01.06 список заявок выбранного мероприятия: организатор получает все поданные, участник только свои
export async function getApplicationsRequest(
  token: string,
  eventId: string,
): Promise<ApplicationItem[]> {
  const result = await apiRequest<{ data: ApiApplication[] }>(
    `/events/${eventId}/applications`,
    { method: 'GET' },
    token,
  )
  return result.data.map(mapApiApplication)
}

// 01.06 сохранение черновика заявки участника
export async function saveApplicationDraftRequest(
  token: string,
  payload: ApplicationPayload,
): Promise<ApplicationItem> {
  const result = await apiRequest<{ data: ApiApplication }>(
    '/applications/draft',
    {
      method: 'POST',
      body: JSON.stringify({
        event_id: Number(payload.eventId),
        nomination_id: Number(payload.nominationId),
        answers: payload.answers,
      }),
    },
    token,
  )
  return mapApiApplication(result.data)
}

// 01.06 отправка заявки с проверкой обязательных полей и созданием новой версии
export async function submitApplicationRequest(
  token: string,
  payload: ApplicationPayload,
): Promise<ApplicationItem> {
  const result = await apiRequest<{ data: ApiApplication }>(
    '/applications/submit',
    {
      method: 'POST',
      body: JSON.stringify({
        event_id: Number(payload.eventId),
        nomination_id: Number(payload.nominationId),
        answers: payload.answers,
      }),
    },
    token,
  )
  return mapApiApplication(result.data)
}

// 01.06 смена статуса заявки организатором
export async function updateApplicationStatusRequest(
  token: string,
  applicationId: string,
  status: ApplicationStatus,
): Promise<ApplicationItem> {
  const result = await apiRequest<{ data: ApiApplication }>(
    `/applications/${applicationId}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    },
    token,
  )
  return mapApiApplication(result.data)
}

// 01.06 загрузка файла для поля формы заявки в приватное хранилище
export async function uploadApplicationFileRequest(
  token: string,
  eventId: string,
  nominationId: string,
  file: File,
): Promise<ApplicationFileValue> {
  const formData = new FormData()
  formData.append('event_id', eventId)
  formData.append('nomination_id', nominationId)
  formData.append('file', file)

  const result = await apiRequest<{ data: ApplicationFileValue }>(
    '/applications/upload-file',
    {
      method: 'POST',
      body: formData,
    },
    token,
  )
  return result.data
}

// 01.06 скачивание файла из сохраненной версии заявки (возвращаем blob, чтобы передать токен в заголовке)
export async function downloadApplicationVersionFileRequest(
  token: string,
  versionId: string,
  fieldId: string,
): Promise<Blob> {
  const response = await fetch(
    `/api/application-versions/${versionId}/files/${fieldId}`,
    {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    },
  )

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(
      typeof data.message === 'string'
        ? data.message
        : `Не удалось скачать файл (код ${response.status})`,
    )
  }

  return response.blob()
}
