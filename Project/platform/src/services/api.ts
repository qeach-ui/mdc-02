// 01.04 отдельный слой сервисов для запросов к Laravel API (вход, список, создание и обновление мероприятий)
// 01.05 добавлены запросы для номинаций и настройки полей формы заявки выбранного мероприятия
// 01.06 добавлены запросы для черновиков, отправки заявок, версий, файлов и смены статуса
// 01.07 добавлены запросы для этапов отбора и переходов заявок по последовательности этапов
// 01.08 добавлены запросы для назначений жюри и истории этих назначений
// 01.09 добавлены запросы для критериев оценивания, баллов судей и сводок по заявкам

import type { EventStatus, FestivalEvent } from '../data/events'
import type { User } from '../types/auth'
import type {
  ApplicationEvaluation,
  EvaluationCriterion,
  EvaluationCriterionItem,
  EvaluationScoreEntry,
  EvaluationTargetType,
  JurorEvaluation,
} from '../types/evaluation'
import type {
  JuryAssignment,
  JuryAssignmentHistory,
  JuryMember,
  JuryTargetType,
} from '../types/jury'
import type {
  ApplicationAnswers,
  ApplicationFileValue,
  ApplicationItem,
  ApplicationStatus,
  ApplicationTransition,
  ApplicationTransitionAction,
  ApplicationVersion,
} from '../types/application'
import type { FormFieldItem, FormFieldType, Nomination } from '../types/nomination'
import type { SelectionStage } from '../types/stage'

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

// 01.07 данные для создания и изменения этапа отбора мероприятия
export type StagePayload = {
  title: string
  sortOrder: number
  startsAt: string
  endsAt: string
  description: string
  allowedStatuses: ApplicationStatus[]
}

// 01.07 данные перехода заявки по этапу или смены статуса организатором
export type ApplicationTransitionPayload = {
  action: 'next_stage' | 'revision' | 'reject'
  stageId?: string
  status?: ApplicationStatus
}

// 01.08 данные нового назначения члена жюри на выбранный объект мероприятия
export type JuryAssignmentPayload = {
  juryUserId: string
  targetType: JuryTargetType
  targetId: string
}

export type JuryAssignmentsResult = {
  assignments: JuryAssignment[]
  history: JuryAssignmentHistory[]
  juryMembers: JuryMember[]
}

// 01.09 данные для создания и изменения критерия оценивания
export type EvaluationCriterionPayload = {
  targetType: EvaluationTargetType
  targetId: string
  title: string
  description: string
  maxScore: number
  weight: number
}

// 01.09 изменение критерия без выбора области оценивания
export type EvaluationCriterionUpdatePayload = {
  title: string
  description: string
  maxScore: number
  weight: number
}

