// 01.07 типы данных для этапов отбора мероприятия и разрешенных на них статусов заявок

import type { ApplicationStatus } from './application'

export const STAGE_STATUS_OPTIONS: ApplicationStatus[] = [
  'На проверке',
  'На исправлении',
  'Принята',
  'Отклонена',
]

export type SelectionStage = {
  id: string
  eventId: string
  title: string
  sortOrder: number
  startsAt: string
  endsAt: string
  description: string
  allowedStatuses: ApplicationStatus[]
}
