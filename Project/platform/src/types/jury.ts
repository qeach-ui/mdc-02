// 01.08 типы назначений членов жюри на номинации, этапы отбора и отдельные заявки с историей изменений

import type { UserRole } from './auth'

export type JuryTargetType = 'nomination' | 'stage' | 'application'

export const JURY_TARGET_LABELS: Record<JuryTargetType, string> = {
  nomination: 'Номинация',
  stage: 'Этап отбора',
  application: 'Отдельная заявка',
}

export type JuryMember = {
  id: string
  name: string
  email: string
  role: UserRole
}

export type JuryAssignment = {
  id: string
  eventId: string
  userId: string
  userName: string
  userEmail: string
  targetType: JuryTargetType
  targetId: string
  targetLabel: string
  createdAt: string
}

export type JuryAssignmentAction = 'assigned' | 'removed'

export type JuryAssignmentHistory = {
  id: string
  eventId: string
  userId: string
  userName: string
  targetType: JuryTargetType
  targetId: string
  targetLabel: string
  action: JuryAssignmentAction
  actorName: string
  createdAt: string
}
