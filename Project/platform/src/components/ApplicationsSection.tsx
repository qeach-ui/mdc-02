// 01.06 рабочий раздел "заявки": участник выбирает мероприятие с открытым приемом заявок и номинацию, заполняет форму, сохраняет черновик и отправляет заявку, организатор видит поданные заявки, меняет статус и просматривает все версии
// 01.07 организатор управляет этапами отбора мероприятия, переводит заявки по этапам, возвращает на исправление или отклоняет и видит историю переходов с ответственным

import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import type { FestivalEvent } from '../data/events'
import type {
  ApplicationPayload,
  ApplicationTransitionPayload,
  StagePayload,
} from '../services/api'
import type {
  ApplicationAnswers,
  ApplicationFileValue,
  ApplicationItem,
  ApplicationStatus,
  ApplicationVersion,
} from '../types/application'
import { ORGANIZER_STATUS_OPTIONS } from '../types/application'
import type { FormFieldItem, Nomination } from '../types/nomination'
import type { SelectionStage } from '../types/stage'
import { ROLE_LABELS } from '../types/auth'
import type { User, UserRole } from '../types/auth'
import { StagesPanel } from './StagesPanel'
import './ApplicationsSection.css'

type ApplicationsSectionProps = {
  eventName: string
  hasActiveEvent: boolean
  events: FestivalEvent[]
  activeEventId: string
  onSelectEvent: (eventId: string) => void
  nominations: Nomination[]
  isLoadingNominations: boolean
  nominationsError: string
  applications: ApplicationItem[]
  isLoadingApplications: boolean
  applicationsError: string
  currentUser: User
  canManage: boolean
  stages: SelectionStage[]
  isLoadingStages: boolean
  stagesError: string
  onRefreshApplications: () => void
  onSaveDraft: (payload: ApplicationPayload) => Promise<ApplicationItem>
  onSubmitApplication: (payload: ApplicationPayload) => Promise<ApplicationItem>
  onUpdateStatus: (
    applicationId: string,
    status: ApplicationStatus,
  ) => Promise<void>
  onCreateStage: (payload: StagePayload) => Promise<void>
  onUpdateStage: (stageId: string, payload: StagePayload) => Promise<void>
  onDeleteStage: (stageId: string) => Promise<void>
  onTransitionApplication: (
    applicationId: string,
    payload: ApplicationTransitionPayload,
  ) => Promise<ApplicationItem>
  onUploadFile: (
    eventId: string,
    nominationId: string,
    file: File,
  ) => Promise<ApplicationFileValue>
  onDownloadFile: (versionId: string, fieldId: string) => Promise<Blob>
}

// 01.06 цветовой класс для бейджа статуса заявки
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

// 01.07 отображение даты этапа в формате ДД.ММ.ГГГГ
function formatStageDate(value: string): string {
  const [year, month, day] = value.split('-')
  if (!year || !month || !day) return value
  return `${day}.${month}.${year}`
}

const TRANSITION_ACTION_LABELS: Record<string, string> = {
  submitted: 'Отправка заявки',
  resubmitted: 'Повторная отправка',
  next_stage: 'Переход на следующий этап',
  revision: 'Возврат на исправление',
  rejected: 'Отклонение заявки',
  status_changed: 'Изменение статуса',
}

// 01.06 проверка обязательных полей на клиенте перед отправкой сервер проверяет их повторно
function findMissingRequiredFields(
  nomination: Nomination,
  answers: ApplicationAnswers,
): string[] {
  const missing: string[] = []

  nomination.formFields.forEach((field) => {
    if (!field.isRequired) return
    const value = answers[field.id]

    if (field.type === 'consent') {
      if (value !== true) missing.push(field.label)
      return
    }

    if (field.type === 'file') {
      const isFileReady =
        value !== null &&
        typeof value === 'object' &&
        typeof (value as ApplicationFileValue).path === 'string' &&
        (value as ApplicationFileValue).path !== ''
      if (!isFileReady) missing.push(field.label)
      return
    }

    if (typeof value !== 'string' || value.trim() === '') {
      missing.push(field.label)
    }
  })

  return missing
}

