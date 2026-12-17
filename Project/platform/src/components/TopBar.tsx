// Шапка приложения, показывает название платформы, место для выбранного мероприятия и роль пользователя, все тексты приходят сюда сверху через props из App.tsx

import './TopBar.css'

type TopBarProps = {
  platformName: string
  currentEventName: string
  userRole: string
}

export function TopBar({ platformName, currentEventName, userRole }: TopBarProps) {
  return (
    <header className="top-bar">
      <div className="top-bar__brand">
        <span className="top-bar__logo" aria-hidden="true">
          ФК
        </span>
        <div>
          <div className="top-bar__platform-name">{platformName}</div>
          <div className="top-bar__platform-subtitle">SaaS-система управления конкурсами</div>
        </div>
      </div>

      {/* Область для названия активного мероприятия */}
      <div className="top-bar__event-slot">
        <span className="top-bar__event-label">Текущее мероприятие:</span>
        <span className="top-bar__event-name">{currentEventName}</span>
      </div>

      <div className="top-bar__role">{userRole}</div>
    </header>
  )
}
