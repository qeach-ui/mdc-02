import { SiteHeader } from './components/SiteHeader'
import { HeroSection } from './components/HeroSection'
import { Section } from './components/Section'
import { EventList } from './components/EventList'
import { VisitCounter } from './components/VisitCounter'
import { SavedPlaces } from './components/SavedPlaces'
import { VenueSection } from './components/VenueSection'
import { SiteFooter } from './components/SiteFooter'
import { events } from './data/events'
import './App.css'

export default function App() {
  return (
    <>
      <SiteHeader />
      <main>
        <HeroSection />
        <Section id="program" title="Программа мероприятий">
          <EventList events={events} />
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