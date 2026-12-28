// 01.09 панель критериев оценивания: настройка критериев для номинации или этапа, веса в шкале 100 и блокировка после начала оценивания

import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import type {
  EvaluationCriterionPayload,
  EvaluationCriterionUpdatePayload,
} from '../services/api'
import type { EvaluationCriterion, EvaluationTargetType } from '../types/evaluation'
import { EVALUATION_SCALE, EVALUATION_TARGET_LABELS } from '../types/evaluation'
import type { Nomination } from '../types/nomination'
import type { SelectionStage } from '../types/stage'
import './EvaluationPanels.css'

type CriteriaPanelProps = {
  nominations: Nomination[]
  stages: SelectionStage[]
  criteria: EvaluationCriterion[]
  isLoading: boolean
  error: string
  onCreateCriterion: (payload: EvaluationCriterionPayload) => Promise<void>
  onUpdateCriterion: (
    criterionId: string,
    payload: EvaluationCriterionUpdatePayload,
  ) => Promise<void>
  onDeleteCriterion: (criterionId: string) => Promise<void>
}

const TARGET_TYPES: EvaluationTargetType[] = ['nomination', 'stage']

function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '0'
  return String(Math.round(value * 100) / 100)
}

export function CriteriaPanel({
  nominations,
  stages,
  criteria,
  isLoading,
  error,
  onCreateCriterion,
  onUpdateCriterion,
  onDeleteCriterion,
}: CriteriaPanelProps) {
  const [selectedType, setSelectedType] =
    useState<EvaluationTargetType>('nomination')
  const [selectedId, setSelectedId] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [maxScore, setMaxScore] = useState('')
  const [weight, setWeight] = useState('')
  const [formError, setFormError] = useState('')
  const [actionError, setActionError] = useState('')
  const [actionMessage, setActionMessage] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [deletingId, setDeletingId] = useState('')

  const targetOptions =
    selectedType === 'nomination'
      ? nominations.map((nomination) => ({
          id: nomination.id,
          label: `${nomination.category}: ${nomination.title}`,
        }))
      : [...stages]
          .sort(
            (a, b) =>
              a.sortOrder - b.sortOrder || Number(a.id) - Number(b.id),
          )
          .map((stage) => ({
            id: stage.id,
            label: `Этап ${stage.sortOrder}: ${stage.title}`,
          }))

  useEffect(() => {
    if (!targetOptions.some((option) => option.id === selectedId)) {
      setSelectedId(targetOptions[0]?.id ?? '')
    }
  }, [selectedType, selectedId, nominations, stages])

  const scopeCriteria = criteria
    .filter(
      (criterion) =>
        criterion.targetType === selectedType &&
        criterion.targetId === selectedId,
    )
    .sort(
      (a, b) => a.sortOrder - b.sortOrder || Number(a.id) - Number(b.id),
    )
  const weightSum = scopeCriteria.reduce(
    (sum, criterion) => sum + criterion.weight,
    0,
  )
  const roundedWeightSum = Math.round(weightSum * 100) / 100
  const scopeLocked = scopeCriteria.some((criterion) => criterion.locked)
  const editingCriterion =
    scopeCriteria.find((criterion) => criterion.id === editingId) ?? null

  function resetForm() {
    setEditingId(null)
    setTitle('')
    setDescription('')
    setMaxScore('')
    setWeight('')
    setFormError('')
  }

  function clearMessages() {
    setFormError('')
    setActionError('')
    setActionMessage('')
  }

  function handleTypeChange(nextType: EvaluationTargetType) {
    setSelectedType(nextType)
    setSelectedId('')
    setShowForm(false)
    resetForm()
    clearMessages()
  }

  function handleTargetChange(nextId: string) {
    setSelectedId(nextId)
    setShowForm(false)
    resetForm()
    clearMessages()
  }

  function startCreate() {
    clearMessages()
    resetForm()
    setMaxScore('10')
    setWeight(String(Math.max(0, EVALUATION_SCALE - roundedWeightSum)))
    setShowForm(true)
  }

  function startEdit(criterion: EvaluationCriterion) {
    clearMessages()
    setEditingId(criterion.id)
    setTitle(criterion.title)
    setDescription(criterion.description)
    setMaxScore(String(criterion.maxScore))
    setWeight(String(criterion.weight))
    setFormError('')
    setShowForm(true)
  }

  function handleCancel() {
    resetForm()
    setShowForm(false)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    clearMessages()

    const trimmedTitle = title.trim()
    const trimmedDescription = description.trim()
    const parsedMaxScore = Number(maxScore)
    const parsedWeight = Number(weight)

    if (!selectedId) {
      setFormError('Выберите номинацию или этап для критериев.')
      return
    }

    if (!trimmedTitle) {
      setFormError('Укажите название критерия.')
      return
    }

    if (!trimmedDescription) {
      setFormError('Укажите описание критерия.')
      return
    }

    if (
      !Number.isFinite(parsedMaxScore) ||
      parsedMaxScore < 0.01 ||
      parsedMaxScore > 10000
    ) {
      setFormError('Максимальный балл должен быть числом от 0.01 до 10000.')
      return
    }

    if (
      !Number.isFinite(parsedWeight) ||
      parsedWeight < 0.01 ||
      parsedWeight > EVALUATION_SCALE
    ) {
      setFormError('Вес критерия должен быть числом от 0.01 до 100.')
      return
    }

    const previousWeight = editingCriterion?.weight ?? 0
    const nextWeightSum =
      Math.round((roundedWeightSum - previousWeight + parsedWeight) * 100) /
      100

    if (nextWeightSum > EVALUATION_SCALE + 0.001) {
      const available = Math.max(
        0,
        Math.round((EVALUATION_SCALE - (roundedWeightSum - previousWeight)) * 100) /
          100,
      )
      setFormError(
        `Сумма весов критериев не может превышать 100. Доступный вес: ${formatNumber(available)}.`,
      )
      return
    }

    setIsSaving(true)
    try {
      if (editingCriterion) {
        const payload: EvaluationCriterionUpdatePayload = {
          title: trimmedTitle,
          description: trimmedDescription,
          maxScore: parsedMaxScore,
          weight: parsedWeight,
        }
        await onUpdateCriterion(editingCriterion.id, payload)
        setActionMessage('Критерий сохранен.')
      } else {
        const payload: EvaluationCriterionPayload = {
          targetType: selectedType,
          targetId: selectedId,
          title: trimmedTitle,
          description: trimmedDescription,
          maxScore: parsedMaxScore,
          weight: parsedWeight,
        }
        await onCreateCriterion(payload)
        setActionMessage('Критерий добавлен.')
      }
      resetForm()
      setShowForm(false)
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Не удалось сохранить критерий.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  async function handleDelete(criterion: EvaluationCriterion) {
    if (
      !window.confirm(
        `Удалить критерий «${criterion.title}» из выбранной области оценивания?`,
      )
    ) {
      return
    }

    clearMessages()
    setDeletingId(criterion.id)

    try {
      await onDeleteCriterion(criterion.id)
      if (editingId === criterion.id) {
        handleCancel()
      }
      setActionMessage('Критерий удален.')
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Не удалось удалить критерий.',
      )
    } finally {
      setDeletingId('')
    }
  }

  return (
    <section className="jury-panel">
      <div className="jury-panel__header">
        <div>
          <h3 className="jury-panel__title">Критерии оценивания</h3>
          <p className="jury-panel__subtitle">
            Нормализация к 100 баллам: сумма весов критериев одной номинации или этапа должна быть равна 100. Итог считается только после всех обязательных оценок.
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="applications-empty">Загрузка критериев...</div>
      ) : error ? (
        <div className="applications-error">{error}</div>
      ) : (
        <>
          <div className="criteria-scope">
            <label className="jury-form__field">
              <span>Область оценивания</span>
              <select
                value={selectedType}
                onChange={(e) =>
                  handleTypeChange(e.currentTarget.value as EvaluationTargetType)
                }
              >
                {TARGET_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {EVALUATION_TARGET_LABELS[type]}
                  </option>
                ))}
              </select>
            </label>

            <label className="jury-form__field">
              <span>Номинация или этап</span>
              <select
                value={selectedId}
                onChange={(e) => handleTargetChange(e.currentTarget.value)}
                disabled={targetOptions.length === 0}
              >
                {targetOptions.length === 0 ? (
                  <option value="">Нет доступных объектов</option>
                ) : null}
                {targetOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {targetOptions.length === 0 ? (
            <div className="applications-empty">
              Сначала добавьте номинацию или этап отбора в соответствующих разделах.
            </div>
          ) : (
            <>
              <div className="criteria-summary">
                <span>Критериев: {scopeCriteria.length}</span>
                <span
                  className={
                    Math.abs(roundedWeightSum - EVALUATION_SCALE) <= 0.001
                      ? 'criteria-summary__ok'
                      : 'criteria-summary__warning'
                  }
                >
                  Сумма весов: {formatNumber(roundedWeightSum)} из {EVALUATION_SCALE}
                </span>
                {scopeLocked ? (
                  <span className="criteria-summary__locked">
                    Оценивание началось: веса, максимумы и состав критериев заблокированы
                  </span>
                ) : Math.abs(roundedWeightSum - EVALUATION_SCALE) > 0.001 ? (
                  <span className="criteria-summary__warning">
                    Для начала оценивания сумма весов должна быть 100
                  </span>
                ) : (
                  <span className="criteria-summary__ok">Шкала настроена</span>
                )}
              </div>

              <div className="criteria-toolbar">
                <button
                  type="button"
                  className="applications-btn applications-btn--primary"
                  disabled={scopeLocked || (showForm && !editingId)}
                  onClick={startCreate}
                >
                  {showForm && !editingId ? 'Форма открыта' : '+ Добавить критерий'}
                </button>
              </div>

              {actionError ? (
                <div className="applications-error">{actionError}</div>
              ) : null}
              {actionMessage ? (
                <div className="applications-success">{actionMessage}</div>
              ) : null}

              {showForm ? (
                <form className="criteria-form" onSubmit={handleSubmit}>
                  <h4 className="criteria-form__title">
                    {editingCriterion
                      ? 'Изменение критерия'
                      : 'Новый критерий оценивания'}
                  </h4>

                  <div className="criteria-form__grid">
                    <label className="jury-form__field">
                      <span>Название критерия</span>
                      <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.currentTarget.value)}
                        required
                      />
                    </label>

                    <label className="jury-form__field">
                      <span>Максимальный балл</span>
                      <input
                        type="number"
                        min={0.01}
                        max={10000}
                        step={0.01}
                        value={maxScore}
                        disabled={scopeLocked}
                        onChange={(e) => setMaxScore(e.currentTarget.value)}
                        required
                      />
                    </label>

                    <label className="jury-form__field">
                      <span>Вес критерия (из 100)</span>
                      <input
                        type="number"
                        min={0.01}
                        max={EVALUATION_SCALE}
                        step={0.01}
                        value={weight}
                        disabled={scopeLocked}
                        onChange={(e) => setWeight(e.currentTarget.value)}
                        required
                      />
                    </label>
                  </div>

                  <label className="jury-form__field">
                    <span>Описание критерия</span>
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.currentTarget.value)}
                      required
                    />
                  </label>

                  {scopeLocked ? (
                    <p className="jury-form__hint">
                      После первого выставленного балла максимальный балл, вес, состав и удаление критериев недоступны. Можно изменить только название и описание.
                    </p>
                  ) : null}

                  {formError ? (
                    <div className="applications-error">{formError}</div>
                  ) : null}

                  <div className="jury-form__actions">
                    <button
                      type="submit"
                      className="applications-btn applications-btn--primary"
                      disabled={isSaving}
                    >
                      {isSaving
                        ? 'Сохранение...'
                        : editingCriterion
                          ? 'Сохранить критерий'
                          : 'Создать критерий'}
                    </button>
                    <button
                      type="button"
                      className="applications-btn"
                      onClick={handleCancel}
                    >
                      Отмена
                    </button>
                  </div>
                </form>
              ) : null}

              {scopeCriteria.length === 0 ? (
                <div className="applications-empty">
                  Для выбранной области критерии еще не настроены.
                </div>
              ) : (
                <ul className="criteria-list">
                  {scopeCriteria.map((criterion) => (
                    <li key={criterion.id} className="criterion-card">
                      <div className="criterion-card__top">
                        <h4 className="criterion-card__title">
                          {criterion.title}
                        </h4>
                        <span className="jury-target-badge">
                          Вес: {formatNumber(criterion.weight)}
                        </span>
                      </div>
                      <p className="criterion-card__description">
                        {criterion.description}
                      </p>
                      <div className="criterion-card__meta">
                        Максимальный балл: {formatNumber(criterion.maxScore)} · Вес: {formatNumber(criterion.weight)} из 100
                      </div>
                      <div className="stage-card__actions">
                        <button
                          type="button"
                          className="applications-btn"
                          onClick={() => startEdit(criterion)}
                        >
                          Изменить
                        </button>
                        <button
                          type="button"
                          className="applications-btn applications-btn--danger"
                          disabled={scopeLocked || deletingId === criterion.id}
                          onClick={() => void handleDelete(criterion)}
                        >
                          {deletingId === criterion.id ? 'Удаление...' : 'Удалить'}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </>
      )}
    </section>
  )
}
