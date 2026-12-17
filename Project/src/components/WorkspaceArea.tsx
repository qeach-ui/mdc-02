// Центральная область организатора, состоит из трёх частей: заголовка раздела, блока сводки по конкурсу и основной области


import { SummaryCard } from './SummaryCard'
import './WorkspaceArea.css'

export type SummaryBlock = {
  id: string
  title: string
  statusText: string
  description: string
}

type WorkspaceAreaProps = {
  sectionTitle: string
  sectionDescription: string
  placeholderTitle: string
  placeholderText: string
  summaryBlocks: SummaryBlock[]
}

export function WorkspaceArea({
  sectionTitle,
  sectionDescription,
  placeholderTitle,
  placeholderText,
  summaryBlocks,
}: WorkspaceAreaProps) {
  return (
    <main className="workspace">
      <section className="workspace__header">
        <h1 className="workspace__title">{sectionTitle}</h1>
        <p className="workspace__subtitle">{sectionDescription}</p>
      </section>

      {/* Области с информацией о ходе конкурса:заявки, номинации и работа жюри, для каждой используется компонент SummaryCard */}
      <section className="workspace__summary" aria-label="Сводная информация о ходе конкурса">
        <h2 className="workspace__block-heading">Сводка по текущему мероприятию</h2>
        <div className="workspace__summary-grid">
          {summaryBlocks.map((block) => (
            <SummaryCard
              key={block.id}
              title={block.title}
              statusText={block.statusText}
              description={block.description}
            />
          ))}
        </div>
      </section>
      
      {/* Основная зона выбранного раздела */}
      <section className="workspace__main-area" aria-label="Основная рабочая область">
        <h2 className="workspace__block-heading">Рабочая область раздела</h2>
        <div className="workspace__placeholder">
          <div className="workspace__placeholder-title">{placeholderTitle}</div>
          <p className="workspace__placeholder-text">{placeholderText}</p>
        </div>
      </section>
    </main>
  )
}
