export function HeroSection() {
  const festivalName = 'Летний город'
  const subtitle = 'Музыка, мастер-классы и встречи'
  const year = 2026

  return (
    <section id="hero">
      {/* Заголовок главного блока */}
      <h2>{festivalName}</h2>
      <p>{subtitle}</p>
      <p>Дата проведения: 18 июля {year} года</p>
      <img src="/festival.jpg" alt="Площадка фестиваля" />
    </section>
  )
}