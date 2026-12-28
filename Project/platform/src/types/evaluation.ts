// 01.09 типы критериев оценивания, баллов судей и сводок по заявкам со шкалой 100

import type { ApplicationStatus } from './application'

export const EVALUATION_SCALE = 100

export type EvaluationTargetType = 'nomination' | 'stage'

export const EVALUATION_TARGET_LABELS: Record<EvaluationTargetType, string> = {
  nomination: 'Номинация',
  stage: 'Этап отбора',
}

export type EvaluationCriterionItem = {
  id: string
  eventId: string
  targetType: EvaluationTargetType
  targetId: string
  title: string
  description: string
  maxScore: number
  weight: number
  sortOrder: number
}

export type EvaluationCriterion = EvaluationCriterionItem & {
  locked: boolean
}

export type EvaluationScoreEntry = {
  criterionId: string
  score: number | null
  comment: string | null
}

export type JurorEvaluation = {
  userId: string
  userName: string
  userEmail: string
  scores: EvaluationScoreEntry[]
  total: number | null
}

export type ApplicationEvaluation = {
  applicationId: string
  applicationStatus: ApplicationStatus
  nominationId: string
  nominationTitle: string
  userName: string
  userEmail: string
  currentStageId: string | null
  currentStageTitle: string | null
  targetType: EvaluationTargetType | null
  targetId: string | null
  criteria: EvaluationCriterionItem[]
  weightSum: number
  assignedJurorsCount: number
  requiredScores: number
  submittedScores: number
  isComplete: boolean
  finalScore: number | null
  jurors: JurorEvaluation[]
  myScores: EvaluationScoreEntry[]
}
