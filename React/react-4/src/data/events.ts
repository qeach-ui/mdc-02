export type FestivalEvent = {
  id: number
  title: string
  date: string
  location: string
  description: string
  registrationOpen: boolean
}

export const events: FestivalEvent[] = [
  {
    id: 1,
    title: 'Ночь музыки',
    date: '18 июля, 20:00',
    location: 'Главная сцена',
    description: 'Концерт местных групп',
    registrationOpen: true,
  },
  {
    id: 2,
    title: 'Основы городской фотографии',
    date: '18 июля, 12:00',
    location: 'Лекторий',
    description: 'Практическое занятие по съёмке городских пространств',
    registrationOpen: true,
  },
  {
    id: 3,
    title: 'Создание плаката',
    date: '18 июля, 14:30',
    location: 'Мастерская',
    description: 'Мастер-класс по композиции и типографике',
    registrationOpen: false,
  },
  {
    id: 4,
    title: 'Лекция о городской среде',
    date: '19 июля, 16:00',
    location: 'Городской парк',
    description: 'Встреча с архитекторами и обсуждение общественных пространств',
    registrationOpen: true,
  },
]