// 01.06 карточка сохраненной версии заявки: показывает ответы и дает скачать прикрепленный файл
// 01.08 карточка также используется в рабочей панели члена жюри для просмотра доступных заявок
export function VersionCard({
  version,
  formFields,
  onDownloadFile,
}: {
  version: ApplicationVersion
  formFields: FormFieldItem[]
  onDownloadFile: (versionId: string, fieldId: string) => Promise<Blob>
}) {
  const [downloadError, setDownloadError] = useState('')
  const [downloadingField, setDownloadingField] = useState('')

  const answerKeys = Array.from(
    new Set([
      ...formFields.map((field) => field.id),
      ...Object.keys(version.answers),
    ]),
  )

  async function handleDownload(
    fieldId: string,
    fileName: string,
  ) {
    setDownloadError('')
    setDownloadingField(fieldId)

    try {
      const blob = await onDownloadFile(version.id, fieldId)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = fileName
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      setDownloadError(
        err instanceof Error ? err.message : 'Не удалось скачать файл.',
      )
    } finally {
      setDownloadingField('')
    }
  }

  return (
    <article className="version-card">
      <div className="version-card__header">
        <strong>Версия №{version.versionNumber}</strong>
        <span>{formatDate(version.createdAt)}</span>
      </div>

      <ul className="version-card__answers">
        {answerKeys.length === 0 ? (
          <li className="version-card__empty">Ответов нет.</li>
        ) : (
          answerKeys.map((key) => {
            const field = formFields.find((item) => item.id === key)
            const value = version.answers[key]
            const label = field ? field.label : `Поле #${key}`
            let content: string = '—'

            if (typeof value === 'boolean') {
              content = value ? 'Да' : 'Нет'
            } else if (typeof value === 'string' && value.trim() !== '') {
              content = value
            }

            return (
              <li key={key} className="version-card__answer">
                <span className="version-card__label">{label}:</span>

                {value !== null && typeof value === 'object' ? (
                  <button
                    type="button"
                    className="applications-link-btn"
                    disabled={downloadingField === key}
                    onClick={() =>
                      void handleDownload(key, (value as ApplicationFileValue).name)
                    }
                  >
                    {downloadingField === key
                      ? 'Скачивание...'
                      : `Скачать файл: ${(value as ApplicationFileValue).name}`}
                  </button>
                ) : (
                  <span className="version-card__value">{content}</span>
                )}
              </li>
            )
          })
        )}
      </ul>

      {downloadError ? (
        <div className="applications-error">{downloadError}</div>
      ) : null}
    </article>
  )
}

