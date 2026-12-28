// 01.08 раздел жюри: организатор выдает и снимает назначения на номинации, этапы и заявки и видит историю, член жюри видит только доступные ему заявки и файлы
// 01.09 добавлены критерии оценивания, выставление баллов судьями и сводка итогов по заявкам

import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import type {
  EvaluationCriterionPayload,
  EvaluationCriterionUpdatePayload,
  EvaluationScorePayload,
  JuryAssignmentPayload,
} from '../services/api'
import type {
  ApplicationItem,
  ApplicationStatus,
} from '../types/application'
import type {
  ApplicationEvaluation,
  EvaluationCriterion,
} from '../types/evaluation'
import type { FormFieldItem, Nomination } from '../types/nomination'
import type { SelectionStage } from '../types/stage'
import type { User } from '../types/auth'
import {
  JURY_TARGET_LABELS,
  type JuryAssignment,
  type JuryAssignmentHistory,
  type JuryMember,
  type JuryTargetType,
} from '../types/jury'
import { VersionCard } from './ApplicationsSection'
import { CriteriaPanel } from './CriteriaPanel'
import { EvaluationsPanel } from './EvaluationsPanel'
import './ApplicationsSection.css'
import './JurySection.css'

type JurySectionProps = {
  eventName: string
  hasActiveEvent: boolean
  activeEventId: string
  currentUser: User
  canManage: boolean
  juryMembers: JuryMember[]
  assignments: JuryAssignment[]
  history: JuryAssignmentHistory[]
  isLoadingAssignments: boolean
  assignmentsError: string
  nominations: Nomination[]
  stages: SelectionStage[]
  applications: ApplicationItem[]
  isLoadingApplications: boolean
  applicationsError: string
  criteria: EvaluationCriterion[]
  isLoadingCriteria: boolean
  criteriaError: string
  evaluations: ApplicationEvaluation[]
  isLoadingEvaluations: boolean
  evaluationsError: string
  onRefresh: () => void
  onCreateAssignment: (payload: JuryAssignmentPayload) => Promise<void>
  onDeleteAssignment: (assignmentId: string) => Promise<void>
  onCreateCriterion: (payload: EvaluationCriterionPayload) => Promise<void>
  onUpdateCriterion: (
    criterionId: string,
    payload: EvaluationCriterionUpdatePayload,
  ) => Promise<void>
  onDeleteCriterion: (criterionId: string) => Promise<void>
  onSaveScores: (
    applicationId: string,
    scores: EvaluationScorePayload[],
  ) => Promise<void>
  onDownloadFile: (versionId: string, fieldId: string) => Promise<Blob>
}

const TARGET_TYPES: JuryTargetType[] = ['nomination', 'stage', 'application']

