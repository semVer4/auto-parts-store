import { Link } from 'react-router-dom'
import Brand from './Brand'

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <Brand />
        <nav aria-label="Разделы сайта">
          <Link to="/catalog">Каталог</Link>
          <Link to="/orders">Заказы</Link>
          <Link to="/analytics">Аналитика</Link>
          <Link to="/contacts">Помощь</Link>
          <Link to="/project">О сайте</Link>
        </nav>
      </div>
    </footer>
  )
}
