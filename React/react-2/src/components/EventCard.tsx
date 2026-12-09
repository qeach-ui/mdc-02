import type { FestivalEvent } from '../data/events'

type EventCardProps = {
  event: FestivalEvent
}

export function EventCard({ event }: EventCardProps) {
  return (
    <article className="event-card">
      <h3>{event.title}</h3>
      <p>{event.date}</p>
      <p>{event.location}</p>
      <p>{event.description}</p>
      <p>{event.registrationOpen ? 'Регистрация открыта' : 'Регистрация закрыта'}</p>
    </article>
  )
}