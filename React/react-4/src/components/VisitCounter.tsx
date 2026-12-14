import { useState } from 'react'

export function VisitCounter() {
  const [visits, setVisits] = useState(0)

  function handleIncrement() {
    setVisits(current => current + 1)
  }

  function handleDecrement() {
    setVisits(current => (current > 0 ? current - 1 : 0))
  }

  function handleReset() {
    setVisits(0)
  }

  return (
    <div>
      <p>Посещений: {visits}</p>
      <button type="button" onClick={handleIncrement}>
        Увеличить
      </button>
      <button type="button" onClick={handleDecrement}>
        Уменьшить
      </button>
      <button type="button" onClick={handleReset}>
        Сбросить
      </button>
    </div>
  )
}