import type { Registration } from './RegistrationForm'

type RegistrationListProps = {
  registrations: Registration[]
}

export function RegistrationList({ registrations }: RegistrationListProps) {
  if (registrations.length === 0) {
    return <p>Пока нет отправленных заявок</p>
  }

  return (
    <ul>
      {registrations.map(registration => (
        <li key={registration.id}>
          <p>{registration.name} ({registration.email})</p>
          <p>Мероприятие: {registration.eventTitle}</p>
          <p>Формат: {registration.visitType === 'offline' ? 'Очно' : 'Онлайн'}</p>
        </li>
      ))}
    </ul>
  )
}