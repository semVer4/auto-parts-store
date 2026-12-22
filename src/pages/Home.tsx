import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Search } from 'lucide-react'
import { getProduct } from '../data/products'
import ProductCard from '../components/ProductCard'
import CategoryIcon from '../components/CategoryIcon'

const examples = ['Замена масла до 4 000 ₽', 'Передние колодки', 'W 712/75']
const toSearch = (q: string) => '/catalog?q=' + encodeURIComponent(q)
const departments = [6, 5, 8, 4, 3].map((id) => getProduct(id)!.category)
const selection = [1, 2, 3, 7].map((id) => getProduct(id)!)

export default function Home() {
  const navigate = useNavigate()
  return (
    <div className="container home">
      <section className="hero">
        <img
          className="hero-car"
          src="/img/blue-coupe.webp"
          alt=""
          width="2172"
          height="724"
          loading="eager"
        />
        <div className="hero-content">
          <h1>
            Запчасти для
            <br />
            вашего авто
          </h1>
          <p>Введите артикул или опишите задачу</p>
          <form
            role="search"
            className="hero-search"
            onSubmit={(event) => {
              event.preventDefault()
              const q = String(new FormData(event.currentTarget).get('q') || '').trim()
              navigate(q ? toSearch(q) : '/catalog')
            }}
          >
            <Search size={22} aria-hidden="true" />
            <input
              name="q"
              type="search"
              aria-label="Поиск детали по названию или артикулу"
              maxLength={200}
              placeholder="Например, замена масла"
            />
            <button className="btn btn--primary" aria-label="Найти деталь">
              <span>Найти</span>
              <ArrowRight size={20} />
            </button>
          </form>
          <div className="suggestions">
            {examples.map((q) => (
              <Link key={q} to={toSearch(q)}>
                {q}
              </Link>
            ))}
          </div>
        </div>
      </section>
      <nav className="departments" aria-label="Категории деталей">
        {departments.map((name, i) => (
          <Link key={name} to={'/catalog?category=' + encodeURIComponent(name)}>
            <CategoryIcon index={i} />
            <span>{name}</span>
          </Link>
        ))}
      </nav>
      <section>
        <div className="section-head">
          <h2>Для обслуживания</h2>
          <Link to="/catalog">
            Весь каталог <ArrowRight size={18} />
          </Link>
        </div>
        <ul className="products">
          {selection.map((product) => (
            <li key={product.id}>
              <ProductCard product={product} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