export type EvaluationScorePayload = {
  criterionId: string
  score: number
  comment: string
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

// 01.07 структура ответа API для этапа отбора мероприятия
type ApiStage = {
  id: number
  event_id: number
  title: string
  sort_order: number
  starts_at: string
  ends_at: string
  description: string
  allowed_statuses: ApplicationStatus[] | null
}

// 01.07 структура записи истории переходов заявки
type ApiApplicationTransition = {
  id: number
  application_id: number
  from_stage_title: string | null
  to_stage_title: string | null
  from_status: ApplicationStatus
  to_status: ApplicationStatus
  action: ApplicationTransitionAction
  created_at: string
  user?: {
    id: number
    name: string
    role: string
  } | null
}

// 01.09 структуры ответа API для критериев, оценок судей и сводки по заявке
type ApiEvaluationCriterion = {
  id: number
  event_id: number
  target_type: EvaluationTargetType
  target_id: number
  title: string
  description: string
  max_score: number
  weight: number
  sort_order: number
  locked?: boolean
}

type ApiEvaluationScoreEntry = {
  criterion_id: number
  score: number | null
  comment: string | null
}

type ApiJurorEvaluation = {
  user_id: number
  user_name: string
  user_email: string
  scores: ApiEvaluationScoreEntry[]
  total: number | null
}

type ApiApplicationEvaluation = {
  application_id: number
  application_status: ApplicationStatus
  nomination_id: number
  nomination_title: string
  user_name: string
  user_email: string
  current_stage_id: number | null
  current_stage_title: string | null
  target_type: EvaluationTargetType | null
  target_id: number | null
  criteria: ApiEvaluationCriterion[]
  weight_sum: number
  assigned_jurors_count: number
  required_scores: number
  submitted_scores: number
  is_complete: boolean
  final_score: number | null
  jurors?: ApiJurorEvaluation[]
  my_scores?: ApiEvaluationScoreEntry[]
}

// 01.08 структура ответа API для назначения жюри и записи истории назначений
type ApiJuryAssignment = {
  id: number
  event_id: number
  user_id: number
  target_type: JuryTargetType
  target_id: number
  target_label: string
  created_at: string
  user?: {
    id: number
    name: string
    email: string
    role: string
  } | null
}

type ApiJuryAssignmentHistory = {
  id: number
  event_id: number
  user_id: number | null
  user_name: string
  target_type: JuryTargetType
  target_id: number
  target_label: string
  action: 'assigned' | 'removed'
  actor_name: string
  created_at: string
}

type ApiJuryMember = {
  id: number
  name: string
  email: string
  role: string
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
  current_stage_id: number | null
  draft_answers: ApplicationAnswers | null
  created_at: string
  updated_at: string
  current_stage?: ApiStage | null
  transitions?: ApiApplicationTransition[]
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

// 01.07 преобразование этапа отбора из ответа API
function mapApiStage(item: ApiStage): SelectionStage {
  return {
    id: String(item.id),
    eventId: String(item.event_id),
    title: item.title,
    sortOrder: item.sort_order,
    startsAt: item.starts_at,
    endsAt: item.ends_at,
    description: item.description,
    allowedStatuses: item.allowed_statuses ?? [],
  }
}

// 01.07 преобразование записи истории переходов заявки из ответа API
function mapApiApplicationTransition(
  item: ApiApplicationTransition,
): ApplicationTransition {
  return {
    id: String(item.id),
    applicationId: String(item.application_id),
    fromStageTitle: item.from_stage_title,
    toStageTitle: item.to_stage_title,
    fromStatus: item.from_status,
    toStatus: item.to_status,
    action: item.action,
    userName: item.user?.name ?? 'Пользователь удален',
    userRole: item.user?.role ?? '',
    createdAt: item.created_at,
  }
}

// 01.09 преобразование критерия оценивания из ответа API
function mapApiEvaluationCriterionItem(
  item: ApiEvaluationCriterion,
): EvaluationCriterionItem {
  return {
    id: String(item.id),
    eventId: String(item.event_id),
    targetType: item.target_type,
    targetId: String(item.target_id),
    title: item.title,
    description: item.description,
    maxScore: Number(item.max_score),
    weight: Number(item.weight),
    sortOrder: item.sort_order,
  }
}

function mapApiEvaluationCriterion(
  item: ApiEvaluationCriterion,
): EvaluationCriterion {
  return {
    ...mapApiEvaluationCriterionItem(item),
    locked: Boolean(item.locked),
  }
}

// 01.09 преобразование оценки судьи по критерию из ответа API
function mapApiEvaluationScoreEntry(
  item: ApiEvaluationScoreEntry,
): EvaluationScoreEntry {
  return {
    criterionId: String(item.criterion_id),
    score: item.score !== null && item.score !== undefined ? Number(item.score) : null,
    comment: item.comment,
  }
}

function mapApiJurorEvaluation(item: ApiJurorEvaluation): JurorEvaluation {
  return {
    userId: String(item.user_id),
    userName: item.user_name,
    userEmail: item.user_email,
    scores: (item.scores ?? []).map(mapApiEvaluationScoreEntry),
    total: item.total !== null && item.total !== undefined ? Number(item.total) : null,
  }
}

// 01.09 преобразование сводки оценивания заявки из ответа API
function mapApiApplicationEvaluation(
  item: ApiApplicationEvaluation,
): ApplicationEvaluation {
  return {
    applicationId: String(item.application_id),
    applicationStatus: item.application_status,
    nominationId: String(item.nomination_id),
    nominationTitle: item.nomination_title,
    userName: item.user_name,
    userEmail: item.user_email,
    currentStageId:
      item.current_stage_id !== null && item.current_stage_id !== undefined
        ? String(item.current_stage_id)
        : null,
    currentStageTitle: item.current_stage_title,
    targetType: item.target_type,
    targetId:
      item.target_id !== null && item.target_id !== undefined
        ? String(item.target_id)
        : null,
    criteria: (item.criteria ?? []).map(mapApiEvaluationCriterionItem),
    weightSum: Number(item.weight_sum),
    assignedJurorsCount: item.assigned_jurors_count,
    requiredScores: item.required_scores,
    submittedScores: item.submitted_scores,
    isComplete: Boolean(item.is_complete),
    finalScore:
      item.final_score !== null && item.final_score !== undefined
        ? Number(item.final_score)
        : null,
    jurors: (item.jurors ?? []).map(mapApiJurorEvaluation),
    myScores: (item.my_scores ?? []).map(mapApiEvaluationScoreEntry),
  }
}

// 01.08 преобразование назначения жюри из ответа API
function mapApiJuryAssignment(item: ApiJuryAssignment): JuryAssignment {
  return {
    id: String(item.id),
    eventId: String(item.event_id),
    userId: String(item.user_id),
    userName: item.user?.name ?? 'Пользователь удален',
    userEmail: item.user?.email ?? '',
    targetType: item.target_type,
    targetId: String(item.target_id),
    targetLabel: item.target_label,
    createdAt: item.created_at,
  }
}

// 01.08 преобразование записи истории назначений жюри из ответа API
function mapApiJuryAssignmentHistory(
  item: ApiJuryAssignmentHistory,
): JuryAssignmentHistory {
  return {
    id: String(item.id),
    eventId: String(item.event_id),
    userId: item.user_id !== null ? String(item.user_id) : '',
    userName: item.user_name,
    targetType: item.target_type,
    targetId: String(item.target_id),
    targetLabel: item.target_label,
    action: item.action,
    actorName: item.actor_name,
    createdAt: item.created_at,
  }
}

// 01.08 преобразование профиля члена жюри из ответа API
function mapApiJuryMember(item: ApiJuryMember): JuryMember {
  return {
    id: String(item.id),
    name: item.name,
    email: item.email,
    role: item.role as JuryMember['role'],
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
    currentStageId:
      item.current_stage_id !== null && item.current_stage_id !== undefined
        ? String(item.current_stage_id)
        : null,
    currentStageTitle: item.current_stage?.title ?? '',
    draftAnswers: item.draft_answers ?? {},
    userName: item.user?.name ?? 'Участник',
    userEmail: item.user?.email ?? '',
    nominationTitle: item.nomination?.title ?? 'Номинация',
    nominationCategory: item.nomination?.category ?? '',
    versions: (item.versions ?? []).map(mapApiApplicationVersion),
    transitions: (item.transitions ?? []).map(mapApiApplicationTransition),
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

// 01.07 список этапов отбора выбранного мероприятия
export async function getStagesRequest(
  token: string,
  eventId: string,
): Promise<SelectionStage[]> {
  const result = await apiRequest<{ data: ApiStage[] }>(
    `/events/${eventId}/stages`,
    { method: 'GET' },
    token,
  )
  return result.data.map(mapApiStage)
}

// 01.07 создание этапа отбора в последовательности мероприятия
export async function createStageRequest(
  token: string,
  eventId: string,
  payload: StagePayload,
): Promise<SelectionStage> {
  const result = await apiRequest<{ data: ApiStage }>(
    `/events/${eventId}/stages`,
    {
      method: 'POST',
      body: JSON.stringify({
        title: payload.title,
        sort_order: payload.sortOrder,
        starts_at: payload.startsAt,
        ends_at: payload.endsAt,
        description: payload.description,
        allowed_statuses: payload.allowedStatuses,
      }),
    },
    token,
  )
  return mapApiStage(result.data)
}

// 01.07 изменение этапа отбора
export async function updateStageRequest(
  token: string,
  stageId: string,
  payload: StagePayload,
): Promise<SelectionStage> {
  const result = await apiRequest<{ data: ApiStage }>(
    `/stages/${stageId}`,
    {
      method: 'PUT',
      body: JSON.stringify({
        title: payload.title,
        sort_order: payload.sortOrder,
        starts_at: payload.startsAt,
        ends_at: payload.endsAt,
        description: payload.description,
        allowed_statuses: payload.allowedStatuses,
      }),
    },
    token,
  )
  return mapApiStage(result.data)
}

// 01.07 удаление этапа отбора
export async function deleteStageRequest(
  token: string,
  stageId: string,
): Promise<void> {
  await apiRequest(`/stages/${stageId}`, { method: 'DELETE' }, token)
}

// 01.07 переход заявки на следующий этап, возврат на исправление или отклонение
export async function transitionApplicationRequest(
  token: string,
  applicationId: string,
  payload: ApplicationTransitionPayload,
): Promise<ApplicationItem> {
  const result = await apiRequest<{ data: ApiApplication }>(
    `/applications/${applicationId}/transition`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        action: payload.action,
        stage_id: payload.stageId ? Number(payload.stageId) : null,
        status: payload.status ?? null,
      }),
    },
    token,
  )
  return mapApiApplication(result.data)
}

// 01.08 список назначений жюри мероприятия: организатор получает все назначения, историю и профили жюри, член жюри только свои назначения
export async function getJuryAssignmentsRequest(
  token: string,
  eventId: string,
): Promise<JuryAssignmentsResult> {
  const result = await apiRequest<{
    data: ApiJuryAssignment[]
    history: ApiJuryAssignmentHistory[]
    jury_members: ApiJuryMember[]
  }>(
    `/events/${eventId}/jury-assignments`,
    { method: 'GET' },
    token,
  )

  return {
    assignments: result.data.map(mapApiJuryAssignment),
    history: (result.history ?? []).map(mapApiJuryAssignmentHistory),
    juryMembers: (result.jury_members ?? []).map(mapApiJuryMember),
  }
}

// 01.08 выдача нового назначения члену жюри
export async function createJuryAssignmentRequest(
  token: string,
  eventId: string,
  payload: JuryAssignmentPayload,
): Promise<JuryAssignment> {
  const result = await apiRequest<{ data: ApiJuryAssignment }>(
    `/events/${eventId}/jury-assignments`,
    {
      method: 'POST',
      body: JSON.stringify({
        jury_user_id: Number(payload.juryUserId),
        target_type: payload.targetType,
        target_id: Number(payload.targetId),
      }),
    },
    token,
  )
  return mapApiJuryAssignment(result.data)
}

// 01.08 снятие назначения члена жюри с сохранением записи в истории
export async function deleteJuryAssignmentRequest(
  token: string,
  assignmentId: string,
): Promise<void> {
  await apiRequest(
    `/jury-assignments/${assignmentId}`,
    { method: 'DELETE' },
    token,
  )
}

// 01.09 список критериев оценивания выбранного мероприятия
export async function getEvaluationCriteriaRequest(
  token: string,
  eventId: string,
): Promise<EvaluationCriterion[]> {
  const result = await apiRequest<{ data: ApiEvaluationCriterion[] }>(
    `/events/${eventId}/evaluation-criteria`,
    { method: 'GET' },
    token,
  )
  return result.data.map(mapApiEvaluationCriterion)
}

// 01.09 создание критерия оценивания для номинации или этапа
export async function createEvaluationCriterionRequest(
  token: string,
  eventId: string,
  payload: EvaluationCriterionPayload,
): Promise<EvaluationCriterion> {
  const result = await apiRequest<{ data: ApiEvaluationCriterion }>(
    `/events/${eventId}/evaluation-criteria`,
    {
      method: 'POST',
      body: JSON.stringify({
        target_type: payload.targetType,
        target_id: Number(payload.targetId),
        title: payload.title,
        description: payload.description,
        max_score: payload.maxScore,
        weight: payload.weight,
      }),
    },
    token,
  )
  return mapApiEvaluationCriterion(result.data)
}

// 01.09 изменение названия, описания, максимума и веса критерия
export async function updateEvaluationCriterionRequest(
  token: string,
  criterionId: string,
  payload: EvaluationCriterionUpdatePayload,
): Promise<EvaluationCriterion> {
  const result = await apiRequest<{ data: ApiEvaluationCriterion }>(
    `/evaluation-criteria/${criterionId}`,
    {
      method: 'PUT',
      body: JSON.stringify({
        title: payload.title,
        description: payload.description,
        max_score: payload.maxScore,
        weight: payload.weight,
      }),
    },
    token,
  )
  return mapApiEvaluationCriterion(result.data)
}

// 01.09 удаление критерия до начала оценивания
export async function deleteEvaluationCriterionRequest(
  token: string,
  criterionId: string,
): Promise<void> {
  await apiRequest(
    `/evaluation-criteria/${criterionId}`,
    { method: 'DELETE' },
    token,
  )
}

// 01.09 сводки оценивания по заявкам мероприятия: организатору все оценки, судье только свои
export async function getEvaluationsRequest(
  token: string,
  eventId: string,
): Promise<ApplicationEvaluation[]> {
  const result = await apiRequest<{ data: ApiApplicationEvaluation[] }>(
    `/events/${eventId}/evaluations`,
    { method: 'GET' },
    token,
  )
  return result.data.map(mapApiApplicationEvaluation)
}

// 01.09 сохранение баллов и комментариев судьи по критериям заявки
export async function saveEvaluationScoresRequest(
  token: string,
  applicationId: string,
  scores: EvaluationScorePayload[],
): Promise<ApplicationEvaluation> {
  const result = await apiRequest<{ data: ApiApplicationEvaluation }>(
    `/applications/${applicationId}/evaluation-scores`,
    {
      method: 'PUT',
      body: JSON.stringify({
        scores: scores.map((item) => ({
          criterion_id: Number(item.criterionId),
          score: item.score,
          comment: item.comment,
        })),
      }),
    },
    token,
  )
  return mapApiApplicationEvaluation(result.data)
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
