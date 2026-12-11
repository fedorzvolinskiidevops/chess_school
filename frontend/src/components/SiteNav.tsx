import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { clearSession, currentUser } from '../auth'
import type { AuthUser } from '../auth'

export function SiteNav() {
  const [user, setUser] = useState<AuthUser | null>(currentUser())
  const navigate = useNavigate()

  useEffect(() => {
    const id = window.setInterval(() => setUser(currentUser()), 1000)
    return () => window.clearInterval(id)
  }, [])

  return (
    <nav className="site-nav">
      <Link to="/">Главная</Link>
      <Link to="/tracks">Программа</Link>
      <Link to="/sets">Серии</Link>
      <Link to="/puzzles">Задачник</Link>
      <Link to="/support">Поддержать</Link>
      {user ? (
        <>
          <Link to="/profile">Кабинет</Link>
          {user.role === 'student' && <Link to="/booking">Запись</Link>}
          <button
            type="button"
            className="nav-link"
            onClick={() => {
              clearSession()
              setUser(null)
              navigate('/')
            }}
          >
            Выйти
          </button>
        </>
      ) : (
        <>
          <Link to="/booking">Запись на занятие</Link>
          <Link to="/login">Вход</Link>
          <Link to="/register">Регистрация</Link>
        </>
      )}
      <Link to="/admin">Админка</Link>
    </nav>
  )
}
