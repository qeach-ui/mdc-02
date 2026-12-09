import { useState } from 'react'

type Place = {
  id: number
  name: string
}

const availablePlaces: Place[] = [
  { id: 1, name: 'Главная сцена' },
  { id: 2, name: 'Лекторий' },
  { id: 3, name: 'Мастерская' },
  { id: 4, name: 'Детская площадка' },
]

export function SavedPlaces() {
  const [savedPlaces, setSavedPlaces] = useState<Place[]>([])

  function handleAddPlace(place: Place) {
    setSavedPlaces(current => {
      if (current.some(item => item.id === place.id)) {
        return current
      }
      return [...current, place]
    })
  }

  function handleRemovePlace(placeId: number) {
    setSavedPlaces(current =>
      current.filter(place => place.id !== placeId)
    )
  }

  return (
    <div>
      <p>Добавить площадку:</p>
      <div>
        {availablePlaces.map(place => (
          <button
            key={place.id}
            type="button"
            onClick={() => handleAddPlace(place)}
          >
            {place.name}
          </button>
        ))}
      </div>

      {savedPlaces.length === 0 ? (
        <p>Сохранённых площадок пока нет</p>
      ) : (
        <ul>
          {savedPlaces.map(place => (
            <li key={place.id}>
              {place.name}{' '}
              <button
                type="button"
                onClick={() => handleRemovePlace(place.id)}
              >
                Удалить
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}