const ASSIGNMENT_ACTION_LABELS: Record<string, string> = {
  assigned: 'Назначение',
  removed: 'Снятие назначения',
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function getStatusClass(status: ApplicationStatus): string {
  const modifiers: Record<ApplicationStatus, string> = {
    Черновик: 'draft',
    'На проверке': 'review',
    'На исправлении': 'revision',
    Принята: 'accepted',
    Отклонена: 'rejected',
  }
  return `application-status application-status--${modifiers[status]}`
}

export function JurySection({
  eventName,
  hasActiveEvent,
  activeEventId,
  currentUser,
  canManage,
  juryMembers,
  assignments,
  history,
  isLoadingAssignments,
  assignmentsError,
  nominations,
  stages,
  applications,
  isLoadingApplications,
  applicationsError,
  criteria,
  isLoadingCriteria,
  criteriaError,
  evaluations,
  isLoadingEvaluations,
  evaluationsError,
  onRefresh,
  onCreateAssignment,
  onDeleteAssignment,
  onCreateCriterion,
  onUpdateCriterion,
  onDeleteCriterion,
  onSaveScores,
  onDownloadFile,
}: JurySectionProps) {
  const isJury = currentUser.role === 'jury'

  const [juryUserId, setJuryUserId] = useState('')
  const [targetType, setTargetType] = useState<JuryTargetType>('nomination')
  const [targetId, setTargetId] = useState('')
  const [formError, setFormError] = useState('')
  const [formMessage, setFormMessage] = useState('')
  const [actionError, setActionError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [deletingId, setDeletingId] = useState('')
  const [selectedApplicationId, setSelectedApplicationId] = useState('')

  useEffect(() => {
    setJuryUserId('')
    setTargetType('nomination')
    setTargetId('')
    setFormError('')
    setFormMessage('')
    setActionError('')
    setSelectedApplicationId('')
  }, [activeEventId])

  useEffect(() => {
    if (
      selectedApplicationId &&
      !applications.some((item) => item.id === selectedApplicationId)
    ) {
      setSelectedApplicationId('')
    }
  }, [applications, selectedApplicationId])

  function getTargetOptions(type: JuryTargetType): { id: string; label: string }[] {
    if (type === 'nomination') {
      return nominations.map((nomination) => ({
        id: nomination.id,
        label: `${nomination.category}: ${nomination.title}`,
      }))
    }

    if (type === 'stage') {
      return stages.map((stage) => ({
        id: stage.id,
        label: `Этап ${stage.sortOrder}: ${stage.title}`,
      }))
    }

    return applications.map((application) => ({
      id: application.id,
      label: `Заявка №${application.id}: ${application.userName} — ${application.nominationTitle}`,
    }))
  }

  const targetOptions = getTargetOptions(targetType)
  const selectedApplication = isJury
    ? (applications.find((item) => item.id === selectedApplicationId) ??
      applications[0] ??
      null)
    : null

  function handleTargetTypeChange(nextType: JuryTargetType) {
    setTargetType(nextType)
    setTargetId('')
    setFormError('')
    setFormMessage('')
  }

  async function handleCreateAssignment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError('')
    setFormMessage('')

    if (!juryUserId) {
      setFormError('Выберите члена жюри.')
      return
    }

    if (!targetId) {
      setFormError('Выберите объект назначения.')
      return
    }

    setIsSaving(true)
    try {
      await onCreateAssignment({
        juryUserId,
        targetType,
        targetId,
      })
      setTargetId('')
      setFormMessage('Назначение добавлено и сохранено в истории.')
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Не удалось создать назначение.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  async function handleDeleteAssignment(assignment: JuryAssignment) {
    if (
      !window.confirm(
        `Снять назначение с ${assignment.userName} на объект «${assignment.targetLabel}»?`,
      )
    ) {
      return
    }

    setActionError('')
    setDeletingId(assignment.id)

    try {
      await onDeleteAssignment(assignment.id)
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Не удалось снять назначение.',
      )
    } finally {
      setDeletingId('')
    }
  }

  if (!canManage && !isJury) {
    return (
      <div className="applications-empty">
        Раздел жюри доступен организаторам и членам жюри.
      </div>
    )
  }

  if (!hasActiveEvent) {
    return (
      <div className="applications-empty">
        Сначала выберите или создайте мероприятие в разделе «Мероприятия».
      </div>
    )
  }

  if (canManage) {
    return (
      <div className="applications-wrapper">
        <div className="applications-context-bar">
          <div className="applications-context-bar__event">
            Мероприятие: <strong>{eventName}</strong>
          </div>
          <button type="button" className="applications-btn" onClick={onRefresh}>
            Обновить данные жюри
          </button>
        </div>

        <section className="jury-panel">
          <div className="jury-panel__header">
            <div>
              <h3 className="jury-panel__title">Назначения жюри</h3>
              <p className="jury-panel__subtitle">
                Член жюри получает доступ только к заявкам выбранной номинации, этапа или отдельной заявки.
              </p>
            </div>
          </div>

          {isLoadingAssignments ? (
            <div className="applications-empty">Загрузка назначений...</div>
          ) : assignmentsError ? (
            <div className="applications-error">{assignmentsError}</div>
          ) : (
            <>
              <form className="jury-form" onSubmit={handleCreateAssignment}>
                <div className="jury-form__grid">
                  <label className="jury-form__field">
                    <span>Член жюри</span>
                    <select
                      value={juryUserId}
                      onChange={(e) => {
                        setJuryUserId(e.currentTarget.value)
                        setFormError('')
                        setFormMessage('')
                      }}
                    >
                      <option value="">— Выберите члена жюри —</option>
                      {juryMembers.map((member) => (
                        <option key={member.id} value={member.id}>
                          {member.name} ({member.email})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="jury-form__field">
                    <span>Область назначения</span>
                    <select
                      value={targetType}
                      onChange={(e) =>
                        handleTargetTypeChange(
                          e.currentTarget.value as JuryTargetType,
                        )
                      }
                    >
                      {TARGET_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {JURY_TARGET_LABELS[type]}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="jury-form__field">
                    <span>Объект назначения</span>
                    <select
                      value={targetId}
                      onChange={(e) => {
                        setTargetId(e.currentTarget.value)
                        setFormError('')
                        setFormMessage('')
                      }}
                    >
                      <option value="">— Выберите объект —</option>
                      {targetOptions.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {juryMembers.length === 0 ? (
                  <p className="jury-form__hint">
                    В системе нет пользователей с ролью члена жюри.
                  </p>
                ) : null}

                {targetOptions.length === 0 ? (
                  <p className="jury-form__hint">
                    Для выбранной области у мероприятия пока нет доступных объектов.
                  </p>
                ) : null}

                {formError ? (
                  <div className="applications-error">{formError}</div>
                ) : null}
                {formMessage ? (
                  <div className="applications-success">{formMessage}</div>
                ) : null}

                <div className="jury-form__actions">
                  <button
                    type="submit"
                    className="applications-btn applications-btn--primary"
                    disabled={
                      isSaving ||
                      juryMembers.length === 0 ||
                      targetOptions.length === 0
                    }
                  >
                    {isSaving ? 'Сохранение...' : 'Назначить'}
                  </button>
                </div>
              </form>

              {actionError ? (
                <div className="applications-error">{actionError}</div>
              ) : null}

              {assignments.length === 0 ? (
                <div className="applications-empty">
                  Для мероприятия еще нет назначений жюри.
                </div>
              ) : (
                <ul className="jury-assignment-list">
                  {assignments.map((assignment) => (
                    <li key={assignment.id} className="jury-assignment-card">
                      <div className="jury-assignment-card__main">
                        <div className="jury-assignment-card__person">
                          <strong>{assignment.userName}</strong>
                          <span>{assignment.userEmail}</span>
                        </div>
                        <div className="jury-assignment-card__target">
                          <span className="jury-target-badge">
                            {JURY_TARGET_LABELS[assignment.targetType]}
                          </span>
                          <span>{assignment.targetLabel}</span>
                        </div>
                        <div className="jury-assignment-card__meta">
                          Назначено: {formatDate(assignment.createdAt)}
                        </div>
                      </div>

                      <button
                        type="button"
                        className="applications-btn applications-btn--danger"
                        disabled={deletingId === assignment.id}
                        onClick={() => void handleDeleteAssignment(assignment)}
                      >
                        {deletingId === assignment.id
                          ? 'Снятие...'
                          : 'Снять назначение'}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </section>

        {/* 01.09 настройка критериев оценивания для номинации или этапа с контролем суммы весов 100 */}
        <CriteriaPanel
          nominations={nominations}
          stages={stages}
          criteria={criteria}
          isLoading={isLoadingCriteria}
          error={criteriaError}
          onCreateCriterion={onCreateCriterion}
          onUpdateCriterion={onUpdateCriterion}
          onDeleteCriterion={onDeleteCriterion}
        />

        {/* 01.09 сводка оценок жюри и итог по весам только после заполнения всех обязательных оценок */}
        <EvaluationsPanel
          canManage
          evaluations={evaluations}
          isLoading={isLoadingEvaluations}
          error={evaluationsError}
          onSaveScores={onSaveScores}
        />

        <section className="jury-panel">
          <h3 className="jury-panel__title">История назначений</h3>
          {isLoadingAssignments ? null : history.length === 0 ? (
            <div className="applications-empty">
              История назначений пока пуста.
            </div>
          ) : (
            <ul className="jury-history-list">
              {history.map((item) => (
                <li key={item.id} className="jury-history-item">
                  <div className="jury-history-item__top">
                    <strong>
                      {ASSIGNMENT_ACTION_LABELS[item.action] ?? item.action}
                    </strong>
                    <span>{formatDate(item.createdAt)}</span>
                  </div>
                  <div className="jury-history-item__meta">
                    Член жюри: {item.userName}
                  </div>
                  <div className="jury-history-item__meta">
                    Объект: {JURY_TARGET_LABELS[item.targetType]} · {item.targetLabel}
                  </div>
                  <div className="jury-history-item__meta">
                    Изменил: {item.actorName}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    )
  }

  return (
    <div className="applications-wrapper">
      <div className="applications-context-bar">
        <div className="applications-context-bar__event">
          Мероприятие: <strong>{eventName}</strong>
        </div>
        <button type="button" className="applications-btn" onClick={onRefresh}>
          Обновить данные
        </button>
      </div>

      {isLoadingAssignments ? (
        <div className="applications-empty">Загрузка назначений...</div>
      ) : assignmentsError ? (
        <div className="applications-error">{assignmentsError}</div>
      ) : (
        <section className="jury-panel">
          <h3 className="jury-panel__title">Ваши назначения</h3>
          {assignments.length === 0 ? (
            <div className="applications-empty">
              Вам пока не назначены номинации, этапы или заявки этого мероприятия.
            </div>
          ) : (
            <ul className="jury-my-assignments">
              {assignments.map((assignment) => (
                <li key={assignment.id} className="jury-my-assignment">
                  <span className="jury-target-badge">
                    {JURY_TARGET_LABELS[assignment.targetType]}
                  </span>
                  <span>{assignment.targetLabel}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* 01.09 судья выставляет баллы и комментарии только по назначенным ему заявкам */}
      {isLoadingAssignments || assignmentsError || assignments.length === 0 ? null : (
        <EvaluationsPanel
          canManage={false}
          evaluations={evaluations}
          isLoading={isLoadingEvaluations}
          error={evaluationsError}
          onSaveScores={onSaveScores}
        />
      )}

      {isLoadingAssignments || assignmentsError ? null : assignments.length === 0 ? null : (
        <section className="jury-panel">
          <div>
            <h3 className="jury-panel__title">Доступные заявки</h3>
            <p className="jury-panel__subtitle">
              Показаны только заявки, которые входят в ваши назначения. Изменять статусы и этапы может только организатор.
            </p>
          </div>

          {isLoadingApplications ? (
            <div className="applications-empty">Загрузка заявок...</div>
          ) : applicationsError ? (
            <div className="applications-error">{applicationsError}</div>
          ) : applications.length === 0 ? (
            <div className="applications-empty">
              По вашим назначениям пока нет поданных заявок.
            </div>
          ) : (
            <div className="applications-layout">
              <div className="applications-list-col">
                <h3 className="applications-col-title">Заявки для просмотра</h3>
                <div className="applications-list">
                  {applications.map((application) => {
                    const isSelected =
                      selectedApplication?.id === application.id

                    return (
                      <article
                        key={application.id}
                        className={
                          isSelected
                            ? 'application-card application-card--active'
                            : 'application-card'
                        }
                      >
                        <div className="application-card__top">
                          <span className="application-card__nomination">
                            {application.nominationTitle}
                          </span>
                          <span className={getStatusClass(application.status)}>
                            {application.status}
                          </span>
                        </div>

                        <h4 className="application-card__user">
                          {application.userName}
                        </h4>
                        <p className="application-card__meta">
                          {application.userEmail}
                        </p>
                        <p className="application-card__meta">
                          {application.currentStageTitle
                            ? `Этап: ${application.currentStageTitle} · `
                            : ''}
                          Версий: {application.versions.length}
                        </p>

                        <button
                          type="button"
                          className={
                            isSelected
                              ? 'applications-btn applications-btn--primary'
                              : 'applications-btn'
                          }
                          onClick={() =>
                            setSelectedApplicationId(application.id)
                          }
                        >
                          {isSelected ? 'Выбрана' : 'Открыть'}
                        </button>
                      </article>
                    )
                  })}
                </div>
              </div>

              {selectedApplication ? (
                <div className="application-details-col">
                  <div className="application-details">
                    <div className="application-details__header">
                      <div>
                        <div className="application-details__eyebrow">
                          Материалы заявки
                        </div>
                        <h3 className="application-details__title">
                          {selectedApplication.nominationTitle}
                        </h3>
                        <p className="application-details__user">
                          {selectedApplication.userName} ({selectedApplication.userEmail})
                        </p>
                      </div>
                      <span className={getStatusClass(selectedApplication.status)}>
                        {selectedApplication.status}
                      </span>
                    </div>

                    {selectedApplication.currentStageTitle ? (
                      <div className="application-form__notice">
                        Текущий этап: {selectedApplication.currentStageTitle}
                      </div>
                    ) : null}

                    <div className="application-history">
                      <h4>Версии заявки</h4>
                      {selectedApplication.versions.map((version) => {
                        const formFields: FormFieldItem[] =
                          nominations.find(
                            (item) =>
                              item.id === selectedApplication.nominationId,
                          )?.formFields ?? []

                        return (
                          <VersionCard
                            key={version.id}
                            version={version}
                            formFields={formFields}
                            onDownloadFile={onDownloadFile}
                          />
                        )
                      })}
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
