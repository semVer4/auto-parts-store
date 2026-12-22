import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  ChartNoAxesCombined,
  Heart,
  LayoutGrid,
  Menu,
  Package,
  Search,
  ShoppingCart,
  X,
} from 'lucide-react'
import { useCart } from '../context/CartContext'
import { useFavorites } from '../context/Favorites'
import { products } from '../data/products'
import Brand from './Brand'

const categories = [...new Set(products.map((product) => product.category))]

export default function Header() {
  const { count } = useCart()
  const { ids } = useFavorites()
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const burger = useRef<HTMLButtonElement>(null)
  const onCatalog = pathname === '/catalog'
  const category = onCatalog ? new URLSearchParams(search).get('category') : null
  useEffect(() => setOpen(false), [pathname, search])
  useEffect(() => {
    if (!open) return
    const hide = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        burger.current?.focus()
      }
    }
    const outside = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest('.header')) setOpen(false)
    }
    document.addEventListener('keydown', hide)
    document.addEventListener('pointerdown', outside)
    return () => {
      document.removeEventListener('keydown', hide)
      document.removeEventListener('pointerdown', outside)
    }
  }, [open])

  return (
    <header
      className="header"
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('a')) setOpen(false)
      }}
    >
      <a
        className="skip"
        href="#main-content"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('main-content')?.focus()
        }}
      >
        Перейти к содержимому
      </a>
      <div className="container header-row">
        <Brand />
        <NavLink to="/catalog" className="btn btn--primary header-catalog">
          <LayoutGrid size={18} aria-hidden="true" /> Каталог
        </NavLink>
        {pathname !== '/' && !onCatalog && (
          <form
            className="header-search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault()
              const input = e.currentTarget.elements.namedItem('q') as HTMLInputElement
              navigate('/catalog?q=' + encodeURIComponent(input.value.trim()))
              input.value = ''
            }}
          >
            <input
              type="search"
              name="q"
              maxLength={200}
              aria-label="Поиск запчастей"
              placeholder="Поиск"
              required
            />
            <button type="submit" aria-label="Найти">
              <Search size={19} />
            </button>
          </form>
        )}
        <nav className="header-links" aria-label="Магазин">
          <NavLink to="/orders">
            <Package size={19} />
            Заказы
          </NavLink>
          <NavLink to="/analytics">
            <ChartNoAxesCombined size={20} />
            Аналитика
          </NavLink>
          <NavLink to="/contacts">Помощь</NavLink>
        </nav>
        <div className="header-actions">
          <NavLink to="/favorites" aria-label="Избранное" title="Избранное">
            <Heart size={23} />
            {ids.length > 0 && <b>{ids.length}</b>}
          </NavLink>
          <NavLink to="/cart" aria-label="Корзина" className="cart-button">
            <ShoppingCart size={21} />
            <span>Корзина</span>
            {count > 0 && <b>{count}</b>}
          </NavLink>
          <button
            type="button"
            className="burger"
            ref={burger}
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls="sections"
            aria-label={open ? 'Закрыть меню' : 'Открыть меню'}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      <nav
        id="sections"
        aria-label="Основное меню"
        className={`sections${onCatalog ? ' on-catalog' : ''}${open ? ' open' : ''}`}
      >
        <div className="container">
          <Link to="/catalog" aria-current={onCatalog && !category && !search ? 'page' : undefined}>
            Весь каталог
          </Link>
          {categories.map((name) => (
            <Link
              key={name}
              to={'/catalog?category=' + encodeURIComponent(name)}
              aria-current={category === name ? 'page' : undefined}
            >
              {name}
            </Link>
          ))}
          <NavLink className="mobile-nav" to="/orders">
            Заказы
          </NavLink>
          <NavLink className="mobile-nav" to="/analytics">
            Аналитика
          </NavLink>
          <NavLink className="mobile-nav" to="/contacts">
            Помощь
          </NavLink>
        </div>
      </nav>
    </header>
  )
}
