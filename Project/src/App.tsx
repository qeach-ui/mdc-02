// Главный компонент приложения для первого этапа, здесь весь рабочий экран организатора: верхняя панель боковое меню центральная область
// 01.02 добавлено переключение разделов через useState
// 01.03 добавлен список демонстрационных мероприятий и выбор активного события через useState

import { useState } from 'react'
import { TopBar } from './components/TopBar'
import { Sidebar } from './components/Sidebar'
import type { NavSection, SectionId } from './components/Sidebar'
import { WorkspaceArea } from './components/WorkspaceArea'
import type { SummaryBlock } from './components/WorkspaceArea'
import { EventsSection } from './components/EventsSection'
import { DEMO_EVENTS } from './data/events'
import './App.css'

type SectionContent = {
  id: SectionId
  label: string
  subtitle: string
  placeholderTitle: string
  placeholderText: string
}

// Список разделов для бокового меню взяла из ТЗ, чтобы сразу было видно что появится в проекте дальше
// 01.02 описала основные разделы платформы,у каждого раздела есть свой id, название для меню и отдельная заглушка для центральной области
const PLATFORM_SECTIONS: SectionContent[] = [
  {
    id: 'events',
    label: 'Мероприятия',
    subtitle: 'Управление конкурсами, фестивалями, сроками и правилами проведения.',
    placeholderTitle: 'Раздел «Мероприятия»',
    placeholderText:
      'Здесь организатор будет создавать фестивали и конкурсы, задавать даты, сроки приёма заявок и общий статус мероприятия.',
  },
  {
    id: 'nominations',
    label: 'Номинации',
    subtitle: 'Настройка структуры категорий, номинаций и ограничений конкурса.',
    placeholderTitle: 'Раздел «Номинации»',
    placeholderText:
      'Здесь будут добавляться категории и номинации внутри мероприятия, их описания, правила участия и допустимое число заявок.',
  },
  {
    id: 'applications',
    label: 'Заявки',
    subtitle: 'Просмотр поданных заявок участников, их статусов и версий.',
    placeholderTitle: 'Раздел «Заявки»',
    placeholderText:
      'Здесь появится список заявок с ответами и файлами участников, проверка статусов, возврат на доработку и история версий.',
  },
  {
    id: 'jury',
    label: 'Жюри',
    subtitle: 'Назначение судей на номинации и контроль процесса оценивания.',
    placeholderTitle: 'Раздел «Жюри»',
    placeholderText:
      'Здесь будут настраиваться состав жюри, распределение заявок между судьями, критерии оценки и сводка выставленных баллов.',
  },
  {
    id: 'results',
    label: 'Результаты',
    subtitle: 'Подведение итогов конкурса, финалисты, победители и награды.',
    placeholderTitle: 'Раздел «Результаты»',
    placeholderText:
      'Здесь будут формироваться итоговый рейтинг после завершения оценивания, список финалистов, призовые места и дополнительные награды.',
  },
]

const NAV_ITEMS: NavSection[] = PLATFORM_SECTIONS.map((section) => ({
  id: section.id,
  label: section.label,
}))

// Заглушки для заявок, номинаций и жюри. данных и подсчётов на этом этапе нет, поэтому везде стоит "нет данных"
const SUMMARY_BLOCKS: SummaryBlock[] = [
  {
    id: 'applications',
    title: 'Заявки',
    statusText: 'Нет данных',
    description:
      'Здесь появится сводная информация о поступивших заявках, статусах проверки и версиях.',
  },
  {
    id: 'nominations',
    title: 'Номинации',
    statusText: 'Нет данных',
    description:
      'Здесь будет отображаться сводка по категориям, номинациям и лимитам участников.',
  },
  {
    id: 'jury',
    title: 'Работа жюри',
    statusText: 'Нет данных',
    description:
      'Здесь появится информация о назначенных судьях, критериях и прогрессе оценивания.',
  },
]

export default function App() {
  // 01.02 в состоянии activeSectionId хранится id выбранного раздела (по умолчанию открыты "мероприятия"), при нажатии на пункт меню состояние обновляется и React перерисовывает нужный раздел
  const [activeSectionId, setActiveSectionId] = useState<SectionId>('events')

  // 01.03 в состоянии activeEventId хранится id выбранного мероприятия (по умолчанию первое из массива DEMO_EVENTS)
  const [activeEventId, setActiveEventId] = useState<string>(DEMO_EVENTS[0].id)

  // 01.02 по текущему activeSectionId находим нужный объект раздела чтобы передать его заголовок и текст заглушку в центральную рабочую область
  const activeSection =
    PLATFORM_SECTIONS.find((section) => section.id === activeSectionId) ??
    PLATFORM_SECTIONS[0]

  // 01.03 по activeEventId находим объект активного мероприятия чтобы передавать его название в шапку TopBar и в заглушки других разделов
  const activeEvent =
    DEMO_EVENTS.find((event) => event.id === activeEventId) ?? DEMO_EVENTS[0]

  return (
    <div className="app-shell">
      <TopBar
        platformName="Платформа фестивалей и конкурсов"
        currentEventName={activeEvent.title}
        userRole="Организатор"
      />

      <div className="app-body">
        <Sidebar
          sections={NAV_ITEMS}
          activeSectionId={activeSectionId}
          onSelectSection={setActiveSectionId}
        />

        {/*01.02 при переключении раздела меняется только содержимое WorkspaceArea (заголовок и заглушка), а шапка TopBar, боковое меню Sidebar и блок сводки остаются на своих местах */}
        <WorkspaceArea
          sectionTitle={activeSection.label}
          sectionDescription={activeSection.subtitle}
          activeEventName={activeEvent.title}
          placeholderTitle={activeSection.placeholderTitle}
          placeholderText={activeSection.placeholderText}
          summaryBlocks={SUMMARY_BLOCKS}
        >
          {/* 01.03 для раздела "Мероприятия" выводим рабочий компонент EventsSection для остальных разделов остаётся заглушка с названием выбранного мероприятия */}
          {activeSectionId === 'events' ? (
            <EventsSection
              events={DEMO_EVENTS}
              activeEventId={activeEventId}
              onSelectEvent={setActiveEventId}
            />
          ) : null}
        </WorkspaceArea>
      </div>
    </div>
  )
}