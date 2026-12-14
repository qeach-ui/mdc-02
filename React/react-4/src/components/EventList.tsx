import type { FestivalEvent } from '../data/events'
import { EventCard } from './EventCard'

type EventListProps = {
  events: FestivalEvent[]
}

export function EventList({ events }: EventListProps) {
  if (events.length === 0) {
    return <p>Пока нет запланированных мероприятий</p>
  }

  return (
    <div className="event-list">
      {events.map((event) => (
        <EventCard key={event.id} event={event} />
      ))}
    </div>
  )
}