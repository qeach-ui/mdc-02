// 01.05 рабочий раздел "номинации": создание категорий и номинаций внутри выбранного мероприятия, настройка полей формы заявки из 7 разрешённых типов и предпросмотр формы до публикации

import { useState } from 'react'
import type { FormEvent } from 'react'
import type { FormFieldPayload, NominationPayload } from '../services/api'
import { FIELD_TYPE_LABELS } from '../types/nomination'
import type { FormFieldType, Nomination } from '../types/nomination'
import './NominationsSection.css'

type NominationsSectionProps = {
  eventName: string
  hasActiveEvent: boolean
  nominations: Nomination[]
  isLoading: boolean
  loadError: string
  canManage: boolean
  onCreateNomination: (payload: NominationPayload) => Promise<void>
  onDeleteNomination: (nominationId: string) => Promise<void>
  onCreateField: (nominationId: string, payload: FormFieldPayload) => Promise<void>
  onDeleteField: (nominationId: string, fieldId: string) => Promise<void>
}

const EMPTY_NOMINATION: NominationPayload = {
  category: '',
  title: '',
  description: '',
  requirements: '',
}

const FIELD_TYPES: FormFieldType[] = [
  'short_text',
  'long_text',
  'number',
  'date',
  'select',
  'file',
  'consent',
]

