// Главный компонент приложения для первого этапа, здесь весь рабочий экран организатора: верхняя панель боковое меню центральная область

import { TopBar } from './components/TopBar'
import { Sidebar } from './components/Sidebar'
import type { NavSection } from './components/Sidebar'
import { WorkspaceArea } from './components/WorkspaceArea'
import type { SummaryBlock } from './components/WorkspaceArea'
import './App.css'

// Список разделов для бокового меню взяла из ТЗ, чтобы сразу было видно что появится в проекте дальше
const PLATFORM_SECTIONS: NavSection[] = [
  { id: 'dashboard', label: 'Панель организатора' },
  { id: 'events', label: 'Мероприятия' },
  { id: 'nominations', label: 'Категории и номинации' },
  { id: 'form-builder', label: 'Конструктор формы' },
  { id: 'applications', label: 'Заявки и версии' },
  { id: 'stages', label: 'Этапы' },
  { id: 'jury-panel', label: 'Рабочая панель жюри' },
  { id: 'scores-summary', label: 'Сводка оценок' },
  { id: 'schedule', label: 'Расписание' },
  { id: 'results', label: 'Результаты' },
]

// Заглушки для заявок, номинаций и жюри). данных и подсчётов на этом этапе нет, поэтому везде стоит "нет данных"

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
  // Пока активный раздел задан просто строкой без useState
  const activeSectionId = 'dashboard'

  return (
    <div className="app-shell">
      <TopBar
        platformName="Платформа фестивалей и конкурсов"
        currentEventName="Мероприятие не выбрано"
        userRole="Организатор"
      />

      <div className="app-body">
        <Sidebar sections={PLATFORM_SECTIONS} activeSectionId={activeSectionId} />

        <WorkspaceArea
          sectionTitle="Панель организатора"
          sectionDescription="Общий рабочий экран управления мероприятиями и контроля хода конкурса."
          placeholderTitle="Область выбранного раздела"
          placeholderText="Здесь будут настраиваться параметры мероприятий, номинации, формы заявок и этапы отбора. Переключение разделов будет добавлено на следующем этапе."
          summaryBlocks={SUMMARY_BLOCKS}
        />
      </div>
    </div>
  )
}
