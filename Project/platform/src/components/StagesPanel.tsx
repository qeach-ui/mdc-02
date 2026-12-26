// 01.07 панель управления этапами отбора мероприятия: создание, изменение и удаление этапов, порядок, сроки, условия и разрешенные статусы

import { useState } from 'react'
import type { FormEvent } from 'react'
import type { StagePayload } from '../services/api'
import type { ApplicationStatus } from '../types/application'
import { STAGE_STATUS_OPTIONS } from '../types/stage'
import type { SelectionStage } from '../types/stage'
import './StagesPanel.css'

type StagesPanelProps = {
  stages: SelectionStage[]
  isLoading: boolean
  error: string
  onCreateStage: (payload: StagePayload) => Promise<void>
  onUpdateStage: (stageId: string, payload: StagePayload) => Promise<void>
  onDeleteStage: (stageId: string) => Promise<void>
}

const STATUS_CLASSES: Record<ApplicationStatus, string> = {
  Черновик: 'draft',
  'На проверке': 'review',
  'На исправлении': 'revision',
  Принята: 'accepted',
  Отклонена: 'rejected',
}

function formatStageDate(value: string): string {
  const [year, month, day] = value.split('-')
  if (!year || !month || !day) return value
  return `${day}.${month}.${year}`
}

export function StagesPanel({
  stages,
  isLoading,
  error,
  onCreateStage,
  onUpdateStage,
  onDeleteStage,
}: StagesPanelProps) {
  const [showForm, setShowForm] = useState(false)
  const [editingStageId, setEditingStageId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [sortOrder, setSortOrder] = useState('')
  const [startsAt, setStartsAt] = useState('')
  const [endsAt, setEndsAt] = useState('')
  const [description, setDescription] = useState('')
  const [allowedStatuses, setAllowedStatuses] = useState<ApplicationStatus[]>([
    ...STAGE_STATUS_OPTIONS,
  ])
  const [formError, setFormError] = useState('')
  const [actionError, setActionError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [deletingStageId, setDeletingStageId] = useState('')

  function resetForm() {
    setEditingStageId(null)
    setTitle('')
    setSortOrder('')
    setStartsAt('')
    setEndsAt('')
    setDescription('')
    setAllowedStatuses([...STAGE_STATUS_OPTIONS])
    setFormError('')
  }

  function startCreate() {
    resetForm()
    setSortOrder(String(stages.length + 1))
    setActionError('')
    setShowForm(true)
  }

  function startEdit(stage: SelectionStage) {
    setEditingStageId(stage.id)
    setTitle(stage.title)
    setSortOrder(String(stage.sortOrder))
    setStartsAt(stage.startsAt)
    setEndsAt(stage.endsAt)
    setDescription(stage.description)
    setAllowedStatuses([...stage.allowedStatuses])
    setFormError('')
    setActionError('')
    setShowForm(true)
  }

  function handleCancel() {
    resetForm()
    setShowForm(false)
  }

  function toggleStatus(status: ApplicationStatus) {
    setAllowedStatuses((prev) =>
      prev.includes(status)
        ? prev.filter((item) => item !== status)
        : [...prev, status],
    )
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError('')

    const parsedOrder = Number(sortOrder)
    if (!Number.isInteger(parsedOrder) || parsedOrder < 1 || parsedOrder > 1000) {
      setFormError('Укажите целый порядковый номер этапа от 1 до 1000.')
      return
    }

    if (!startsAt || !endsAt) {
      setFormError('Укажите сроки начала и окончания этапа.')
      return
    }

    if (endsAt < startsAt) {
      setFormError('Дата окончания не может быть раньше даты начала.')
      return
    }

    if (allowedStatuses.length === 0) {
      setFormError('Выберите хотя бы один разрешенный статус заявки.')
      return
    }

    const payload: StagePayload = {
      title: title.trim(),
      sortOrder: parsedOrder,
      startsAt,
      endsAt,
      description: description.trim(),
      allowedStatuses: STAGE_STATUS_OPTIONS.filter((status) =>
        allowedStatuses.includes(status),
      ),
    }

    setIsSaving(true)
    try {
      if (editingStageId) {
        await onUpdateStage(editingStageId, payload)
      } else {
        await onCreateStage(payload)
      }
      resetForm()
      setShowForm(false)
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Не удалось сохранить этап отбора.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  async function handleDelete(stage: SelectionStage) {
    if (
      !window.confirm(
        `Удалить этап «${stage.title}» из последовательности мероприятия?`,
      )
    ) {
      return
    }

    setActionError('')
    setDeletingStageId(stage.id)

    try {
      await onDeleteStage(stage.id)
      if (editingStageId === stage.id) {
        handleCancel()
      }
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Не удалось удалить этап отбора.',
      )
    } finally {
      setDeletingStageId('')
    }
  }

  return (
    <section className="stages-panel">
      <div className="stages-panel__header">
        <div>
          <h3 className="stages-panel__title">Этапы отбора</h3>
          <p className="stages-panel__subtitle">
            Последовательность рассмотрения заявок, сроки, условия и разрешенные статусы на каждом этапе.
          </p>
        </div>

        <button
          type="button"
          className="stages-btn stages-btn--primary"
          onClick={() => {
            if (showForm && !editingStageId) {
              handleCancel()
            } else {
              startCreate()
            }
          }}
        >
          {showForm && !editingStageId ? 'Скрыть форму' : '+ Добавить этап'}
        </button>
      </div>

      {showForm ? (
        <form className="stage-form" onSubmit={handleSubmit}>
          <h4 className="stage-form__title">
            {editingStageId ? 'Изменение этапа отбора' : 'Новый этап отбора'}
          </h4>

          <div className="stage-form__grid">
            <label className="stage-form__field">
              <span>Название этапа</span>
              <input
                type="text"
                placeholder="Например: Экспертиза заявок"
                value={title}
                onChange={(e) => setTitle(e.currentTarget.value)}
                required
              />
            </label>

            <label className="stage-form__field">
              <span>Порядковый номер</span>
              <input
                type="number"
                min={1}
                max={1000}
                value={sortOrder}
                onChange={(e) => setSortOrder(e.currentTarget.value)}
                required
              />
            </label>

            <label className="stage-form__field">
              <span>Дата начала</span>
              <input
                type="date"
                value={startsAt}
                onChange={(e) => setStartsAt(e.currentTarget.value)}
                required
              />
            </label>

            <label className="stage-form__field">
              <span>Дата окончания</span>
              <input
                type="date"
                value={endsAt}
                onChange={(e) => setEndsAt(e.currentTarget.value)}
                required
              />
            </label>
          </div>

          <label className="stage-form__field">
            <span>Описание условий этапа</span>
            <textarea
              rows={2}
              placeholder="Например: проверка полноты заявки и соответствия условиям номинации"
              value={description}
              onChange={(e) => setDescription(e.currentTarget.value)}
              required
            />
          </label>

          <div className="stage-form__statuses">
            <span className="stage-form__statuses-title">
              Разрешенные статусы заявок на этапе
            </span>
            <div className="stage-form__statuses-list">
              {STAGE_STATUS_OPTIONS.map((status) => (
                <label key={status} className="stage-form__checkbox">
                  <input
                    type="checkbox"
                    checked={allowedStatuses.includes(status)}
                    onChange={() => toggleStatus(status)}
                  />
                  <span>{status}</span>
                </label>
              ))}
            </div>
          </div>

          {formError ? <div className="applications-error">{formError}</div> : null}

          <div className="stage-form__actions">
            <button
              type="submit"
              className="stages-btn stages-btn--primary"
              disabled={isSaving}
            >
              {isSaving ? 'Сохранение...' : editingStageId ? 'Сохранить этап' : 'Создать этап'}
            </button>
            <button
              type="button"
              className="stages-btn"
              onClick={handleCancel}
            >
              Отмена
            </button>
          </div>
        </form>
      ) : null}

      {actionError ? <div className="applications-error">{actionError}</div> : null}

      {isLoading ? (
        <div className="applications-empty">Загрузка этапов отбора...</div>
      ) : error ? (
        <div className="applications-error">{error}</div>
      ) : stages.length === 0 ? (
        <div className="applications-empty">
          Этапы отбора для мероприятия еще не настроены. Добавьте первый этап, чтобы организатор мог переводить заявки по последовательности.
        </div>
      ) : (
        <ol className="stages-list">
          {stages.map((stage) => (
            <li
              key={stage.id}
              className={
                editingStageId === stage.id
                  ? 'stage-card stage-card--active'
                  : 'stage-card'
              }
            >
              <div className="stage-card__top">
                <span className="stage-card__order">Этап {stage.sortOrder}</span>
                <h4 className="stage-card__title">{stage.title}</h4>
              </div>

              <p className="stage-card__dates">
                Сроки: {formatStageDate(stage.startsAt)} — {formatStageDate(stage.endsAt)}
              </p>
              <p className="stage-card__description">{stage.description}</p>

              <div className="stage-card__statuses">
                {stage.allowedStatuses.map((status) => (
                  <span
                    key={status}
                    className={`stage-status stage-status--${STATUS_CLASSES[status]}`}
                  >
                    {status}
                  </span>
                ))}
              </div>

              <div className="stage-card__actions">
                <button
                  type="button"
                  className="stages-btn"
                  onClick={() => startEdit(stage)}
                >
                  Изменить
                </button>
                <button
                  type="button"
                  className="stages-btn stages-btn--danger"
                  disabled={deletingStageId === stage.id}
                  onClick={() => void handleDelete(stage)}
                >
                  {deletingStageId === stage.id ? 'Удаление...' : 'Удалить'}
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
