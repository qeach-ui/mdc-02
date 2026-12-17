// 01.04 форма входа в систему с обработкой ошибок сервера и списком тестовых аккаунтов

import { useState } from 'react'
import type { FormEvent } from 'react'
import './LoginForm.css'

type LoginFormProps = {
  onLogin: (email: string, password: string) => Promise<void>
}

export function LoginForm({ onLogin }: LoginFormProps) {
  const [email, setEmail] = useState('organizer@example.com')
  const [password, setPassword] = useState('password')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    try {
      await onLogin(email.trim(), password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось выполнить вход.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <h1 className="login-card__title">Платформа фестивалей и конкурсов</h1>
        <p className="login-card__subtitle">
          Войдите под своей учётной записью, чтобы продолжить работу.
        </p>

        <form className="login-form" onSubmit={handleSubmit}>
          <label className="login-form__field" htmlFor="login-email">
            <span>Электронная почта</span>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.currentTarget.value)}
              required
            />
          </label>

          <label className="login-form__field" htmlFor="login-password">
            <span>Пароль</span>
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.currentTarget.value)}
              required
            />
          </label>

          {error ? <div className="login-form__error">{error}</div> : null}

          <button
            type="submit"
            className="login-form__submit"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Вход...' : 'Войти'}
          </button>
        </form>

        <div className="login-accounts">
          <div className="login-accounts__title">Тестовые аккаунты (пароль: password):</div>
          <ul>
            <li>Организатор: <code>organizer@example.com</code></li>
            <li>Главный организатор: <code>chief@example.com</code></li>
            <li>Участник: <code>participant@example.com</code></li>
            <li>Член жюри: <code>jury@example.com</code></li>
            <li>Наблюдатель: <code>observer@example.com</code></li>
          </ul>
        </div>
      </div>
    </div>
  )
}
