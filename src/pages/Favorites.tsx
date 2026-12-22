import { Link } from 'react-router-dom'
import { Heart } from 'lucide-react'
import { useFavorites } from '../context/Favorites'
import { products } from '../data/products'
import ProductCard from '../components/ProductCard'

export default function Favorites() {
  const { ids } = useFavorites()
  return (
    <div className="container saved">
      <h1>Избранное</h1>
      {ids.length ? (
        <ul className="products">
          {products
            .filter((p) => ids.includes(p.id))
            .map((p) => (
              <li key={p.id}>
                <ProductCard product={p} />
              </li>
            ))}
        </ul>
      ) : (
        <div className="empty-panel">
          <Heart size={36} aria-hidden="true" />
          <h2>Пока здесь пусто</h2>
          <p>Нажмите на сердце у товара, чтобы сохранить его в этом браузере.</p>
          <Link to="/catalog" className="btn btn--primary">
            Выбрать детали
          </Link>
        </div>
      )}
    </div>
  )
}
