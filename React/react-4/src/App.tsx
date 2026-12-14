import { useState } from 'react'
import { SiteHeader } from './components/SiteHeader'
import { HeroSection } from './components/HeroSection'
import { Section } from './components/Section'
import { EventList } from './components/EventList'
import { VisitCounter } from './components/VisitCounter'
import { SavedPlaces } from './components/SavedPlaces'
import { RegistrationForm } from './components/RegistrationForm'
import type { Registration } from './components/RegistrationForm'
import { RegistrationList } from './components/RegistrationList'
import { VenueSection } from './components/VenueSection'
import { SiteFooter } from './components/SiteFooter'
import { events } from './data/events'
import './App.css'

export default function App() {
  const [registrations, setRegistrations] = useState<Registration[]>([])

  function handleRegister(registration: Registration) {
    setRegistrations(current => [...current, registration])
  }

  return (
    <>
      <SiteHeader />
      <main>
        <HeroSection />
        <Section id="program" title="Программа мероприятий">
          <EventList events={events} />
        </Section>
        <Section title="Регистрация на мероприятие">
          <RegistrationForm events={events} onRegister={handleRegister} />
        </Section>
        <Section title="Отправленные заявки">
          <RegistrationList registrations={registrations} />
        </Section>
        <Section title="Счётчик посещений">
          <VisitCounter />
        </Section>
        <Section title="Сохранённые площадки">
          <SavedPlaces />
        </Section>
        <VenueSection />
      </main>
      <SiteFooter />
    </>
  )
}