// Отдельный переиспользуемый компонент для карточки информации. Вынесла его отдельно чтобы не дублировать одну и туже разметку три раза

import './SummaryCard.css'

type SummaryCardProps = {
  title: string
  statusText: string
  description: string
}

export function SummaryCard({ title, statusText, description }: SummaryCardProps) {
  return (
    <article className="summary-card">
      <div className="summary-card__header">
        <h3 className="summary-card__title">{title}</h3>
        <span className="summary-card__badge">{statusText}</span>
      </div>
      <p className="summary-card__description">{description}</p>
    </article>
  )
}
