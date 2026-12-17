// 01.03 компонент рабочего раздела "Мероприятия": показывает список мероприятий с короткой сводкой и блок с основными сведениями о выбранном событии

import type { FestivalEvent } from '../data/events'
import './EventsSection.css'

type EventsSectionProps = {
  events: FestivalEvent[]
  activeEventId: string
  onSelectEvent: (eventId: string) => void
}

export function EventsSection({
  events,
  activeEventId,
  onSelectEvent,
}: EventsSectionProps) {
  // 01.03 по переданному activeEventId находим объект выбранного мероприятия чтобы показать его подробные сведения справа
  const activeEvent =
    events.find((event) => event.id === activeEventId) ?? events[0]

  return (
    <div className="events-section">
      <div className="events-section__list-block">
        <h3 className="events-section__heading">Список мероприятий</h3>

        <div className="events-section__list">
          {events.map((event) => {
            // 01.03 проверяем является ли это мероприятие активным чтобы выделить его карточку и кнопку
            const isActive = event.id === activeEvent.id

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
      <aside className="events-section__details">
        <div className="event-details__badge">Активное мероприятие</div>
        <h3 className="event-details__title">{activeEvent.title}</h3>
        <p className="event-details__description">{activeEvent.description}</p>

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
    </div>
  )
}