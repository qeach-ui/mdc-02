import { useState } from 'react'
import type { FestivalEvent } from '../data/events'

type EventCardProps = {
  event: FestivalEvent
}

export function EventCard({ event }: EventCardProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [isFavorite, setIsFavorite] = useState(false)

  return (
    <article>
      <h3>{event.title}</h3>
      <p>{event.date}</p>
      <p>{event.location}</p>
      <p>{event.registrationOpen ? 'Регистрация открыта' : 'Регистрация закрыта'}</p>

      <button
        type="button"
        onClick={() => setIsExpanded(current => !current)}
      >
        {isExpanded ? 'Скрыть' : 'Подробнее'}
      </button>

      <button
        type="button"
        onClick={() => setIsFavorite(current => !current)}
      >
        {isFavorite ? 'В избранном' : 'Добавить в избранное'}
      </button>

      {isExpanded && <p>{event.description}</p>}
    </article>
  )
}