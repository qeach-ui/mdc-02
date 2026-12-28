// 01.09 панель оценивания: судья выставляет баллы и комментарии по доступным заявкам, организатор видит сводку и итог только после всех обязательных оценок

import { useEffect, useState } from 'react'
import type { EvaluationScorePayload } from '../services/api'
import type {
  ApplicationEvaluation,
  EvaluationCriterionItem,
  EvaluationScoreEntry,
} from '../types/evaluation'
import { EVALUATION_TARGET_LABELS } from '../types/evaluation'
import './EvaluationPanels.css'

type EvaluationsPanelProps = {
  canManage: boolean
  evaluations: ApplicationEvaluation[]
  isLoading: boolean
  error: string
  onSaveScores: (
    applicationId: string,
    scores: EvaluationScorePayload[],
  ) => Promise<void>
}

function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '0'
  return String(Math.round(value * 100) / 100)
}

function findScore(
  scores: EvaluationScoreEntry[],
  criterionId: string,
): EvaluationScoreEntry | null {
  return scores.find((item) => item.criterionId === criterionId) ?? null
}

type DraftInput = {
  score: string
  comment: string
}

function buildDrafts(
  criteria: EvaluationCriterionItem[],
  scores: EvaluationScoreEntry[],
): Record<string, DraftInput> {
  const drafts: Record<string, DraftInput> = {}

  criteria.forEach((criterion) => {
    const entry = findScore(scores, criterion.id)
    drafts[criterion.id] = {
      score:
        entry && entry.score !== null && entry.score !== undefined
          ? String(entry.score)
          : '',
      comment: entry?.comment ?? '',
    }
  })

  return drafts
}

