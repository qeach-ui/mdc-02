// Главный компонент приложения для первого этапа, здесь весь рабочий экран организатора: верхняя панель боковое меню центральная область
// 01.02 добавлено переключение разделов через useState
// 01.03 добавлен список демонстрационных мероприятий и выбор активного события через useState
// 01.04 авторизация пользователей и загрузка, создание и редактирование мероприятий через Laravel API
// 01.05 подключен раздел "номинации": загрузка номинаций и полей формы только для текущего выбранного мероприятия
// 01.06 подключен раздел "заявки": черновики, отправка, версии, файлы и смена статуса организатором

import { useEffect, useState } from 'react'
import { TopBar } from './components/TopBar'
import { Sidebar } from './components/Sidebar'
import type { NavSection, SectionId } from './components/Sidebar'
import { WorkspaceArea } from './components/WorkspaceArea'
import type { SummaryBlock } from './components/WorkspaceArea'
import { EventsSection } from './components/EventsSection'
import { NominationsSection } from './components/NominationsSection'
import { ApplicationsSection } from './components/ApplicationsSection'
import { LoginForm } from './components/LoginForm'
import type { FestivalEvent } from './data/events'
import {
  clearToken,
  createEventRequest,
  createFormFieldRequest,
  createNominationRequest,
  deleteFormFieldRequest,
  deleteNominationRequest,
  downloadApplicationVersionFileRequest,
  getApplicationsRequest,
  getEventsRequest,
  getMeRequest,
  getNominationsRequest,
  getSavedToken,
  loginRequest,
  logoutRequest,
  saveApplicationDraftRequest,
  saveToken,
  submitApplicationRequest,
  updateApplicationStatusRequest,
  updateEventRequest,
  uploadApplicationFileRequest,
} from './services/api'
import type {
  ApplicationPayload,
  EventPayload,
  FormFieldPayload,
  NominationPayload,
} from './services/api'
import { canUserManageEvents, ROLE_LABELS } from './types/auth'
import type { User } from './types/auth'
import type { ApplicationItem, ApplicationStatus } from './types/application'
import type { Nomination } from './types/nomination'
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

  // 01.05 номинации и поля формы всегда привязаны к текущему активному мероприятию
  const [nominations, setNominations] = useState<Nomination[]>([])
  const [isLoadingNominations, setIsLoadingNominations] = useState<boolean>(false)
  const [nominationsError, setNominationsError] = useState<string>('')

  // 01.06 заявки участников по активному мероприятию: участник видит свои, организатор все поданные
  const [applications, setApplications] = useState<ApplicationItem[]>([])
  const [isLoadingApplications, setIsLoadingApplications] = useState<boolean>(false)
  const [applicationsError, setApplicationsError] = useState<string>('')
  const [applicationsRefreshKey, setApplicationsRefreshKey] = useState<number>(0)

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

  // 01.05 при смене активного мероприятия загружаем с сервера только его номинации и формы
  useEffect(() => {
    if (!token || !activeEventId) {
      setNominations([])
      return
    }

    let cancelled = false

    async function loadNominations(authToken: string, eventId: string) {
      setIsLoadingNominations(true)
      setNominationsError('')

      try {
        const loaded = await getNominationsRequest(authToken, eventId)
        if (!cancelled) {
          setNominations(loaded)
        }
      } catch (err) {
        if (!cancelled) {
          setNominations([])
          setNominationsError(
            err instanceof Error ? err.message : 'Не удалось загрузить номинации.',
          )
        }
      } finally {
        if (!cancelled) {
          setIsLoadingNominations(false)
        }
      }
    }

    void loadNominations(token, activeEventId)

    return () => {
      cancelled = true
    }
  }, [token, activeEventId])

  // 01.06 при смене активного мероприятия или после обновления загружаем заявки текущего мероприятия
  useEffect(() => {
    const canViewApplications =
      currentUser?.role === 'participant' ||
      (currentUser ? canUserManageEvents(currentUser.role) : false)

    if (!token || !activeEventId || !canViewApplications) {
      setApplications([])
      setIsLoadingApplications(false)
      setApplicationsError('')
      return
    }

    let cancelled = false

    async function loadApplications(authToken: string, eventId: string) {
      setIsLoadingApplications(true)
      setApplicationsError('')

      try {
        const loaded = await getApplicationsRequest(authToken, eventId)
        if (!cancelled) {
          setApplications(loaded)
        }
      } catch (err) {
        if (!cancelled) {
          setApplications([])
          setApplicationsError(
            err instanceof Error ? err.message : 'Не удалось загрузить заявки.',
          )
        }
      } finally {
        if (!cancelled) {
          setIsLoadingApplications(false)
        }
      }
    }

    void loadApplications(token, activeEventId)

    return () => {
      cancelled = true
    }
  }, [token, activeEventId, currentUser?.role, applicationsRefreshKey])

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
    setNominations([])
    setApplications([])
    setApplicationsError('')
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

  // 01.05 создание и удаление номинаций и полей формы выбранного мероприятия
  async function handleCreateNomination(payload: NominationPayload) {
    if (!token || !activeEventId) return
    const created = await createNominationRequest(token, activeEventId, payload)
    setNominations((prev) => [...prev, created])
  }

  async function handleDeleteNomination(nominationId: string) {
    if (!token) return
    await deleteNominationRequest(token, nominationId)
    setNominations((prev) => prev.filter((item) => item.id !== nominationId))
  }

  async function handleCreateField(
    nominationId: string,
    payload: FormFieldPayload,
  ) {
    if (!token) return
    const createdField = await createFormFieldRequest(token, nominationId, payload)
    setNominations((prev) =>
      prev.map((nomination) =>
        nomination.id === nominationId
          ? { ...nomination, formFields: [...nomination.formFields, createdField] }
          : nomination,
      ),
    )
  }

  async function handleDeleteField(nominationId: string, fieldId: string) {
    if (!token) return
    await deleteFormFieldRequest(token, fieldId)
    setNominations((prev) =>
      prev.map((nomination) =>
        nomination.id === nominationId
          ? {
              ...nomination,
              formFields: nomination.formFields.filter(
                (field) => field.id !== fieldId,
              ),
            }
          : nomination,
      ),
    )
  }

  // 01.06 сохранение черновика, отправка заявки и смена статуса организатором
  async function handleSaveApplicationDraft(
    payload: ApplicationPayload,
  ): Promise<ApplicationItem> {
    if (!token) throw new Error('Нет активной сессии.')

    const saved = await saveApplicationDraftRequest(token, payload)
    setApplications((prev) =>
      prev.some((item) => item.id === saved.id)
        ? prev.map((item) => (item.id === saved.id ? saved : item))
        : [saved, ...prev],
    )
    return saved
  }

  async function handleSubmitApplication(
    payload: ApplicationPayload,
  ): Promise<ApplicationItem> {
    if (!token) throw new Error('Нет активной сессии.')

    const saved = await submitApplicationRequest(token, payload)
    setApplications((prev) =>
      prev.some((item) => item.id === saved.id)
        ? prev.map((item) => (item.id === saved.id ? saved : item))
        : [saved, ...prev],
    )
    return saved
  }

  async function handleUpdateApplicationStatus(
    applicationId: string,
    status: ApplicationStatus,
  ): Promise<void> {
    if (!token) throw new Error('Нет активной сессии.')

    const updated = await updateApplicationStatusRequest(
      token,
      applicationId,
      status,
    )
    setApplications((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item)),
    )
  }

  // 01.06 загрузка и скачивание файлов заявки через API с токеном
  async function handleUploadApplicationFile(
    eventId: string,
    nominationId: string,
    file: File,
  ) {
    if (!token) throw new Error('Нет активной сессии.')
    return uploadApplicationFileRequest(token, eventId, nominationId, file)
  }

  async function handleDownloadApplicationFile(
    versionId: string,
    fieldId: string,
  ): Promise<Blob> {
    if (!token) throw new Error('Нет активной сессии.')
    return downloadApplicationVersionFileRequest(token, versionId, fieldId)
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
  const submittedApplicationsCount = applications.filter(
    (application) => application.versions.length > 0,
  ).length

  // Заглушки для заявок, номинаций и жюри. На этапе 01.06 показываем количество поданных заявок выбранного мероприятия
  const summaryBlocks: SummaryBlock[] = [
    {
      id: 'applications',
      title: 'Заявки',
      statusText:
        submittedApplicationsCount > 0
          ? `Подано: ${submittedApplicationsCount}`
          : 'Нет данных',
      description:
        'Здесь появится сводная информация о поступивших заявках, статусах проверки и версиях.',
    },
    {
      id: 'nominations',
      title: 'Номинации',
      statusText:
        nominations.length > 0 ? `Всего: ${nominations.length}` : 'Нет данных',
      description:
        'Структура категорий, номинаций и форм заявок выбранного мероприятия.',
    },
    {
      id: 'jury',
      title: 'Работа жюри',
      statusText: 'Нет данных',
      description:
        'Здесь появится информация о назначенных судьях, критериях и прогрессе оценивания.',
    },
  ]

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
          summaryBlocks={summaryBlocks}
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

          {/* 01.05 для раздела "номинации" выводим рабочий компонент NominationsSection с привязкой к текущему мероприятию */}
          {activeSectionId === 'nominations' ? (
            <NominationsSection
              eventName={activeEventName}
              hasActiveEvent={Boolean(activeEvent)}
              nominations={nominations}
              isLoading={isLoadingNominations}
              loadError={nominationsError}
              canManage={canManage}
              onCreateNomination={handleCreateNomination}
              onDeleteNomination={handleDeleteNomination}
              onCreateField={handleCreateField}
              onDeleteField={handleDeleteField}
            />
          ) : null}

          {/* 01.06 для раздела "заявки" выводим форму участника и список заявок организатора */}
          {activeSectionId === 'applications' ? (
            <ApplicationsSection
              eventName={activeEventName}
              hasActiveEvent={Boolean(activeEvent)}
              events={events}
              activeEventId={activeEventId}
              onSelectEvent={setActiveEventId}
              nominations={nominations}
              isLoadingNominations={isLoadingNominations}
              nominationsError={nominationsError}
              applications={applications}
              isLoadingApplications={isLoadingApplications}
              applicationsError={applicationsError}
              currentUser={currentUser}
              canManage={canManage}
              onRefreshApplications={() =>
                setApplicationsRefreshKey((prev) => prev + 1)
              }
              onSaveDraft={handleSaveApplicationDraft}
              onSubmitApplication={handleSubmitApplication}
              onUpdateStatus={handleUpdateApplicationStatus}
              onUploadFile={handleUploadApplicationFile}
              onDownloadFile={handleDownloadApplicationFile}
            />
          ) : null}
        </WorkspaceArea>
      </div>
    </div>
  )
}
