// Шапка приложения, показывает название платформы, место для выбранного мероприятия и роль пользователя, все тексты приходят сюда сверху через props из App.tsx
// 01.04 в шапке отображаются имя текущего пользователя, его роль и кнопка выхода

import './TopBar.css'

type TopBarProps = {
  platformName: string
  currentEventName: string
  userName: string
  userRole: string
  onLogout: () => void
}

export function TopBar({
  platformName,
  currentEventName,
  userName,
  userRole,
  onLogout,
}: TopBarProps) {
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

      {/* [Сохраните ваш прежний комментарий перед event-slot] */}
      <div className="top-bar__event-slot">
        <span className="top-bar__event-label">Текущее мероприятие:</span>
        <span className="top-bar__event-name">{currentEventName}</span>
      </div>

      <div className="top-bar__user">
        <span className="top-bar__user-name">{userName}</span>
        <span className="top-bar__role">{userRole}</span>
        <button type="button" className="top-bar__logout" onClick={onLogout}>
          Выйти
        </button>
      </div>
    </header>
  )
}