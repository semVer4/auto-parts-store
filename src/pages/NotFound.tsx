import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="container info-page">
      <div className="empty-panel">
        <h1>Страница не найдена</h1>
        <p>Возможно, ссылка устарела. Попробуйте найти деталь в каталоге.</p>
        <Link to="/catalog" className="btn btn--primary">
          Открыть каталог
        </Link>
      </div>
    </div>
  )
}
