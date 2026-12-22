import { useState } from 'react'
import { ArrowLeft, ArrowRight, Minus, Plus, ShoppingCart, Trash2, Undo2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useCart, type CartLine } from '../context/CartContext'
import { formatPrice } from '../data/products'
import { deliveryFees } from '../shared/orders'

export default function Cart() {
  const { lines, count, total, add, setQty, remove } = useCart()
  const [removed, setRemoved] = useState<CartLine | null>(null)
  const savings = lines.reduce(
    (sum, { product, qty }) => sum + ((product.oldPrice ?? product.price) - product.price) * qty,
    0,
  )

  return (
    <div className="container workflow-page cart-page">
      <nav className="breadcrumbs" aria-label="Хлебные крошки">
        <ul className="breadcrumbs__list">
          <li>
            <Link to="/">Главная</Link>
          </li>
          <li>
            <span aria-current="page">Корзина</span>
          </li>
        </ul>
      </nav>
      <header className="flow-pagehead">
        <h1>Корзина</h1>
        {lines.length > 0 && (
          <Link className="workflow-text-link" to="/catalog">
            <ArrowLeft size={17} aria-hidden="true" /> Продолжить выбор
          </Link>
        )}
      </header>
      {removed && (
        <div className="flow-notice" role="status">
          <span>Убрали из корзины «{removed.product.title}»</span>
          <button
            className="workflow-text-link"
            type="button"
            onClick={() => {
              add(removed.product, removed.qty)
              setRemoved(null)
            }}
          >
            <Undo2 size={16} aria-hidden="true" /> Вернуть
          </button>
        </div>
      )}
      {lines.length === 0 ? (
        <section className="flow-empty" aria-labelledby="empty-cart-title">
          <ShoppingCart aria-hidden="true" />
          <h2 id="empty-cart-title">Корзина пуста</h2>
          <p>Добавьте товары из каталога, чтобы оформить заказ.</p>
          <Link className="btn btn--primary" to="/catalog">
            Перейти в каталог <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </section>
      ) : (
        <div className="flow-cart-layout">
          <section className="flow-cart-items" aria-label="Товары в корзине">
            {lines.map(({ product, qty }) => (
              <article className="cart-item" key={product.id}>
                <Link className="cart-item__img" to={`/product/${product.id}`} tabIndex={-1}>
                  <img src={product.image} alt={product.title} width={120} height={120} />
                </Link>
                <div className="cart-item__details">
                  <p>
                    {product.brand} · {product.article}
                  </p>
                  <h2>
                    <Link to={`/product/${product.id}`}>{product.title}</Link>
                  </h2>
                  <button
                    className="cart-item__remove"
                    type="button"
                    onClick={() => {
                      setRemoved({ product, qty })
                      remove(product.id)
                    }}
                  >
                    <Trash2 size={15} aria-hidden="true" /> Удалить
                  </button>
                </div>
                <div className="cart-item__controls">
                  <div className="cart-qty" role="group" aria-label={product.title}>
                    <button
                      type="button"
                      aria-label="Уменьшить количество"
                      disabled={qty <= 1}
                      onClick={() => setQty(product.id, qty - 1)}
                    >
                      <Minus size={17} aria-hidden="true" />
                    </button>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={20}
                      value={qty}
                      aria-label="Количество"
                      onFocus={(event) => event.target.select()}
                      onChange={(event) => setQty(product.id, Number(event.target.value))}
                    />
                    <button
                      type="button"
                      aria-label="Увеличить количество"
                      disabled={qty >= 20}
                      onClick={() => setQty(product.id, qty + 1)}
                    >
                      <Plus size={17} aria-hidden="true" />
                    </button>
                  </div>
                  <small>{formatPrice(product.price)} / шт.</small>
                </div>
                <div className="cart-item__amount">
                  <strong>{formatPrice(product.price * qty)}</strong>
                  {product.oldPrice && <s>{formatPrice(product.oldPrice * qty)}</s>}
                </div>
              </article>
            ))}
          </section>
          <aside className="flow-summary">
            <h2>Ваш заказ</h2>
            <div className="flow-summary__row">
              <span>Товары, {count} шт.</span>
              <span>{formatPrice(total + savings)}</span>
            </div>
            {savings > 0 && (
              <div className="flow-summary__row flow-savings">
                <span>Скидка</span>
                <span>−{formatPrice(savings)}</span>
              </div>
            )}
            <div className="flow-summary__row">
              <span>Доставка</span>
              <span>
                от {formatPrice(deliveryFees.pickup)} до {formatPrice(deliveryFees.post)}
              </span>
            </div>
            <div className="flow-summary__row flow-summary__total" aria-live="polite">
              <span>Итого</span>
              <span>{formatPrice(total)}</span>
            </div>
            <p className="workflow-caption">Доставку посчитаем при оформлении.</p>
            <Link className="btn btn--primary" to="/checkout">
              Оформить заказ <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </aside>
        </div>
      )}
    </div>
  )
}
