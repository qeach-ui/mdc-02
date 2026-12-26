// 01.06 типы данных для заявок участников, их статусов, файлов и сохраненных версий

export type ApplicationStatus =
  | 'Черновик'
  | 'На проверке'
  | 'На исправлении'
  | 'Принята'
  | 'Отклонена'

export const ORGANIZER_STATUS_OPTIONS: ApplicationStatus[] = [
  'На проверке',
  'На исправлении',
  'Принята',
  'Отклонена',
]

export type ApplicationFileValue = {
  name: string
  path: string
  size: number
}

export type ApplicationAnswerValue =
  | string
  | boolean
  | ApplicationFileValue
  | null

export type ApplicationAnswers = Record<string, ApplicationAnswerValue>

export type ApplicationVersion = {
  id: string
  applicationId: string
  versionNumber: number
  answers: ApplicationAnswers
  createdAt: string
}

export type ApplicationItem = {
  id: string
  eventId: string
  nominationId: string
  userId: string
  status: ApplicationStatus
  draftAnswers: ApplicationAnswers
  userName: string
  userEmail: string
  nominationTitle: string
  nominationCategory: string
  versions: ApplicationVersion[]
  createdAt: string
  updatedAt: string
}
