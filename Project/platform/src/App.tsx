// Главный компонент приложения для первого этапа, здесь весь рабочий экран организатора: верхняя панель боковое меню центральная область
// 01.02 добавлено переключение разделов через useState
// 01.03 добавлен список демонстрационных мероприятий и выбор активного события через useState
// 01.04 авторизация пользователей и загрузка, создание и редактирование мероприятий через Laravel API

import { useEffect, useState } from 'react'
import { TopBar } from './components/TopBar'
import { Sidebar } from './components/Sidebar'
import type { NavSection, SectionId } from './components/Sidebar'
import { WorkspaceArea } from './components/WorkspaceArea'
import type { SummaryBlock } from './components/WorkspaceArea'
import { EventsSection } from './components/EventsSection'
import { LoginForm } from './components/LoginForm'
import type { FestivalEvent } from './data/events'
import {
  clearToken,
  createEventRequest,
  getEventsRequest,
  getMeRequest,
  getSavedToken,
  loginRequest,
  logoutRequest,
  saveToken,
  updateEventRequest,
} from './services/api'
import type { EventPayload } from './services/api'
import { canUserManageEvents, ROLE_LABELS } from './types/auth'
import type { User } from './types/auth'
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
  // 01.04 хранение токена и данных вошедшего пользователя, без входа показывается форма LoginForm
  const [token, setToken] = useState<string | null>(() => getSavedToken())
  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(Boolean(getSavedToken()))

  // 01.02 в состоянии activeSectionId хранится id выбранного раздела (по умолчанию открыты "мероприятия"), при нажатии на пункт меню состояние обновляется и React перерисовывает нужный раздел
  const [activeSectionId, setActiveSectionId] = useState<SectionId>('events')

  // 01.03 в состоянии activeEventId хранится id выбранного мероприятия (по умолчанию первое из массива DEMO_EVENTS)
  // 01.04 теперь список мероприятий загружается с сервера Laravel и хранится в состоянии events
  const [events, setEvents] = useState<FestivalEvent[]>([])
  const [activeEventId, setActiveEventId] = useState<string>('')
  const [isLoadingEvents, setIsLoadingEvents] = useState<boolean>(false)
  const [loadError, setLoadError] = useState<string>('')

  useEffect(() => {
    if (!token) {
      setIsAuthChecking(false)
      return
    }

    let cancelled = false

    async function loadSessionAndEvents(authToken: string) {
      setIsLoadingEvents(true)
      setLoadError('')

      try {
        const user = await getMeRequest(authToken)
        const loadedEvents = await getEventsRequest(authToken)

        if (cancelled) return

        setCurrentUser(user)
        setEvents(loadedEvents)
        setActiveEventId((prev) =>
          loadedEvents.some((item) => item.id === prev)
            ? prev
            : (loadedEvents[0]?.id ?? ''),
        )
      } catch (err) {
        if (cancelled) return
        clearToken()
        setToken(null)
        setCurrentUser(null)
        setLoadError(
          err instanceof Error ? err.message : 'Сессия истекла, войдите снова.',
        )
      } finally {
        if (!cancelled) {
          setIsAuthChecking(false)
          setIsLoadingEvents(false)
        }
      }
    }

    void loadSessionAndEvents(token)

    return () => {
      cancelled = true
    }
  }, [token])

  async function handleLogin(email: string, password: string) {
    const result = await loginRequest(email, password)
    saveToken(result.token)
    setCurrentUser(result.user)
    setToken(result.token)
  }

  async function handleLogout() {
    if (token) {
      try {
        await logoutRequest(token)
      } catch {
        // Игнорируем сетевую ошибку при выходе и всё равно очищаем локальную сессию
      }
    }
    clearToken()
    setToken(null)
    setCurrentUser(null)
    setEvents([])
    setActiveEventId('')
  }

  // 01.04 создание мероприятия через POST /api/events — сразу добавляем его в список и делаем активным
  async function handleCreateEvent(payload: EventPayload) {
    if (!token) return
    const created = await createEventRequest(token, payload)
    setEvents((prev) => [created, ...prev])
    setActiveEventId(created.id)
  }

  // 01.04 обновление выбранного мероприятия через PUT /api/events/{id}
  async function handleUpdateEvent(eventId: string, payload: EventPayload) {
    if (!token) return
    const updated = await updateEventRequest(token, eventId, payload)
    setEvents((prev) =>
      prev.map((item) => (item.id === eventId ? updated : item)),
    )
    setActiveEventId(updated.id)
  }

  if (isAuthChecking) {
    return <div className="app-loading">Проверка сессии...</div>
  }

  if (!currentUser) {
    return <LoginForm onLogin={handleLogin} />
  }

  // 01.02 по текущему activeSectionId находим нужный объект раздела чтобы передать его заголовок и текст заглушку в центральную рабочую область
  const activeSection =
    PLATFORM_SECTIONS.find((section) => section.id === activeSectionId) ??
    PLATFORM_SECTIONS[0]

  // 01.03 по activeEventId находим объект активного мероприятия чтобы передавать его название в шапку TopBar и в заглушки других разделов
  const activeEvent =
    events.find((event) => event.id === activeEventId) ?? events[0] ?? null

  const activeEventName = activeEvent ? activeEvent.title : 'Мероприятие не выбрано'
  const canManage = canUserManageEvents(currentUser.role)

  return (
    <div className="app-shell">
      <TopBar
        platformName="Платформа фестивалей и конкурсов"
        currentEventName={activeEventName}
        userName={currentUser.name}
        userRole={ROLE_LABELS[currentUser.role]}
        onLogout={handleLogout}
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
          activeEventName={activeEventName}
          placeholderTitle={activeSection.placeholderTitle}
          placeholderText={activeSection.placeholderText}
          summaryBlocks={SUMMARY_BLOCKS}
        >
          {/* 01.03 для раздела "Мероприятия" выводим рабочий компонент EventsSection для остальных разделов остаётся заглушка с названием выбранного мероприятия */}
          {activeSectionId === 'events' ? (
            isLoadingEvents ? (
              <div>Загрузка мероприятий...</div>
            ) : loadError ? (
              <div>{loadError}</div>
            ) : (
              <EventsSection
                events={events}
                activeEventId={activeEventId}
                canManage={canManage}
                onSelectEvent={setActiveEventId}
                onCreateEvent={handleCreateEvent}
                onUpdateEvent={handleUpdateEvent}
              />
            )
          ) : null}
        </WorkspaceArea>
      </div>
    </div>
  )
}
