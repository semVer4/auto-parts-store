import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import ProductCard from '../components/ProductCard'
import { findParts } from '../shared/parts-assistant'
import { useCart } from '../context/CartContext'
import { SearchX, Layers2, ChevronDown } from 'lucide-react'
import { products } from '../data/products'

const ALL_BRANDS = [...new Set(products.map((product) => product.brand))]

type SortKey = 'popular' | 'price-asc' | 'price-desc'

export default function Catalog() {
  const [params, setParams] = useSearchParams()
  const category = params.get('category') ?? ''
  const query = (params.get('q') ?? '').trim()
  const match = useMemo(() => (query ? findParts(query, products) : undefined), [query])
  const { add, lines } = useCart()
  const navigate = useNavigate()
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [brands, setBrands] = useState<string[]>([])
  const [priceFrom, setPriceFrom] = useState('')
  const [priceTo, setPriceTo] = useState('')
  const [onlyInStock, setOnlyInStock] = useState(false)
  const [sort, setSort] = useState<SortKey>('popular')
  const toggleBrand = (brand: string) =>
    setBrands((previous) =>
      previous.includes(brand) ? previous.filter((item) => item !== brand) : [...previous, brand],
    )
  const hasFilters = !!(brands.length || priceFrom || priceTo || onlyInStock)
  const resetFilters = () => {
    setBrands([])
    setPriceFrom('')
    setPriceTo('')
    setOnlyInStock(false)
  }
  const clearAll = () => {
    resetFilters()
    setParams({})
  }

  const result = useMemo(() => {
    let list = (match?.products ?? products).slice()
    if (category) list = list.filter((product) => product.category === category)
    if (brands.length) list = list.filter((product) => brands.includes(product.brand))
    if (priceFrom) list = list.filter((product) => product.price >= Number(priceFrom))
    if (priceTo) list = list.filter((product) => product.price <= Number(priceTo))
    if (onlyInStock) list = list.filter((product) => product.inStock)
    if (sort === 'price-asc') list.sort((a, b) => a.price - b.price)
    if (sort === 'price-desc') list.sort((a, b) => b.price - a.price)
    return list
  }, [category, match, brands, priceFrom, priceTo, onlyInStock, sort])

  const search = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const next = new URLSearchParams(params)
    const value = String(new FormData(event.currentTarget).get('catalog-query') ?? '').trim()
    if (value) next.set('q', value)
    else next.delete('q')
    setParams(next)
  }
  const wholeBundle = match?.bundle && match.products.length === result.length
  const canAdd =
    wholeBundle &&
    result.every(
      (product) =>
        product.inStock && !lines.some((line) => line.product.id === product.id && line.qty >= 20),
    )
  const title = category || (query ? 'Результаты поиска' : 'Каталог запчастей')
  return (
    <div className="container atelier-catalog">
      <nav className="breadcrumbs" aria-label="Хлебные крошки">
        <ul className="breadcrumbs__list">
          <li>
            <Link to="/">Главная</Link>
          </li>
          <li>
            {category || query ? (
              <Link to="/catalog">Каталог</Link>
            ) : (
              <span aria-current="page">Каталог</span>
            )}
          </li>
          {category && (
            <li>
              <span aria-current="page">{category}</span>
            </li>
          )}
          {query && !category && (
            <li>
              <span aria-current="page">Поиск</span>
            </li>
          )}
        </ul>
      </nav>
      <h1 className="page-head__title">{title}</h1>
      <button
        className="filters-toggle btn btn--outline"
        aria-expanded={filtersOpen}
        aria-controls="filters"
        onClick={() => setFiltersOpen(!filtersOpen)}
      >
        Фильтры{hasFilters && ' применены'}
        <ChevronDown size={18} />
      </button>
      <div className="catalog">
        <aside
          id="filters"
          className={filtersOpen ? 'catalog-sidebar expanded' : 'catalog-sidebar'}
          aria-label="Фильтры товаров"
        >
          <form className="filters" onSubmit={(event) => event.preventDefault()}>
            <div className="catalog-filter-heading">
              <h2>Фильтры</h2>
              <button type="button" onClick={resetFilters} disabled={!hasFilters}>
                Сбросить
              </button>
            </div>
            <fieldset className="filters__group">
              <legend className="filters__legend">Производитель</legend>
              {ALL_BRANDS.map((brand) => (
                <label className="filters__option" key={brand}>
                  <input
                    type="checkbox"
                    checked={brands.includes(brand)}
                    onChange={() => toggleBrand(brand)}
                  />
                  <span>{brand}</span>
                  <small>{products.filter((product) => product.brand === brand).length}</small>
                </label>
              ))}
            </fieldset>
            <fieldset className="filters__group">
              <legend className="filters__legend">Цена, ₽</legend>
              <div className="filters__price">
                <label htmlFor="price-from">
                  <span>От</span>
                  <input
                    id="price-from"
                    type="number"
                    placeholder="0"
                    min={0}
                    value={priceFrom}
                    aria-label="Цена от"
                    onChange={(event) => setPriceFrom(event.target.value)}
                  />
                </label>
                <span className="catalog-price-dash" aria-hidden="true">
                  —
                </span>
                <label htmlFor="price-to">
                  <span>До</span>
                  <input
                    id="price-to"
                    type="number"
                    placeholder="Любая"
                    min={0}
                    value={priceTo}
                    aria-label="Цена до"
                    onChange={(event) => setPriceTo(event.target.value)}
                  />
                </label>
              </div>
              {priceFrom && priceTo && Number(priceFrom) > Number(priceTo) && (
                <p className="catalog-price-warning" role="status">
                  Нижняя граница больше верхней. Измените диапазон цены.
                </p>
              )}
            </fieldset>
            <fieldset className="filters__group">
              <legend className="filters__legend">Наличие</legend>
              <label className="filters__option">
                <input
                  type="checkbox"
                  checked={onlyInStock}
                  onChange={(event) => setOnlyInStock(event.target.checked)}
                />
                <span>Только в наличии</span>
              </label>
            </fieldset>
          </form>
          <div className="catalog-sidebar-note">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M12 3 3 7v5c0 5 9 9 9 9s9-4 9-9V7l-9-4Z" />
              <path d="m8 12 3 3 5-6" />
            </svg>
            <p>Сверьте артикул и совместимость детали с вашим автомобилем.</p>
          </div>
        </aside>
        <section className="catalog-results" aria-label="Список товаров">
          <form
            className="catalog-search"
            role="search"
            onSubmit={search}
            key={`${query}-${category}`}
          >
            <label className="visually-hidden" htmlFor="catalog-query">
              Поиск в каталоге
            </label>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="m16 16 4 4" />
            </svg>
            <input
              type="search"
              id="catalog-query"
              name="catalog-query"
              defaultValue={params.get('q') ?? ''}
              maxLength={200}
              placeholder="Задача, бренд или артикул"
            />
            <button type="submit">
              Искать <span aria-hidden="true">→</span>
            </button>
          </form>
          {match && result.length > 0 && (
            <div className="match" role="status">
              <Layers2 size={21} aria-hidden="true" />
              <div>
                <strong>
                  {wholeBundle
                    ? 'Комплект для обслуживания'
                    : match.mode === 'exact'
                      ? 'Совпадение в каталоге'
                      : 'Подбор по запросу'}
                </strong>
                <p>
                  {match.bundle && !wholeBundle
                    ? 'Часть комплекта скрыта фильтрами.'
                    : match.message}
                </p>
                {wholeBundle && <p>Перед покупкой сверьте совместимость с вашим авто.</p>}
              </div>
              {canAdd && (
                <button
                  className="btn btn--primary"
                  onClick={() => {
                    result.forEach((product) => add(product))
                    navigate('/cart')
                  }}
                >
                  Добавить комплект
                </button>
              )}
            </div>
          )}
          <div className="toolbar">
            <p className="page-head__count" role="status">
              Товаров: {result.length}
            </p>
            <div className="toolbar__sort">
              <label htmlFor="sort">Сортировка:</label>
              <select
                className="toolbar__select"
                id="sort"
                value={sort}
                onChange={(event) => setSort(event.target.value as SortKey)}
              >
                <option value="popular">Порядок каталога</option>
                <option value="price-asc">Сначала дешёвые</option>
                <option value="price-desc">Сначала дорогие</option>
              </select>
            </div>
          </div>
          {(hasFilters || query) && (
            <div className="catalog-active-filters" aria-label="Применённые фильтры">
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    const next = new URLSearchParams(params)
                    next.delete('q')
                    setParams(next)
                  }}
                >
                  Поиск: {params.get('q')} <span aria-hidden="true">×</span>
                  <span className="visually-hidden">Убрать поиск</span>
                </button>
              )}
              {brands.map((brand) => (
                <button
                  type="button"
                  key={brand}
                  onClick={() => toggleBrand(brand)}
                  aria-label={`Убрать производителя ${brand}`}
                >
                  {brand}
                  <span aria-hidden="true">×</span>
                </button>
              ))}
              {(priceFrom || priceTo) && (
                <button
                  type="button"
                  onClick={() => {
                    setPriceFrom('')
                    setPriceTo('')
                  }}
                >
                  Цена: {priceFrom || '0'} — {priceTo || 'любая'} ₽{' '}
                  <span aria-hidden="true">×</span>
                  <span className="visually-hidden">Убрать диапазон цены</span>
                </button>
              )}
              {onlyInStock && (
                <button type="button" onClick={() => setOnlyInStock(false)}>
                  В наличии <span aria-hidden="true">×</span>
                  <span className="visually-hidden">Убрать фильтр наличия</span>
                </button>
              )}
            </div>
          )}
          {!result.length ? (
            <div className="catalog-empty">
              <SearchX size={32} />
              <h2 className="empty__title">Ничего не найдено</h2>
              <p>
                {match?.mode === 'empty'
                  ? match.message
                  : 'Попробуйте другой запрос или измените фильтры.'}
              </p>
              <button className="btn btn--primary" type="button" onClick={clearAll}>
                Сбросить поиск и фильтры
              </button>
            </div>
          ) : (
            <ul className="products">
              {result.map((product) => (
                <li className="product" key={product.id}>
                  <ProductCard product={product} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