export function EvaluationsPanel({
  canManage,
  evaluations,
  isLoading,
  error,
  onSaveScores,
}: EvaluationsPanelProps) {
  const [selectedApplicationId, setSelectedApplicationId] = useState('')
  const [drafts, setDrafts] = useState<Record<string, DraftInput>>({})
  const [formError, setFormError] = useState('')
  const [formMessage, setFormMessage] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const selectedEvaluation =
    evaluations.find((item) => item.applicationId === selectedApplicationId) ??
    evaluations[0] ??
    null

  useEffect(() => {
    if (
      selectedApplicationId &&
      !evaluations.some((item) => item.applicationId === selectedApplicationId)
    ) {
      setSelectedApplicationId('')
    }
  }, [evaluations, selectedApplicationId])

  useEffect(() => {
    if (canManage || !selectedEvaluation) {
      setDrafts({})
      return
    }

    setDrafts(buildDrafts(selectedEvaluation.criteria, selectedEvaluation.myScores))
    setFormError('')
    setFormMessage('')
  }, [
    canManage,
    selectedEvaluation?.applicationId,
    selectedEvaluation?.submittedScores,
  ])

  if (!canManage && evaluations.length === 0 && !isLoading && !error) {
    return null
  }

  function updateDraft(
    criterionId: string,
    field: keyof DraftInput,
    value: string,
  ) {
    setDrafts((prev) => ({
      ...prev,
      [criterionId]: {
        score: prev[criterionId]?.score ?? '',
        comment: prev[criterionId]?.comment ?? '',
        [field]: value,
      },
    }))
    setFormError('')
    setFormMessage('')
  }

  async function handleSave(application: ApplicationEvaluation) {
    setFormError('')
    setFormMessage('')

    if (application.criteria.length === 0) {
      setFormError('Для заявки не настроены критерии оценивания.')
      return
    }

    if (Math.abs(application.weightSum - 100) > 0.001) {
      setFormError(
        `Сумма весов критериев этой заявки равна ${formatNumber(application.weightSum)} вместо 100. Оценивание недоступно.`,
      )
      return
    }

    const payload: EvaluationScorePayload[] = []

    for (const criterion of application.criteria) {
      const draft = drafts[criterion.id] ?? { score: '', comment: '' }
      const scoreText = draft.score.trim()
      const commentText = draft.comment.trim()

      if (!scoreText) {
        if (commentText) {
          setFormError(
            `Укажите балл по критерию «${criterion.title}», чтобы сохранить комментарий.`,
          )
          return
        }
        continue
      }

      const parsedScore = Number(scoreText)

      if (!Number.isFinite(parsedScore) || parsedScore < 0) {
        setFormError(
          `Балл по критерию «${criterion.title}» должен быть неотрицательным числом.`,
        )
        return
      }

      if (parsedScore > criterion.maxScore + 0.0001) {
        setFormError(
          `Балл по критерию «${criterion.title}» не может превышать ${formatNumber(criterion.maxScore)}.`,
        )
        return
      }

      payload.push({
        criterionId: criterion.id,
        score: parsedScore,
        comment: commentText,
      })
    }

    if (payload.length === 0) {
      setFormError('Укажите хотя бы один балл по критериям заявки.')
      return
    }

    setIsSaving(true)
    try {
      await onSaveScores(application.applicationId, payload)
      setFormMessage('Баллы сохранены.')
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Не удалось сохранить баллы.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <section className="jury-panel">
      <div className="jury-panel__header">
        <div>
          <h3 className="jury-panel__title">
            {canManage ? 'Оценивание заявок' : 'Ваши оценки'}
          </h3>
          <p className="jury-panel__subtitle">
            {canManage
              ? 'Итог по весам рассчитывается только после заполнения всех обязательных оценок по критериям.'
              : 'Выставляйте баллы и комментарии только по доступным вам заявкам. Незаполненная оценка не считается нулем.'}
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="applications-empty">Загрузка оценок...</div>
      ) : error ? (
        <div className="applications-error">{error}</div>
      ) : evaluations.length === 0 ? (
        <div className="applications-empty">
          {canManage
            ? 'Для мероприятия пока нет поданных заявок с настроенными критериями.'
            : 'По вашим назначениям пока нет заявок для оценивания.'}
        </div>
      ) : canManage ? (
        <div className="evaluation-list">
          {evaluations.map((item) => (
            <article key={item.applicationId} className="evaluation-card">
              <div className="evaluation-card__top">
                <div>
                  <h4 className="evaluation-card__title">
                    Заявка №{item.applicationId} · {item.nominationTitle}
                  </h4>
                  <p className="evaluation-card__meta">
                    Участник: {item.userName} ({item.userEmail})
                    {item.currentStageTitle
                      ? ` · Этап: ${item.currentStageTitle}`
                      : ''}
                  </p>
                </div>
                <span
                  className={
                    item.isComplete
                      ? 'evaluation-progress evaluation-progress--complete'
                      : 'evaluation-progress evaluation-progress--pending'
                  }
                >
                  Оценок: {item.submittedScores} из {item.requiredScores}
                </span>
              </div>

              <div className="evaluation-card__meta-row">
                <span className="jury-target-badge">
                  {item.targetType
                    ? EVALUATION_TARGET_LABELS[item.targetType]
                    : 'Критерии не настроены'}
                </span>
                <span>Сумма весов: {formatNumber(item.weightSum)} из 100</span>
                <span>Судей назначено: {item.assignedJurorsCount}</span>
                {item.isComplete && item.finalScore !== null ? (
                  <strong className="evaluation-total">
                    Итог: {formatNumber(item.finalScore)}
                  </strong>
                ) : (
                  <span className="evaluation-total evaluation-total--pending">
                    Итог не рассчитан: заполнено {item.submittedScores} из{' '}
                    {item.requiredScores} обязательных оценок
                  </span>
                )}
              </div>

              {item.criteria.length === 0 ? (
                <div className="applications-empty">
                  Для этой заявки не заданы критерии оценивания.
                </div>
              ) : (
                <div className="evaluation-details">
                  <div className="evaluation-rubric">
                    <h5 className="evaluation-subtitle">Критерии</h5>
                    <ul className="evaluation-rubric__list">
                      {item.criteria.map((criterion) => (
                        <li key={criterion.id} className="evaluation-rubric__item">
                          <strong>{criterion.title}</strong>
                          <span>{criterion.description}</span>
                          <span className="evaluation-rubric__meta">
                            Максимум: {formatNumber(criterion.maxScore)} · Вес:{' '}
                            {formatNumber(criterion.weight)} из 100
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="evaluation-jurors">
                    <h5 className="evaluation-subtitle">Оценки жюри</h5>
                    {item.jurors.length === 0 ? (
                      <div className="applications-empty">
                        На заявку пока не назначены судьи.
                      </div>
                    ) : (
                      <div className="evaluation-juror-list">
                        {item.jurors.map((juror) => (
                          <div key={juror.userId} className="evaluation-juror-card">
                            <div className="evaluation-juror-card__top">
                              <strong>{juror.userName}</strong>
                              <span>
                                {juror.total !== null
                                  ? `Итог судьи: ${formatNumber(juror.total)}`
                                  : 'Оценки не завершены'}
                              </span>
                            </div>
                            <ul className="evaluation-juror-card__scores">
                              {item.criteria.map((criterion) => {
                                const scoreEntry = findScore(
                                  juror.scores,
                                  criterion.id,
                                )
                                const scoreValue =
                                  scoreEntry &&
                                  scoreEntry.score !== null &&
                                  scoreEntry.score !== undefined
                                    ? scoreEntry.score
                                    : null

                                return (
                                  <li key={criterion.id}>
                                    <span>{criterion.title}:</span>{' '}
                                    {scoreValue !== null
                                      ? `${formatNumber(scoreValue)} из ${formatNumber(criterion.maxScore)}`
                                      : 'не заполнено'}
                                    {scoreEntry?.comment ? (
                                      <span className="evaluation-comment">
                                        {' '}
                                        — {scoreEntry.comment}
                                      </span>
                                    ) : null}
                                  </li>
                                )
                              })}
                            </ul>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="evaluation-layout">
          <div className="evaluation-list-col">
            <h4 className="applications-col-title">Заявки для оценивания</h4>
            <div className="evaluation-app-list">
              {evaluations.map((item) => {
                const isSelected = selectedEvaluation?.applicationId === item.applicationId

                return (
                  <button
                    key={item.applicationId}
                    type="button"
                    className={
                      isSelected
                        ? 'evaluation-app-btn evaluation-app-btn--active'
                        : 'evaluation-app-btn'
                    }
                    onClick={() => setSelectedApplicationId(item.applicationId)}
                  >
                    <strong>
                      Заявка №{item.applicationId} · {item.nominationTitle}
                    </strong>
                    <span>{item.userName}</span>
                    <span>
                      Мои оценки:{' '}
                      {item.myScores.filter((entry) => entry.score !== null).length}{' '}
                      из {item.criteria.length}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {selectedEvaluation ? (
            <div className="evaluation-form-col">
              <div className="evaluation-form__header">
                <div>
                  <h4 className="evaluation-card__title">
                    Заявка №{selectedEvaluation.applicationId} ·{' '}
                    {selectedEvaluation.nominationTitle}
                  </h4>
                  <p className="evaluation-card__meta">
                    Участник: {selectedEvaluation.userName} (
                    {selectedEvaluation.userEmail})
                    {selectedEvaluation.currentStageTitle
                      ? ` · Этап: ${selectedEvaluation.currentStageTitle}`
                      : ''}
                  </p>
                </div>
                <span
                  className={
                    selectedEvaluation.isComplete
                      ? 'evaluation-progress evaluation-progress--complete'
                      : 'evaluation-progress evaluation-progress--pending'
                  }
                >
                  Всего оценок: {selectedEvaluation.submittedScores} из{' '}
                  {selectedEvaluation.requiredScores}
                </span>
              </div>

              {selectedEvaluation.criteria.length === 0 ? (
                <div className="applications-empty">
                  Для заявки не настроены критерии оценивания.
                </div>
              ) : (
                <>
                  <div className="evaluation-card__meta-row">
                    <span className="jury-target-badge">
                      {selectedEvaluation.targetType
                        ? EVALUATION_TARGET_LABELS[selectedEvaluation.targetType]
                        : 'Критерии не настроены'}
                    </span>
                    <span>
                      Сумма весов: {formatNumber(selectedEvaluation.weightSum)} из 100
                    </span>
                    {selectedEvaluation.isComplete &&
                    selectedEvaluation.finalScore !== null ? (
                      <strong className="evaluation-total">
                        Итог: {formatNumber(selectedEvaluation.finalScore)}
                      </strong>
                    ) : (
                      <span className="evaluation-total evaluation-total--pending">
                        Итог не рассчитан: заполнено{' '}
                        {selectedEvaluation.submittedScores} из{' '}
                        {selectedEvaluation.requiredScores} обязательных оценок
                      </span>
                    )}
                  </div>

                  <div className="evaluation-score-list">
                    {selectedEvaluation.criteria.map((criterion) => {
                      const draft = drafts[criterion.id] ?? {
                        score: '',
                        comment: '',
                      }

                      return (
                        <div key={criterion.id} className="evaluation-score-item">
                          <div className="evaluation-score-item__info">
                            <strong>{criterion.title}</strong>
                            <p>{criterion.description}</p>
                            <span className="evaluation-rubric__meta">
                              Максимум: {formatNumber(criterion.maxScore)} · Вес:{' '}
                              {formatNumber(criterion.weight)} из 100
                            </span>
                          </div>
                          <div className="evaluation-score-item__fields">
                            <label className="jury-form__field">
                              <span>
                                Балл (0 – {formatNumber(criterion.maxScore)})
                              </span>
                              <input
                                type="number"
                                min={0}
                                max={criterion.maxScore}
                                step={0.01}
                                value={draft.score}
                                placeholder="Не заполнено"
                                onChange={(e) =>
                                  updateDraft(
                                    criterion.id,
                                    'score',
                                    e.currentTarget.value,
                                  )
                                }
                              />
                            </label>
                            <label className="jury-form__field">
                              <span>Комментарий</span>
                              <textarea
                                rows={2}
                                value={draft.comment}
                                onChange={(e) =>
                                  updateDraft(
                                    criterion.id,
                                    'comment',
                                    e.currentTarget.value,
                                  )
                                }
                              />
                            </label>
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  {formError ? (
                    <div className="applications-error">{formError}</div>
                  ) : null}
                  {formMessage ? (
                    <div className="applications-success">{formMessage}</div>
                  ) : null}

                  <div className="jury-form__actions">
                    <button
                      type="button"
                      className="applications-btn applications-btn--primary"
                      disabled={isSaving}
                      onClick={() => void handleSave(selectedEvaluation)}
                    >
                      {isSaving ? 'Сохранение...' : 'Сохранить оценки'}
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : null}
        </div>
      )}
    </section>
  )
}