export function NominationsSection({
  eventName,
  hasActiveEvent,
  nominations,
  isLoading,
  loadError,
  canManage,
  onCreateNomination,
  onDeleteNomination,
  onCreateField,
  onDeleteField,
}: NominationsSectionProps) {
  // 01.05 выбранная номинация и переключение между конструктором формы и предпросмотром
  const [selectedNominationId, setSelectedNominationId] = useState<string>('')
  const [activeTab, setActiveTab] = useState<'builder' | 'preview'>('builder')

  // 01.05 состояние формы создания новой номинации
  const [showNominationForm, setShowNominationForm] = useState(false)
  const [nominationData, setNominationData] =
    useState<NominationPayload>(EMPTY_NOMINATION)
  const [nominationError, setNominationError] = useState('')
  const [isSavingNomination, setIsSavingNomination] = useState(false)

  // 01.05 состояние формы добавления нового поля заявки
  const [fieldLabel, setFieldLabel] = useState('')
  const [fieldType, setFieldType] = useState<FormFieldType>('short_text')
  const [fieldRequired, setFieldRequired] = useState(true)
  const [fieldOptionsText, setFieldOptionsText] = useState('')
  const [fieldError, setFieldError] = useState('')
  const [isSavingField, setIsSavingField] = useState(false)

  // 01.05 локальные значения для проверки обязательных и необязательных полей в предпросмотре (ничего на сервер не отправляется)
  const [previewValues, setPreviewValues] = useState<Record<string, string | boolean>>({})
  const [previewResult, setPreviewResult] = useState<{
    type: 'ok' | 'error'
    text: string
  } | null>(null)

  if (!hasActiveEvent) {
    return (
      <div className="nominations-empty">
        Сначала выберите или создайте мероприятие в разделе «Мероприятия».
      </div>
    )
  }

  const activeNomination =
    nominations.find((item) => item.id === selectedNominationId) ??
    nominations[0] ??
    null

  // 01.05 список уникальных категорий текущего мероприятия для подсказки
  const existingCategories = Array.from(
    new Set(nominations.map((item) => item.category)),
  )

  function handleSelectNomination(nominationId: string) {
    setSelectedNominationId(nominationId)
    setPreviewValues({})
    setPreviewResult(null)
    setFieldError('')
  }

  async function handleNominationSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNominationError('')
    setIsSavingNomination(true)

    try {
      await onCreateNomination({
        category: nominationData.category.trim(),
        title: nominationData.title.trim(),
        description: nominationData.description.trim(),
        requirements: nominationData.requirements.trim(),
      })
      setNominationData(EMPTY_NOMINATION)
      setShowNominationForm(false)
    } catch (err) {
      setNominationError(
        err instanceof Error ? err.message : 'Не удалось создать номинацию.',
      )
    } finally {
      setIsSavingNomination(false)
    }
  }

  async function handleDeleteNominationClick(nomination: Nomination) {
    if (!window.confirm(`Удалить номинацию «${nomination.title}» и её поля формы?`)) {
      return
    }
    await onDeleteNomination(nomination.id)
  }

  async function handleAddFieldSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activeNomination) return

    setFieldError('')
    const parsedOptions =
      fieldType === 'select'
        ? fieldOptionsText
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean)
        : []

    if (fieldType === 'select' && parsedOptions.length === 0) {
      setFieldError('Для типа «Выбор варианта» укажите варианты через запятую.')
      return
    }

    setIsSavingField(true)
    try {
      await onCreateField(activeNomination.id, {
        label: fieldLabel.trim(),
        type: fieldType,
        isRequired: fieldRequired,
        options: parsedOptions,
      })
      setFieldLabel('')
      setFieldType('short_text')
      setFieldRequired(true)
      setFieldOptionsText('')
    } catch (err) {
      setFieldError(
        err instanceof Error ? err.message : 'Не удалось добавить поле.',
      )
    } finally {
      setIsSavingField(false)
    }
  }

  // 01.05 проверка обязательных полей в режиме предпросмотра без отправки реальной заявки
  function handlePreviewCheck(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activeNomination) return

    const missingLabels = activeNomination.formFields
      .filter((field) => field.isRequired)
      .filter((field) => {
        const value = previewValues[field.id]
        if (field.type === 'consent') {
          return value !== true
        }
        return typeof value !== 'string' || value.trim() === ''
      })
      .map((field) => field.label)

    if (missingLabels.length > 0) {
      setPreviewResult({
        type: 'error',
        text: `Не заполнены обязательные поля: ${missingLabels.join(', ')}.`,
      })
    } else {
      setPreviewResult({
        type: 'ok',
        text: 'Предпросмотр пройден: все обязательные поля заполнены. На этом этапе реальная заявка не отправляется.',
      })
    }
  }

  return (
    <div className="nominations-wrapper">
      <div className="nominations-context-bar">
        <div className="nominations-context-bar__event">
          Мероприятие: <strong>{eventName}</strong>
        </div>

        {canManage ? (
          <button
            type="button"
            className="nominations-btn nominations-btn--primary"
            onClick={() => setShowNominationForm((prev) => !prev)}
          >
            {showNominationForm ? 'Скрыть форму' : '+ Добавить номинацию'}
          </button>
        ) : (
          <span className="nominations-readonly-note">
            Режим просмотра: настройка номинаций и форм доступна только организаторам.
          </span>
        )}
      </div>

      {/* 01.05 форма добавления категории и номинации внутри активного мероприятия */}
      {canManage && showNominationForm ? (
        <form className="nomination-form" onSubmit={handleNominationSubmit}>
          <h3 className="nomination-form__title">Новая номинация</h3>

          <div className="nomination-form__grid">
            <label className="nomination-form__field">
              <span>Категория</span>
              <input
                type="text"
                list="event-categories-list"
                placeholder="Например: Дизайн, Программирование"
                value={nominationData.category}
                onChange={(e) =>
                  setNominationData({
                    ...nominationData,
                    category: e.currentTarget.value,
                  })
                }
                required
              />
              <datalist id="event-categories-list">
                {existingCategories.map((cat) => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
            </label>

            <label className="nomination-form__field">
              <span>Название номинации</span>
              <input
                type="text"
                placeholder="Например: Лучший веб-проект"
                value={nominationData.title}
                onChange={(e) =>
                  setNominationData({
                    ...nominationData,
                    title: e.currentTarget.value,
                  })
                }
                required
              />
            </label>
          </div>

          <label className="nomination-form__field">
            <span>Описание номинации</span>
            <textarea
              rows={2}
              value={nominationData.description}
              onChange={(e) =>
                setNominationData({
                  ...nominationData,
                  description: e.currentTarget.value,
                })
              }
              required
            />
          </label>

          <label className="nomination-form__field">
            <span>Основные условия участия</span>
            <textarea
              rows={2}
              placeholder="Например: возраст до 25 лет, команда до 3 человек"
              value={nominationData.requirements}
              onChange={(e) =>
                setNominationData({
                  ...nominationData,
                  requirements: e.currentTarget.value,
                })
              }
              required
            />
          </label>

          {nominationError ? (
            <div className="nominations-error">{nominationError}</div>
          ) : null}

          <div className="nomination-form__actions">
            <button
              type="submit"
              className="nominations-btn nominations-btn--primary"
              disabled={isSavingNomination}
            >
              {isSavingNomination ? 'Сохранение...' : 'Создать номинацию'}
            </button>
            <button
              type="button"
              className="nominations-btn"
              onClick={() => setShowNominationForm(false)}
            >
              Отмена
            </button>
          </div>
        </form>
      ) : null}

      {isLoading ? (
        <div className="nominations-empty">Загрузка номинаций...</div>
      ) : loadError ? (
        <div className="nominations-error">{loadError}</div>
      ) : nominations.length === 0 ? (
        <div className="nominations-empty">
          У мероприятия «{eventName}» пока нет номинаций.
        </div>
      ) : (
        <div className="nominations-layout">
          {/* 01.05 левая колонка: список номинаций текущего мероприятия */}
          <div className="nominations-list-col">
            <h3 className="nominations-col-title">Категории и номинации</h3>
            <div className="nominations-list">
              {nominations.map((nomination) => {
                const isSelected = activeNomination?.id === nomination.id

                return (
                  <article
                    key={nomination.id}
                    className={
                      isSelected
                        ? 'nomination-card nomination-card--active'
                        : 'nomination-card'
                    }
                  >
                    <div className="nomination-card__top">
                      <span className="nomination-card__category">
                        {nomination.category}
                      </span>
                      <span className="nomination-card__count">
                        Полей: {nomination.formFields.length}
                      </span>
                    </div>

                    <h4 className="nomination-card__title">{nomination.title}</h4>
                    <p className="nomination-card__desc">{nomination.description}</p>
                    <p className="nomination-card__req">
                      <strong>Условия:</strong> {nomination.requirements}
                    </p>

                    <div className="nomination-card__actions">
                      <button
                        type="button"
                        className={
                          isSelected
                            ? 'nominations-btn nominations-btn--primary'
                            : 'nominations-btn'
                        }
                        onClick={() => handleSelectNomination(nomination.id)}
                      >
                        {isSelected ? 'Выбрана' : 'Настроить форму'}
                      </button>

                      {canManage ? (
                        <button
                          type="button"
                          className="nominations-btn nominations-btn--danger"
                          onClick={() => void handleDeleteNominationClick(nomination)}
                        >
                          Удалить
                        </button>
                      ) : null}
                    </div>
                  </article>
                )
              })}
            </div>
          </div>

          {/* 01.05 правая колонка: конструктор полей формы и предпросмотр для выбранной номинации */}
          {activeNomination ? (
            <div className="form-builder-col">
              <div className="form-builder__header">
                <div>
                  <div className="form-builder__eyebrow">
                    Форма заявки для номинации
                  </div>
                  <h3 className="form-builder__title">{activeNomination.title}</h3>
                </div>

                <div className="form-builder__tabs">
                  <button
                    type="button"
                    className={
                      activeTab === 'builder'
                        ? 'form-tab form-tab--active'
                        : 'form-tab'
                    }
                    onClick={() => setActiveTab('builder')}
                  >
                    Настройка полей
                  </button>
                  <button
                    type="button"
                    className={
                      activeTab === 'preview'
                        ? 'form-tab form-tab--active'
                        : 'form-tab'
                    }
                    onClick={() => {
                      setActiveTab('preview')
                      setPreviewResult(null)
                    }}
                  >
                    Предпросмотр формы
                  </button>
                </div>
              </div>

              {activeTab === 'builder' ? (
                <div className="form-builder__body">
                  {activeNomination.formFields.length === 0 ? (
                    <div className="nominations-empty">
                      Для этой номинации пока не добавлено ни одного поля.
                    </div>
                  ) : (
                    <ul className="field-list">
                      {activeNomination.formFields.map((field) => (
                        <li key={field.id} className="field-item">
                          <div className="field-item__info">
                            <div className="field-item__label">
                              {field.label}
                              <span
                                className={
                                  field.isRequired
                                    ? 'field-badge field-badge--required'
                                    : 'field-badge'
                                }
                              >
                                {field.isRequired ? 'Обязательное' : 'Необязательное'}
                              </span>
                            </div>
                            <div className="field-item__meta">
                              Тип: {FIELD_TYPE_LABELS[field.type]}
                              {field.type === 'select' && field.options.length > 0
                                ? ` · Варианты: ${field.options.join(', ')}`
                                : ''}
                            </div>
                          </div>

                          {canManage ? (
                            <button
                              type="button"
                              className="nominations-btn nominations-btn--danger"
                              onClick={() =>
                                void onDeleteField(activeNomination.id, field.id)
                              }
                            >
                              Удалить
                            </button>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}

                  {canManage ? (
                    <form className="add-field-form" onSubmit={handleAddFieldSubmit}>
                      <h4 className="add-field-form__title">Добавить поле в форму</h4>

                      <div className="add-field-form__grid">
                        <label className="nomination-form__field">
                          <span>Подпись поля</span>
                          <input
                            type="text"
                            placeholder="Например: Ссылка на проект или Возраст"
                            value={fieldLabel}
                            onChange={(e) => setFieldLabel(e.currentTarget.value)}
                            required
                          />
                        </label>

                        <label className="nomination-form__field">
                          <span>Тип поля</span>
                          <select
                            value={fieldType}
                            onChange={(e) =>
                              setFieldType(e.currentTarget.value as FormFieldType)
                            }
                          >
                            {FIELD_TYPES.map((type) => (
                              <option key={type} value={type}>
                                {FIELD_TYPE_LABELS[type]}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>

                      {fieldType === 'select' ? (
                        <label className="nomination-form__field">
                          <span>Варианты выбора (через запятую)</span>
                          <input
                            type="text"
                            placeholder="Например: Индивидуально, Команда"
                            value={fieldOptionsText}
                            onChange={(e) =>
                              setFieldOptionsText(e.currentTarget.value)
                            }
                            required
                          />
                        </label>
                      ) : null}

                      <label className="add-field-form__checkbox">
                        <input
                          type="checkbox"
                          checked={fieldRequired}
                          onChange={(e) =>
                            setFieldRequired(e.currentTarget.checked)
                          }
                        />
                        <span>Обязательное поле</span>
                      </label>

                      {fieldError ? (
                        <div className="nominations-error">{fieldError}</div>
                      ) : null}

                      <button
                        type="submit"
                        className="nominations-btn nominations-btn--primary"
                        disabled={isSavingField}
                      >
                        {isSavingField ? 'Добавление...' : '+ Добавить поле'}
                      </button>
                    </form>
                  ) : null}
                </div>
              ) : (
                /* 01.05 предпросмотр формы заявки до публикации */
                <form className="form-preview" onSubmit={handlePreviewCheck}>
                  <div className="form-preview__notice">
                    Режим предпросмотра формы (до публикации). Реальные заявки и файлы на этом этапе не сохраняются.
                  </div>

                  {activeNomination.formFields.length === 0 ? (
                    <div className="nominations-empty">
                      Добавьте хотя бы одно поле в конструкторе, чтобы увидеть предпросмотр.
                    </div>
                  ) : (
                    <>
                      {activeNomination.formFields.map((field) => {
                        const currentValue = previewValues[field.id]

                        if (field.type === 'consent') {
                          return (
                            <label key={field.id} className="preview-consent">
                              <input
                                type="checkbox"
                                checked={currentValue === true}
                                onChange={(e) =>
                                  setPreviewValues({
                                    ...previewValues,
                                    [field.id]: e.currentTarget.checked,
                                  })
                                }
                              />
                              <span>
                                {field.label}{' '}
                                <span className="preview-req-mark">
                                  {field.isRequired ? '* (обязательно)' : '(необязательно)'}
                                </span>
                              </span>
                            </label>
                          )
                        }

                        return (
                          <label key={field.id} className="nomination-form__field">
                            <span>
                              {field.label}{' '}
                              <span className="preview-req-mark">
                                {field.isRequired ? '* (обязательно)' : '(необязательно)'}
                              </span>
                            </span>

                            {field.type === 'short_text' ? (
                              <input
                                type="text"
                                value={typeof currentValue === 'string' ? currentValue : ''}
                                onChange={(e) =>
                                  setPreviewValues({
                                    ...previewValues,
                                    [field.id]: e.currentTarget.value,
                                  })
                                }
                              />
                            ) : null}

                            {field.type === 'long_text' ? (
                              <textarea
                                rows={3}
                                value={typeof currentValue === 'string' ? currentValue : ''}
                                onChange={(e) =>
                                  setPreviewValues({
                                    ...previewValues,
                                    [field.id]: e.currentTarget.value,
                                  })
                                }
                              />
                            ) : null}

                            {field.type === 'number' ? (
                              <input
                                type="number"
                                value={typeof currentValue === 'string' ? currentValue : ''}
                                onChange={(e) =>
                                  setPreviewValues({
                                    ...previewValues,
                                    [field.id]: e.currentTarget.value,
                                  })
                                }
                              />
                            ) : null}

                            {field.type === 'date' ? (
                              <input
                                type="date"
                                value={typeof currentValue === 'string' ? currentValue : ''}
                                onChange={(e) =>
                                  setPreviewValues({
                                    ...previewValues,
                                    [field.id]: e.currentTarget.value,
                                  })
                                }
                              />
                            ) : null}

                            {field.type === 'select' ? (
                              <select
                                value={typeof currentValue === 'string' ? currentValue : ''}
                                onChange={(e) =>
                                  setPreviewValues({
                                    ...previewValues,
                                    [field.id]: e.currentTarget.value,
                                  })
                                }
                              >
                                <option value="">— Выберите вариант —</option>
                                {field.options.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            ) : null}

                            {field.type === 'file' ? (
                              <input
                                type="file"
                                onChange={(e) =>
                                  setPreviewValues({
                                    ...previewValues,
                                    [field.id]: e.currentTarget.files?.[0]?.name ?? '',
                                  })
                                }
                              />
                            ) : null}
                          </label>
                        )
                      })}

                      {previewResult ? (
                        <div
                          className={
                            previewResult.type === 'ok'
                              ? 'preview-result preview-result--ok'
                              : 'preview-result preview-result--error'
                          }
                        >
                          {previewResult.text}
                        </div>
                      ) : null}

                      <button
                        type="submit"
                        className="nominations-btn nominations-btn--primary"
                      >
                        Проверить заполнение (предпросмотр)
                      </button>
                    </>
                  )}
                </form>
              )}
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}
