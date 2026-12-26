// 01.05 типы данных для номинаций и ограниченного набора полей формы заявки

export type FormFieldType =
  | 'short_text'
  | 'long_text'
  | 'number'
  | 'date'
  | 'select'
  | 'file'
  | 'consent'

export const FIELD_TYPE_LABELS: Record<FormFieldType, string> = {
  short_text: 'Короткий текст',
  long_text: 'Длинный текст',
  number: 'Число',
  date: 'Дата',
  select: 'Выбор варианта',
  file: 'Файл',
  consent: 'Согласие',
}

export type FormFieldItem = {
  id: string
  nominationId: string
  label: string
  type: FormFieldType
  isRequired: boolean
  options: string[]
  sortOrder: number
}

export type Nomination = {
  id: string
  eventId: string
  category: string
  title: string
  description: string
  requirements: string
  formFields: FormFieldItem[]
}
