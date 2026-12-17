// 01.03 компонент рабочего раздела "Мероприятия": показывает список мероприятий с короткой сводкой и блок с основными сведениями о выбранном событии
// 01.04 формы создания и редактирования мероприятий которые доступны только при canManage === true

import { useState } from 'react'
import type { FormEvent } from 'react'
import type { EventStatus, FestivalEvent } from '../data/events'
import type { EventPayload } from '../services/api'
import './EventsSection.css'

type EventsSectionProps = {
  events: FestivalEvent[]
  activeEventId: string
  canManage: boolean
  onSelectEvent: (eventId: string) => void
  onCreateEvent: (payload: EventPayload) => Promise<void>
  onUpdateEvent: (eventId: string, payload: EventPayload) => Promise<void>
}

const EMPTY_FORM: EventPayload = {
  title: '',
  type: 'Творческий фестиваль',
  format: 'Онлайн',
  dates: '',
  applicationDeadline: '',
  status: 'Черновик',
  summary: '',
  description: '',
}

const STATUS_OPTIONS: EventStatus[] = [
  'Черновик',
  'Приём заявок',
  'Идёт оценивание',
]

export function EventsSection({
  events,
  activeEventId,
  canManage,
  onSelectEvent,
  onCreateEvent,
  onUpdateEvent,
}: EventsSectionProps) {
  // 01.04 состояние для режима формы (закрыта, создание или редактирование) полей ввода и ошибок сохранения
  const [formMode, setFormMode] = useState<'none' | 'create' | 'edit'>('none')
  const [formData, setFormData] = useState<EventPayload>(EMPTY_FORM)
  const [formError, setFormError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  // 01.03 по переданному activeEventId находим объект выбранного мероприятия чтобы показать его подробные сведения справа
  const activeEvent =
    events.find((event) => event.id === activeEventId) ?? events[0] ?? null

  function openCreateForm() {
    setFormData(EMPTY_FORM)
    setFormError('')
    setFormMode('create')
  }

  function openEditForm() {
    if (!activeEvent) return
    setFormData({
      title: activeEvent.title,
      type: activeEvent.type,
      format: activeEvent.format,
      dates: activeEvent.dates,
      applicationDeadline: activeEvent.applicationDeadline,
      status: activeEvent.status,
      summary: activeEvent.summary,
      description: activeEvent.description,
    })
    setFormError('')
    setFormMode('edit')
  }

  // 01.04 отправка формы создания или редактирования мероприятия на сервер через функции из App.tsx
  async function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError('')
    setIsSaving(true)

    try {
      if (formMode === 'create') {
        await onCreateEvent(formData)
      } else if (formMode === 'edit' && activeEvent) {
        await onUpdateEvent(activeEvent.id, formData)
      }
      setFormMode('none')
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Не удалось сохранить мероприятие.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="events-wrapper">
      <div className="events-toolbar">
        {canManage ? (
          <button
            type="button"
            className="events-toolbar__create"
            onClick={openCreateForm}
          >
            + Создать мероприятие
          </button>
        ) : (
          <div className="events-toolbar__readonly">
            Режим просмотра: изменение настроек доступно только организаторам.
          </div>
        )}
      </div>

      {/* 01.04 форма создания и редактирования показывается только организатору */}
      {canManage && formMode !== 'none' ? (
        <form className="event-form" onSubmit={handleFormSubmit}>
          <h3 className="event-form__title">
            {formMode === 'create'
              ? 'Новое мероприятие'
              : 'Редактирование мероприятия'}
          </h3>

          <div className="event-form__grid">
            <label className="event-form__field">
              <span>Название</span>
              <input
                type="text"
                value={formData.title}
                onChange={(e) =>
                  setFormData({ ...formData, title: e.currentTarget.value })
                }
                required
              />
            </label>

            <label className="event-form__field">
              <span>Тип</span>
              <input
                type="text"
                value={formData.type}
                onChange={(e) =>
                  setFormData({ ...formData, type: e.currentTarget.value })
                }
                required
              />
            </label>

            <label className="event-form__field">
              <span>Формат</span>
              <select
                value={formData.format}
                onChange={(e) =>
                  setFormData({ ...formData, format: e.currentTarget.value })
                }
              >
                <option value="Онлайн">Онлайн</option>
                <option value="Очный">Очный</option>
                <option value="Смешанный">Смешанный</option>
              </select>
            </label>

            <label className="event-form__field">
              <span>Статус</span>
              <select
                value={formData.status}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    status: e.currentTarget.value as EventStatus,
                  })
                }
              >
                {STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>

            <label className="event-form__field">
              <span>Даты проведения</span>
              <input
                type="text"
                placeholder="Например: 10–15 октября 2027"
                value={formData.dates}
                onChange={(e) =>
                  setFormData({ ...formData, dates: e.currentTarget.value })
                }
                required
              />
            </label>

            <label className="event-form__field">
              <span>Срок приёма заявок</span>
              <input
                type="text"
                placeholder="Например: До 1 октября 2027"
                value={formData.applicationDeadline}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    applicationDeadline: e.currentTarget.value,
                  })
                }
                required
              />
            </label>
          </div>

          <label className="event-form__field">
            <span>Короткая сводка (для списка)</span>
            <input
              type="text"
              value={formData.summary}
              onChange={(e) =>
                setFormData({ ...formData, summary: e.currentTarget.value })
              }
            />
          </label>

          <label className="event-form__field">
            <span>Описание</span>
            <textarea
              rows={3}
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.currentTarget.value })
              }
              required
            />
          </label>

          {formError ? <div className="event-form__error">{formError}</div> : null}

          <div className="event-form__actions">
            <button
              type="submit"
              className="event-form__save"
              disabled={isSaving}
            >
              {isSaving ? 'Сохранение...' : 'Сохранить'}
            </button>
            <button
              type="button"
              className="event-form__cancel"
              onClick={() => setFormMode('none')}
            >
              Отмена
            </button>
          </div>
        </form>
      ) : null}

      {events.length === 0 ? (
        <div className="events-empty">Пока нет доступных мероприятий.</div>
      ) : (
        <div className="events-section">
          <div className="events-section__list-block">
            <h3 className="events-section__heading">Список мероприятий</h3>

            <div className="events-section__list">
              {events.map((event) => {
                // 01.03 проверяем является ли это мероприятие активным чтобы выделить его карточку и кнопку
                const isActive = activeEvent ? event.id === activeEvent.id : false

                return (
                  <article
                    key={event.id}
                    className={
                      isActive ? 'event-card event-card--active' : 'event-card'
                    }
                  >
                    <div className="event-card__top">
                      <div className="event-card__title-group">
                        <h4 className="event-card__title">{event.title}</h4>
                        <span className="event-card__type">{event.type}</span>
                      </div>
                      <span className="event-card__status">{event.status}</span>
                    </div>

                    <p className="event-card__summary">{event.summary}</p>

                    <div className="event-card__bottom">
                      <span className="event-card__dates">{event.dates}</span>

                      {/* 01.03 при нажатии передаём id выбранного мероприятия наверх в App.tsx чтобы обновить состояние */}
                      <button
                        type="button"
                        className={
                          isActive
                            ? 'event-card__button event-card__button--active'
                            : 'event-card__button'
                        }
                        onClick={() => onSelectEvent(event.id)}
                      >
                        {isActive ? 'Выбрано' : 'Выбрать'}
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          </div>

          {/* 01.03 панель основных сведений о текущем выбранном мероприятии */}
          {activeEvent ? (
            <aside className="events-section__details">
              <div className="event-details__header">
                <div className="event-details__badge">Активное мероприятие</div>
                {canManage ? (
                  <button
                    type="button"
                    className="event-details__edit-btn"
                    onClick={openEditForm}
                  >
                    Редактировать
                  </button>
                ) : null}
              </div>

              <h3 className="event-details__title">{activeEvent.title}</h3>
              <p className="event-details__description">
                {activeEvent.description}
              </p>

              <dl className="event-details__meta">
                <div className="event-details__row">
                  <dt>Тип</dt>
                  <dd>{activeEvent.type}</dd>
                </div>
                <div className="event-details__row">
                  <dt>Формат</dt>
                  <dd>{activeEvent.format}</dd>
                </div>
                <div className="event-details__row">
                  <dt>Даты проведения</dt>
                  <dd>{activeEvent.dates}</dd>
                </div>
                <div className="event-details__row">
                  <dt>Приём заявок</dt>
                  <dd>{activeEvent.applicationDeadline}</dd>
                </div>
                <div className="event-details__row">
                  <dt>Текущий статус</dt>
                  <dd>{activeEvent.status}</dd>
                </div>
              </dl>
            </aside>
          ) : null}
        </div>
      )}
    </div>
  )
}
