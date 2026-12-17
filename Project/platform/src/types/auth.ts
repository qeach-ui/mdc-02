// 01.04 роли пользователей из ТЗ, их русские названия и проверка может ли роль редактировать мероприятия

export type UserRole =
  | 'chief_organizer'
  | 'organizer'
  | 'jury'
  | 'participant'
  | 'observer'

export type User = {
  id: number
  name: string
  email: string
  role: UserRole
}

export const ROLE_LABELS: Record<UserRole, string> = {
  chief_organizer: 'Главный организатор',
  organizer: 'Организатор',
  jury: 'Член жюри',
  participant: 'Участник',
  observer: 'Наблюдатель',
}

export function canUserManageEvents(role: UserRole): boolean {
  return role === 'chief_organizer' || role === 'organizer'
}