export function ApplicationsSection({
  eventName,
  hasActiveEvent,
  events,
  activeEventId,
  onSelectEvent,
  nominations,
  isLoadingNominations,
  nominationsError,
  applications,
  isLoadingApplications,
  applicationsError,
  currentUser,
  canManage,
  stages,
  isLoadingStages,
  stagesError,
  onRefreshApplications,
  onSaveDraft,
  onSubmitApplication,
  onUpdateStatus,
  onCreateStage,
  onUpdateStage,
  onDeleteStage,
  onTransitionApplication,
  onUploadFile,
  onDownloadFile,
}: ApplicationsSectionProps) {
  const isParticipant = currentUser.role === 'participant'

  // 01.06 состояние формы участника и выбранной номинации
  const [selectedNominationId, setSelectedNominationId] = useState('')
  const [answers, setAnswers] = useState<ApplicationAnswers>({})
  const [formError, setFormError] = useState('')
  const [formMessage, setFormMessage] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [uploadingFieldId, setUploadingFieldId] = useState('')

  // 01.06 состояние выбранной заявки и смены статуса у организатора
  const [selectedApplicationId, setSelectedApplicationId] = useState('')
  const [statusDraft, setStatusDraft] =
    useState<ApplicationStatus>('На проверке')
  const [statusError, setStatusError] = useState('')
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false)

  // 01.07 состояние перехода выбранной заявки по этапам отбора
  const [nextStageStatus, setNextStageStatus] =
    useState<ApplicationStatus>('На проверке')
  const [transitionError, setTransitionError] = useState('')
  const [transitionMessage, setTransitionMessage] = useState('')
  const [isTransitioning, setIsTransitioning] = useState(false)

  const openEvents = events.filter((event) => event.status === 'Приём заявок')
  const activeEvent =
    events.find((event) => event.id === activeEventId) ?? null
  const isOpenEvent = activeEvent?.status === 'Приём заявок'

  const activeNomination =
    isParticipant && isOpenEvent
      ? (nominations.find((item) => item.id === selectedNominationId) ??
        nominations[0] ??
        null)
      : null

  const ownApplication =
    isParticipant && activeNomination
      ? (applications.find(
          (item) =>
            item.nominationId === activeNomination.id &&
            item.userId === String(currentUser.id),
        ) ?? null)
      : null

  const ownApplicationKey = ownApplication
    ? `${ownApplication.id}:${ownApplication.status}:${ownApplication.versions.length}`
    : `new:${activeNomination?.id ?? ''}`

  const editable =
    !ownApplication ||
    ownApplication.status === 'Черновик' ||
    ownApplication.status === 'На исправлении'

  const selectedApplication = canManage
    ? (applications.find((item) => item.id === selectedApplicationId) ??
      applications[0] ??
      null)
    : null

  // 01.07 текущий и следующий этапы выбранной заявки по настроенной последовательности
  const selectedStage =
    selectedApplication && stages.length > 0
      ? (stages.find(
          (stage) => stage.id === selectedApplication.currentStageId,
        ) ??
        stages[0] ??
        null)
      : null
  const selectedStageIndex = selectedStage
    ? stages.findIndex((stage) => stage.id === selectedStage.id)
    : -1
  const nextStage =
    selectedStageIndex >= 0
      ? (stages[selectedStageIndex + 1] ?? null)
      : null
  const nextStageKey = nextStage
    ? `${nextStage.id}:${nextStage.allowedStatuses.join('|')}`
    : ''
  const selectedApplicationTerminal = selectedApplication
    ? selectedApplication.status === 'Принята' ||
      selectedApplication.status === 'Отклонена'
    : false

  function getApplicationStage(
    application: ApplicationItem,
  ): SelectionStage | null {
    if (stages.length === 0) return null
    return (
      stages.find((stage) => stage.id === application.currentStageId) ??
      stages[0] ??
      null
    )
  }

  // 01.06 при смене мероприятия или номинации очищаем сообщения формы
  useEffect(() => {
    if (canManage) return
    setFormError('')
    setFormMessage('')
    setUploadingFieldId('')
  }, [canManage, activeEventId, activeNomination?.id])

  // 01.06 подставляем сохраненный черновик или последнюю отправленную версию в форму участника
  useEffect(() => {
    if (canManage) return

    if (!activeNomination) {
      setAnswers({})
      return
    }

    const own = applications.find(
      (item) =>
        item.nominationId === activeNomination.id &&
        item.userId === String(currentUser.id),
    )

    if (own && Object.keys(own.draftAnswers).length > 0) {
      setAnswers(own.draftAnswers)
    } else if (own && own.versions.length > 0) {
      setAnswers(own.versions[own.versions.length - 1].answers)
    } else {
      setAnswers({})
    }

    setFormError('')
    // ownApplicationKey меняется при появлении заявки, смене статуса или добавлении новой версии
  }, [canManage, activeEventId, activeNomination?.id, ownApplicationKey])

  // 01.06 синхронизируем выбранный статус в карточке организатора
  useEffect(() => {
    if (selectedApplication) {
      setStatusDraft(selectedApplication.status)
      setStatusError('')
    }
  }, [selectedApplication?.id, selectedApplication?.status])

  // 01.07 при выборе другой заявки очищаем сообщения перехода по этапам
  useEffect(() => {
    setTransitionError('')
    setTransitionMessage('')
  }, [selectedApplication?.id])

  // 01.07 подставляем первый разрешенный статус следующего этапа при смене заявки или этапа
  useEffect(() => {
    if (nextStage) {
      setNextStageStatus(nextStage.allowedStatuses[0] ?? 'На проверке')
    }
  }, [selectedApplication?.id, selectedApplication?.currentStageId, nextStageKey])

  function handleSelectNomination(nominationId: string) {
    setSelectedNominationId(nominationId)
    setFormError('')
    setFormMessage('')
  }

  function handleAnswerChange(fieldId: string, value: ApplicationAnswers[string]) {
    setAnswers((prev) => ({ ...prev, [fieldId]: value }))
  }

  async function handleFileUpload(fieldId: string, file: File) {
    if (!activeEventId || !activeNomination) return

    setFormError('')
    setUploadingFieldId(fieldId)

    try {
      const uploaded = await onUploadFile(
        activeEventId,
        activeNomination.id,
        file,
      )
      setAnswers((prev) => ({ ...prev, [fieldId]: uploaded }))
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Не удалось загрузить файл.',
      )
    } finally {
      setUploadingFieldId('')
    }
  }

  async function handleSaveDraft() {
    if (!activeNomination || !activeEventId) return

    setFormError('')
    setFormMessage('')
    setIsSaving(true)

    try {
      const saved = await onSaveDraft({
        eventId: activeEventId,
        nominationId: activeNomination.id,
        answers,
      })
      setFormMessage(`Черновик сохранен. Статус заявки: ${saved.status}.`)
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Не удалось сохранить черновик.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  async function handleSubmitApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activeNomination || !activeEventId) return

    setFormError('')
    setFormMessage('')

    const missing = findMissingRequiredFields(activeNomination, answers)
    if (missing.length > 0) {
      setFormError(`Не заполнены обязательные поля: ${missing.join(', ')}.`)
      return
    }

    setIsSaving(true)

    try {
      const saved = await onSubmitApplication({
        eventId: activeEventId,
        nominationId: activeNomination.id,
        answers,
      })
      const lastVersion = saved.versions[saved.versions.length - 1]
      setFormMessage(
        lastVersion
          ? `Заявка отправлена. Сохранена версия №${lastVersion.versionNumber}.`
          : 'Заявка отправлена.',
      )
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Не удалось отправить заявку.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  async function handleStatusSave() {
    if (!selectedApplication) return

    setStatusError('')
    setIsUpdatingStatus(true)

    try {
      await onUpdateStatus(selectedApplication.id, statusDraft)
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Не удалось изменить статус.',
      )
    } finally {
      setIsUpdatingStatus(false)
    }
  }

  // 01.07 перевод выбранной заявки на следующий этап последовательности
  async function handleNextStage() {
    if (!selectedApplication || !nextStage) return

    setTransitionError('')
    setTransitionMessage('')

    if (nextStage.allowedStatuses.length === 0) {
      setTransitionError('Для следующего этапа не выбраны разрешенные статусы.')
      return
    }

    setIsTransitioning(true)
    try {
      const updated = await onTransitionApplication(selectedApplication.id, {
        action: 'next_stage',
        stageId: nextStage.id,
        status: nextStageStatus,
      })
      setTransitionMessage(
        `Заявка переведена на этап «${nextStage.title}». Новый статус: ${updated.status}.`,
      )
    } catch (err) {
      setTransitionError(
        err instanceof Error
          ? err.message
          : 'Не удалось перевести заявку на следующий этап.',
      )
    } finally {
      setIsTransitioning(false)
    }
  }

  // 01.07 возврат выбранной заявки на исправление участнику
  async function handleReturnRevision() {
    if (!selectedApplication) return

    setTransitionError('')
    setTransitionMessage('')
    setIsTransitioning(true)

    try {
      const updated = await onTransitionApplication(selectedApplication.id, {
        action: 'revision',
      })
      setTransitionMessage(
        `Заявка возвращена на исправление. Статус: ${updated.status}.`,
      )
    } catch (err) {
      setTransitionError(
        err instanceof Error
          ? err.message
          : 'Не удалось вернуть заявку на исправление.',
      )
    } finally {
      setIsTransitioning(false)
    }
  }

  // 01.07 отклонение выбранной заявки организатором
  async function handleRejectApplication() {
    if (!selectedApplication) return

    setTransitionError('')
    setTransitionMessage('')
    setIsTransitioning(true)

    try {
      const updated = await onTransitionApplication(selectedApplication.id, {
        action: 'reject',
      })
      setTransitionMessage(`Заявка отклонена. Статус: ${updated.status}.`)
    } catch (err) {
      setTransitionError(
        err instanceof Error ? err.message : 'Не удалось отклонить заявку.',
      )
    } finally {
      setIsTransitioning(false)
    }
  }

  // 01.06 отрисовка одного поля формы заявки по его типу
  function renderField(field: FormFieldItem) {
    const currentValue = answers[field.id]
    const isDisabled = !editable

    if (field.type === 'consent') {
      return (
        <label key={field.id} className="application-check">
          <input
            type="checkbox"
            checked={currentValue === true}
            disabled={isDisabled}
            onChange={(e) =>
              handleAnswerChange(field.id, e.currentTarget.checked)
            }
          />
          <span>
            {field.label}{' '}
            <span className="application-req-mark">
              {field.isRequired ? '* (обязательно)' : '(необязательно)'}
            </span>
          </span>
        </label>
      )
    }

    const fileValue =
      currentValue !== null && typeof currentValue === 'object'
        ? (currentValue as ApplicationFileValue)
        : null

    return (
      <label key={field.id} className="application-field">
        <span>
          {field.label}{' '}
          <span className="application-req-mark">
            {field.isRequired ? '* (обязательно)' : '(необязательно)'}
          </span>
        </span>

        {field.type === 'short_text' ? (
          <input
            type="text"
            value={typeof currentValue === 'string' ? currentValue : ''}
            disabled={isDisabled}
            onChange={(e) =>
              handleAnswerChange(field.id, e.currentTarget.value)
            }
          />
        ) : null}

        {field.type === 'long_text' ? (
          <textarea
            rows={3}
            value={typeof currentValue === 'string' ? currentValue : ''}
            disabled={isDisabled}
            onChange={(e) =>
              handleAnswerChange(field.id, e.currentTarget.value)
            }
          />
        ) : null}

        {field.type === 'number' ? (
          <input
            type="number"
            value={typeof currentValue === 'string' ? currentValue : ''}
            disabled={isDisabled}
            onChange={(e) =>
              handleAnswerChange(field.id, e.currentTarget.value)
            }
          />
        ) : null}

        {field.type === 'date' ? (
          <input
            type="date"
            value={typeof currentValue === 'string' ? currentValue : ''}
            disabled={isDisabled}
            onChange={(e) =>
              handleAnswerChange(field.id, e.currentTarget.value)
            }
          />
        ) : null}

        {field.type === 'select' ? (
          <select
            value={typeof currentValue === 'string' ? currentValue : ''}
            disabled={isDisabled}
            onChange={(e) =>
              handleAnswerChange(field.id, e.currentTarget.value)
            }
          >
            <option value="">— Выберите вариант —</option>
            {field.options.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        ) : null}

        {field.type === 'file' ? (
          <div className="application-file-field">
            <input
              type="file"
              disabled={isDisabled || uploadingFieldId === field.id}
              onChange={(e) => {
                const file = e.currentTarget.files?.[0]
                if (file) {
                  void handleFileUpload(field.id, file)
                }
                e.currentTarget.value = ''
              }}
            />

            {uploadingFieldId === field.id ? (
              <span className="application-file-note">
                Загрузка файла...
              </span>
            ) : fileValue ? (
              <span className="application-file-note">
                Загружен файл: {fileValue.name}{' '}
                {editable ? (
                  <button
                    type="button"
                    className="applications-link-btn"
                    onClick={() => handleAnswerChange(field.id, null)}
                  >
                    Убрать
                  </button>
                ) : null}
              </span>
            ) : null}
          </div>
        ) : null}
      </label>
    )
  }

  if (!isParticipant && !canManage) {
    return (
      <div className="applications-empty">
        Раздел заявок доступен участникам и организаторам.
      </div>
    )
  }

  // 01.06 экран организатора: список поданных заявок и управление статусами с историей версий
  // 01.07 добавлены настройка этапов отбора, переходы заявки по этапам и история переходов
  if (canManage) {
    return (
      <div className="applications-wrapper">
        <div className="applications-context-bar">
          <div className="applications-context-bar__event">
            Мероприятие: <strong>{eventName}</strong>
          </div>
          <button
            type="button"
            className="applications-btn"
            onClick={onRefreshApplications}
          >
            Обновить список
          </button>
        </div>

        {hasActiveEvent && activeEvent ? (
          <StagesPanel
            stages={stages}
            isLoading={isLoadingStages}
            error={stagesError}
            onCreateStage={onCreateStage}
            onUpdateStage={onUpdateStage}
            onDeleteStage={onDeleteStage}
          />
        ) : null}

        {!hasActiveEvent || !activeEvent ? (
          <div className="applications-empty">
            Сначала выберите или создайте мероприятие в разделе «Мероприятия».
          </div>
        ) : isLoadingApplications ? (
          <div className="applications-empty">Загрузка заявок...</div>
        ) : applicationsError ? (
          <div className="applications-error">{applicationsError}</div>
        ) : applications.length === 0 ? (
          <div className="applications-empty">
            По мероприятию «{activeEvent.title}» пока нет поданных заявок.
          </div>
        ) : (
          <div className="applications-layout">
            {/* 01.06 левая колонка: все отправленные заявки выбранного мероприятия */}
            <div className="applications-list-col">
              <h3 className="applications-col-title">Поданные заявки</h3>
              <div className="applications-list">
                {applications.map((application) => {
                  const isSelected = selectedApplication?.id === application.id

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
                        {stages.length > 0 ? (
                          <>
                            Этап:{' '}
                            {getApplicationStage(application)?.title ??
                              'Не определен'}
                            {' · '}
                          </>
                        ) : null}
                        Версий: {application.versions.length} · Обновлена:{' '}
                        {formatDate(application.updatedAt)}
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

            {/* 01.06 правая колонка: смена статуса и все сохраненные версии выбранной заявки */}
            {/* 01.07 для мероприятия с этапами доступны переходы по этапам и история переходов */}
            {selectedApplication ? (
              <div className="application-details-col">
                <div className="application-details">
                  <div className="application-details__header">
                    <div>
                      <div className="application-details__eyebrow">
                        Заявка участника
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

                  {isLoadingStages ? (
                    <div className="application-form__notice">
                      Загрузка этапов отбора...
                    </div>
                  ) : stages.length > 0 ? (
                    <div className="application-transitions">
                      <h4>Этап отбора и переходы</h4>

                      {selectedStage ? (
                        <>
                          <p className="application-transitions__stage">
                            Текущий этап: <strong>{selectedStage.title}</strong> · сроки:{' '}
                            {formatStageDate(selectedStage.startsAt)} —{' '}
                            {formatStageDate(selectedStage.endsAt)}
                          </p>
                          <p className="application-transitions__desc">
                            Условия этапа: {selectedStage.description}
                          </p>
                        </>
                      ) : null}

                      {selectedApplicationTerminal ? (
                        <div className="application-form__notice">
                          Заявка завершена со статусом «{selectedApplication.status}», переходы по этапам недоступны.
                        </div>
                      ) : (
                        <>
                          {nextStage ? (
                            <div className="application-transition-next">
                              <label className="application-field">
                                <span>
                                  Следующий этап: {nextStage.title}
                                </span>
                                <select
                                  value={nextStageStatus}
                                  disabled={
                                    isTransitioning ||
                                    nextStage.allowedStatuses.length === 0
                                  }
                                  onChange={(e) =>
                                    setNextStageStatus(
                                      e.currentTarget.value as ApplicationStatus,
                                    )
                                  }
                                >
                                  {nextStage.allowedStatuses.map((status) => (
                                    <option key={status} value={status}>
                                      {status}
                                    </option>
                                  ))}
                                </select>
                              </label>

                              <button
                                type="button"
                                className="applications-btn applications-btn--primary"
                                disabled={
                                  isTransitioning ||
                                  nextStage.allowedStatuses.length === 0 ||
                                  selectedApplication.status === 'На исправлении'
                                }
                                onClick={() => void handleNextStage()}
                              >
                                {isTransitioning
                                  ? 'Переход...'
                                  : `Перевести на этап «${nextStage.title}»`}
                              </button>
                            </div>
                          ) : (
                            <div className="application-form__notice">
                              Заявка находится на последнем этапе последовательности.
                            </div>
                          )}

                          <div className="application-transitions__actions">
                            <button
                              type="button"
                              className="applications-btn"
                              disabled={
                                isTransitioning ||
                                !selectedStage ||
                                !selectedStage.allowedStatuses.includes(
                                  'На исправлении',
                                ) ||
                                selectedApplication.status === 'На исправлении'
                              }
                              onClick={() => void handleReturnRevision()}
                            >
                              Вернуть на исправление
                            </button>
                            <button
                              type="button"
                              className="applications-btn applications-btn--danger"
                              disabled={
                                isTransitioning ||
                                !selectedStage ||
                                !selectedStage.allowedStatuses.includes('Отклонена')
                              }
                              onClick={() => void handleRejectApplication()}
                            >
                              Отклонить заявку
                            </button>
                          </div>

                          {selectedApplication.status === 'На исправлении' ? (
                            <div className="application-form__notice application-form__notice--revision">
                              Заявка ожидает исправления от участника. После повторной отправки ее можно перевести на следующий этап.
                            </div>
                          ) : null}

                          {selectedStage &&
                          !selectedStage.allowedStatuses.includes('На исправлении') ? (
                            <p className="application-transitions__hint">
                              Возврат на исправление не разрешен настройками текущего этапа.
                            </p>
                          ) : null}

                          {selectedStage &&
                          !selectedStage.allowedStatuses.includes('Отклонена') ? (
                            <p className="application-transitions__hint">
                              Отклонение заявки не разрешено настройками текущего этапа.
                            </p>
                          ) : null}
                        </>
                      )}

                      {transitionError ? (
                        <div className="applications-error">{transitionError}</div>
                      ) : null}
                      {transitionMessage ? (
                        <div className="applications-success">{transitionMessage}</div>
                      ) : null}
                    </div>
                  ) : (
                    <>
                      <div className="application-status-form">
                        <label className="application-field">
                          <span>Статус заявки</span>
                          <select
                            value={statusDraft}
                            onChange={(e) =>
                              setStatusDraft(e.currentTarget.value as ApplicationStatus)
                            }
                          >
                            {ORGANIZER_STATUS_OPTIONS.map((status) => (
                              <option key={status} value={status}>
                                {status}
                              </option>
                            ))}
                          </select>
                        </label>

                        <button
                          type="button"
                          className="applications-btn applications-btn--primary"
                          disabled={
                            isUpdatingStatus ||
                            statusDraft === selectedApplication.status
                          }
                          onClick={() => void handleStatusSave()}
                        >
                          {isUpdatingStatus ? 'Сохранение...' : 'Изменить статус'}
                        </button>
                      </div>

                      {selectedApplication.status === 'На исправлении' ? (
                        <div className="application-form__notice application-form__notice--revision">
                          Заявка возвращена на исправление: участник может изменить ответы и отправить новую версию.
                        </div>
                      ) : null}

                      {statusError ? (
                        <div className="applications-error">{statusError}</div>
                      ) : null}

                      <div className="application-form__notice">
                        Этапы отбора для мероприятия не настроены, поэтому доступно только ручное изменение статуса.
                      </div>
                    </>
                  )}

                  <div className="application-history">
                    <h4>История переходов</h4>
                    {selectedApplication.transitions.length === 0 ? (
                      <div className="application-history__empty">
                        Переходов пока нет.
                      </div>
                    ) : (
                      <ul className="transition-history">
                        {selectedApplication.transitions.map((item) => {
                          const roleLabel =
                            item.userRole && item.userRole in ROLE_LABELS
                              ? ROLE_LABELS[item.userRole as UserRole]
                              : item.userRole
                          const stageText =
                            item.fromStageTitle &&
                            item.toStageTitle &&
                            item.fromStageTitle !== item.toStageTitle
                              ? `${item.fromStageTitle} → ${item.toStageTitle}`
                              : (item.toStageTitle ?? item.fromStageTitle ?? '')

                          return (
                            <li key={item.id} className="transition-item">
                              <div className="transition-item__top">
                                <strong>
                                  {TRANSITION_ACTION_LABELS[item.action] ?? item.action}
                                </strong>
                                <span>{formatDate(item.createdAt)}</span>
                              </div>
                              <div className="transition-item__statuses">
                                {item.fromStatus} → {item.toStatus}
                              </div>
                              {stageText ? (
                                <div className="transition-item__meta">
                                  Этап: {stageText}
                                </div>
                              ) : null}
                              <div className="transition-item__meta">
                                Ответственный: {item.userName}
                                {roleLabel ? ` (${roleLabel})` : ''}
                              </div>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </div>

                  <div className="application-history">
                    <h4>История версий заявки</h4>
                    {selectedApplication.versions.map((version) => (
                      <VersionCard
                        key={version.id}
                        version={version}
                        formFields={
                          nominations.find(
                            (item) =>
                              item.id === selectedApplication.nominationId,
                          )?.formFields ?? []
                        }
                        onDownloadFile={onDownloadFile}
                      />
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </div>
    )
  }

  // 01.06 экран участника: список открытых мероприятий, номинации и форма выбранной номинации
  return (
    <div className="applications-wrapper">
      <div className="applications-events">
        <div className="applications-events__title">
          Мероприятия с открытым приемом заявок
        </div>

        {openEvents.length === 0 ? (
          <div className="applications-empty">
            Сейчас нет мероприятий с открытым приемом заявок.
          </div>
        ) : (
          <div className="applications-events__list">
            {openEvents.map((event) => {
              const isActive = activeEvent?.id === event.id

              return (
                <button
                  key={event.id}
                  type="button"
                  className={
                    isActive
                      ? 'applications-event-btn applications-event-btn--active'
                      : 'applications-event-btn'
                  }
                  onClick={() => onSelectEvent(event.id)}
                >
                  <span className="applications-event-btn__title">
                    {event.title}
                  </span>
                  <span className="applications-event-btn__meta">
                    {event.format} · {event.dates} · {event.applicationDeadline}
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {openEvents.length > 0 && (!activeEvent || !isOpenEvent) ? (
        <div className="applications-empty">
          Выберите мероприятие с приемом заявок из списка выше.
        </div>
      ) : null}

      {isOpenEvent && activeEvent ? (
        <>
          <div className="applications-context-bar">
            <div className="applications-context-bar__event">
              Мероприятие: <strong>{activeEvent.title}</strong>
            </div>
            <button
              type="button"
              className="applications-btn"
              onClick={onRefreshApplications}
            >
              Обновить данные
            </button>
          </div>

          {isLoadingNominations ? (
            <div className="applications-empty">Загрузка номинаций...</div>
          ) : nominationsError ? (
            <div className="applications-error">{nominationsError}</div>
          ) : nominations.length === 0 ? (
            <div className="applications-empty">
              У мероприятия «{activeEvent.title}» пока нет номинаций для подачи заявок.
            </div>
          ) : (
            <div className="applications-layout">
              {/* 01.06 левая колонка: номинации выбранного открытого мероприятия */}
              <div className="applications-list-col">
                <h3 className="applications-col-title">
                  Номинации с приемом заявок
                </h3>
                <div className="applications-list">
                  {nominations.map((nomination) => {
                    const isSelected = activeNomination?.id === nomination.id
                    const existing = applications.find(
                      (item) =>
                        item.nominationId === nomination.id &&
                        item.userId === String(currentUser.id),
                    )

                    return (
                      <article
                        key={nomination.id}
                        className={
                          isSelected
                            ? 'application-card application-card--active'
                            : 'application-card'
                        }
                      >
                        <div className="application-card__top">
                          <span className="application-card__nomination">
                            {nomination.category}
                          </span>
                          {existing ? (
                            <span className={getStatusClass(existing.status)}>
                              {existing.status}
                            </span>
                          ) : (
                            <span className="application-card__fields">
                              Полей: {nomination.formFields.length}
                            </span>
                          )}
                        </div>

                        <h4 className="application-card__user">
                          {nomination.title}
                        </h4>
                        <p className="application-card__meta">
                          {nomination.description}
                        </p>
                        <p className="application-card__meta">
                          <strong>Условия:</strong> {nomination.requirements}
                        </p>

                        <button
                          type="button"
                          className={
                            isSelected
                              ? 'applications-btn applications-btn--primary'
                              : 'applications-btn'
                          }
                          onClick={() => handleSelectNomination(nomination.id)}
                        >
                          {isSelected ? 'Выбрана' : 'Заполнить заявку'}
                        </button>
                      </article>
                    )
                  })}
                </div>
              </div>

              {/* 01.06 правая колонка: форма заявки выбранной номинации и история версий */}
              {activeNomination ? (
                <div className="application-form-col">
                  <div className="application-form__header">
                    <div>
                      <div className="application-form__eyebrow">
                        Форма заявки · {activeNomination.category}
                      </div>
                      <h3 className="application-form__title">
                        {activeNomination.title}
                      </h3>
                      <p className="application-form__desc">
                        {activeNomination.description}
                      </p>
                      <p className="application-form__desc">
                        <strong>Условия:</strong> {activeNomination.requirements}
                      </p>
                    </div>
                    {ownApplication ? (
                      <span className={getStatusClass(ownApplication.status)}>
                        {ownApplication.status}
                      </span>
                    ) : (
                      <span className="application-status">Новая заявка</span>
                    )}
                  </div>

                  {ownApplication && !editable ? (
                    <div className="application-form__notice">
                      {ownApplication.status === 'На проверке'
                        ? 'Заявка отправлена и находится на проверке у организатора. Редактирование недоступно.'
                        : ownApplication.status === 'Принята'
                          ? 'Заявка принята организатором. Редактирование недоступно.'
                          : 'Заявка отклонена организатором. Редактирование недоступно.'}
                    </div>
                  ) : null}

                  {ownApplication &&
                  ownApplication.status === 'На исправлении' ? (
                    <div className="application-form__notice application-form__notice--revision">
                      Заявка возвращена на исправление. Измените ответы и отправьте заявку повторно — будет создана новая версия, а предыдущая сохранится.
                    </div>
                  ) : null}

                  <form
                    className="application-form"
                    onSubmit={handleSubmitApplication}
                  >
                    {activeNomination.formFields.length === 0 ? (
                      <div className="applications-empty">
                        Организатор еще не добавил поля в форму этой номинации.
                      </div>
                    ) : (
                      activeNomination.formFields.map((field) =>
                        renderField(field),
                      )
                    )}

                    {formError ? (
                      <div className="applications-error">{formError}</div>
                    ) : null}

                    {formMessage ? (
                      <div className="applications-success">{formMessage}</div>
                    ) : null}

                    {editable ? (
                      <div className="application-form__actions">
                        <button
                          type="button"
                          className="applications-btn"
                          disabled={isSaving || uploadingFieldId !== ''}
                          onClick={() => void handleSaveDraft()}
                        >
                          {isSaving ? 'Сохранение...' : 'Сохранить черновик'}
                        </button>
                        <button
                          type="submit"
                          className="applications-btn applications-btn--primary"
                          disabled={isSaving || uploadingFieldId !== ''}
                        >
                          {ownApplication &&
                          ownApplication.versions.length > 0
                            ? 'Отправить повторно'
                            : 'Отправить заявку'}
                        </button>
                      </div>
                    ) : null}
                  </form>

                  {ownApplication &&
                  ownApplication.versions.length > 0 ? (
                    <div className="application-history">
                      <h4>История версий заявки</h4>
                      {ownApplication.versions.map((version) => (
                        <VersionCard
                          key={version.id}
                          version={version}
                          formFields={activeNomination.formFields}
                          onDownloadFile={onDownloadFile}
                        />
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          )}
        </>
      ) : null}
    </div>
  )
}
