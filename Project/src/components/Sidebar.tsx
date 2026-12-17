// Боковая панель с меню разделов платформы, компонент получает список пунктов и id активного раздела через props и просто рисует навигацию
// 01.02 передача функции onSelectSection из App.tsx для переключения экранов

import './Sidebar.css'

export type SectionId =
  | 'events'
  | 'nominations'
  | 'applications'
  | 'jury'
  | 'results'

export type NavSection = {
  id: SectionId
  label: string
}

type SidebarProps = {
  sections: NavSection[]
  activeSectionId: SectionId
  onSelectSection: (sectionId: SectionId) => void
}

export function Sidebar({
  sections,
  activeSectionId,
  onSelectSection,
}: SidebarProps) {
  return (
    <aside className="sidebar" aria-label="Разделы платформы">
      <div className="sidebar__title">Разделы платформы</div>

      <nav className="sidebar__nav">
        <ul className="sidebar__list">
          {sections.map((section) => {
            // Проверяем какой пункт сейчас выбран чтобы выделить его стилем
            // 01.02 активный пункт определяется сравнением id текущего пункта с activeSectionId из состояния, если они совпадают кнопке добавляется класс sidebar__button--active
            const isActive = section.id === activeSectionId

            return (
              <li key={section.id} className="sidebar__item">
                {/* 01.02 по клику передаём id выбранного раздела наверх в App.tsx */}
                <button
                  type="button"
                  className={
                    isActive
                      ? 'sidebar__button sidebar__button--active'
                      : 'sidebar__button'
                  }
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onSelectSection(section.id)}
                >
                  {section.label}
                </button>
              </li>
            )
          })}
        </ul>
      </nav>
    </aside>
  )
}