import { useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import type { FestivalEvent } from '../data/events'

export type Registration = {
  id: number
  name: string
  email: string
  eventId: string
  eventTitle: string
  visitType: 'offline' | 'online'
}

type RegistrationValues = {
  name: string
  email: string
  eventId: string
  visitType: 'offline' | 'online'
  accepted: boolean
}

type RegistrationFormProps = {
  events: FestivalEvent[]
  onRegister: (registration: Registration) => void
}

const initialValues: RegistrationValues = {
  name: '',
  email: '',
  eventId: '',
  visitType: 'offline',
  accepted: false,
}

export function RegistrationForm({ events, onRegister }: RegistrationFormProps) {
  const [form, setForm] = useState<RegistrationValues>(initialValues)
  const [error, setError] = useState('')

  function handleNameChange(event: ChangeEvent<HTMLInputElement>) {
    const value = event.currentTarget.value

    setForm(current => ({
      ...current,
      name: value,
    }))
  }

  function handleEmailChange(event: ChangeEvent<HTMLInputElement>) {
    const value = event.currentTarget.value

    setForm(current => ({
      ...current,
      email: value,
    }))
  }

  function handleEventChange(event: ChangeEvent<HTMLSelectElement>) {
    const value = event.currentTarget.value

    setForm(current => ({
      ...current,
      eventId: value,
    }))
  }

  function handleVisitTypeChange(event: ChangeEvent<HTMLInputElement>) {
    const value = event.currentTarget.value

    if (value === 'offline' || value === 'online') {
      setForm(current => ({
        ...current,
        visitType: value,
      }))
    }
  }

  function handleAcceptedChange(event: ChangeEvent<HTMLInputElement>) {
    const checked = event.currentTarget.checked

    setForm(current => ({
      ...current,
      accepted: checked,
    }))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const normalizedName = form.name.trim()
    if (normalizedName.length < 2) {
      setError('Имя должно содержать минимум два символа')
      return
    }

    const normalizedEmail = form.email.trim()
    if (normalizedEmail === '') {
      setError('Введите электронную почту')
      return
    }

    const selectedEvent = events.find(item => String(item.id) === form.eventId)
    if (!selectedEvent) {
      setError('Выберите мероприятие')
      return
    }

    if (!form.accepted) {
      setError('Необходимо согласие с правилами участия')
      return
    }

    setError('')
    onRegister({
      id: Date.now(),
      name: normalizedName,
      email: normalizedEmail,
      eventId: form.eventId,
      eventTitle: selectedEvent.title,
      visitType: form.visitType,
    })
    setForm(initialValues)
  }

  return (
    <form onSubmit={handleSubmit}>
      <div>
        <label htmlFor="registration-name">Имя участника</label>
        <input
          id="registration-name"
          name="name"
          type="text"
          value={form.name}
          onChange={handleNameChange}
          required
          minLength={2}
        />
      </div>

      <div>
        <label htmlFor="registration-email">Электронная почта</label>
        <input
          id="registration-email"
          name="email"
          type="email"
          value={form.email}
          onChange={handleEmailChange}
          required
        />
      </div>

      <div>
        <label htmlFor="registration-event">Мероприятие</label>
        <select
          id="registration-event"
          name="eventId"
          value={form.eventId}
          onChange={handleEventChange}
          required
        >
          <option value="">Выберите мероприятие</option>
          {events.map(item => (
            <option key={item.id} value={String(item.id)}>
              {item.title}
            </option>
          ))}
        </select>
      </div>

      <fieldset>
        <legend>Формат участия</legend>

        <label>
          <input
            type="radio"
            name="visitType"
            value="offline"
            checked={form.visitType === 'offline'}
            onChange={handleVisitTypeChange}
          />
          Очно
        </label>

        <label>
          <input
            type="radio"
            name="visitType"
            value="online"
            checked={form.visitType === 'online'}
            onChange={handleVisitTypeChange}
          />
          Онлайн
        </label>
      </fieldset>

      <div>
        <label>
          <input
            name="accepted"
            type="checkbox"
            checked={form.accepted}
            onChange={handleAcceptedChange}
            required
          />
          Согласен с правилами участия
        </label>
      </div>

      {error !== '' && <p>{error}</p>}

      <button type="submit">Отправить заявку</button>
    </form>
  )
}