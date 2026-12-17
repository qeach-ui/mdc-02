// Боковая панель с меню разделов платформы, компонент получает список пунктов и id активного раздела через props и просто рисует навигацию

import './Sidebar.css'

export type NavSection = {
  id: string
  label: string
}

type SidebarProps = {
  sections: NavSection[]
  activeSectionId: string
}

export function Sidebar({ sections, activeSectionId }: SidebarProps) {
  return (
    <aside className="sidebar" aria-label="Разделы платформы">
      <div className="sidebar__title">Разделы платформы</div>

      <nav className="sidebar__nav">
        <ul className="sidebar__list">
          {sections.map((section) => {
            // Проверяем какой пункт сейчас выбран чтобы выделить его стилем
            const isActive = section.id === activeSectionId

            return (
              <li key={section.id} className="sidebar__item">
                <button
                  type="button"
                  className={
                    isActive
                      ? 'sidebar__button sidebar__button--active'
                      : 'sidebar__button'
                  }
                  aria-current={isActive ? 'page' : undefined}
                >
                  {section.label}
                </button>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="sidebar__hint">
        Переключение разделов будет реализовано на этапе 01.02.
      </div>
    </aside>
  )
}
