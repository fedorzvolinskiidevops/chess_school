import { Link } from 'react-router-dom'

export function SiteNav() {
  return (
    <nav className="site-nav">
      <Link to="/">Главная</Link>
      <Link to="/admin">Админка</Link>
    </nav>
  )
}
