import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, Check, Info, MapPin, Package, ShoppingCart, Truck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { formatPrice } from '../data/products'
import {
  deliveryFees,
  statusLabels,
  type ApiError,
  type CreateOrderInput,
  type DeliveryMethod,
  type Order,
  type OrderResponse,
} from '../shared/orders'
import { ensureOrderSession } from '../order-session'

const deliveryOptions = {
  pickup: { label: 'Самовывоз', icon: MapPin },
  courier: { label: 'Курьер', icon: Truck },
  post: { label: 'Транспортная компания', icon: Package },
}

export default function Checkout() {
  const { lines, total, clear } = useCart()
  const [customer, setCustomer] = useState({ name: '', email: '', phone: '' })
  const [delivery, setDelivery] = useState<DeliveryMethod>('courier')
  const [address, setAddress] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [fields, setFields] = useState<Record<string, string>>({})
  const [order, setOrder] = useState<Order | null>(null)
  const request = useRef<{ fingerprint: string; requestId: string } | null>(null)
  const submitting = useRef(false)
  const active = useRef(true)
  const errorRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    active.current = true
    void ensureOrderSession().catch(() => undefined)
    return () => {
      active.current = false
    }
  }, [])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitting.current) return
    submitting.current = true
    setPending(true)
    setError('')
    setFields({})
    const payload = {
      customer: {
        name: customer.name.trim(),
        email: customer.email.trim(),
        phone: customer.phone.trim(),
      },
      delivery,
      address: delivery === 'pickup' ? '' : address.trim(),
      items: lines.map(({ product, qty }) => ({ productId: product.id, quantity: qty })),
    }
    const fingerprint = JSON.stringify(payload)
    if (request.current?.fingerprint !== fingerprint)
      request.current = { fingerprint, requestId: crypto.randomUUID() }
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 20000)
    try {
      await ensureOrderSession()
      const response = await fetch('/api/orders', {
        method: 'POST',
        credentials: 'same-origin',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          requestId: request.current.requestId,
        } satisfies CreateOrderInput),
      })
      const body = (await response.json()) as OrderResponse & ApiError
      if (!response.ok) {
        setFields(body.fields ?? {})
        throw new Error(body.error || 'Сервер не смог сохранить заказ. Попробуйте ещё раз.')
      }
      if (!body.order?.id)
        throw new Error(
          'Сервер вернул неожиданный ответ. Повторите отправку или проверьте раздел «Заказы».',
        )
      // The server may finish after navigation. Do not clear a newer cart
      // from an unmounted checkout; the saved order remains in «Заказы».
      if (!active.current) return
      setOrder(body.order)
      clear()
      window.scrollTo(0, 0)
    } catch (failure) {
      if (!active.current) return
      setError(
        failure instanceof Error && failure.name !== 'AbortError' && failure.name !== 'TypeError'
          ? failure.message
          : 'Не удалось получить подтверждение от сервера. Корзина сохранена. Проверьте соединение и повторите отправку: неизменённый заказ не будет создан дважды.',
      )
      window.setTimeout(() => errorRef.current?.focus(), 0)
    } finally {
      window.clearTimeout(timeout)
      submitting.current = false
      if (active.current) setPending(false)
    }
  }

  const fillExample = () => {
    setCustomer({
      name: 'Покупатель Пример',
      phone: '+7 999 000-00-00',
      email: 'buyer@example.com',
    })
    setAddress('Город, Примерная улица, дом 1')
    setFields({})
    setError('')
  }
  const fieldError = (key: string) => fields[key] || fields[`customer.${key}`]

  if (order)
    return (
      <div className="container workflow-page receipt-page">
        <div className="receipt" role="status" data-testid="order-receipt">
          <div className="flow-receipt-heading">
            <Check className="receipt__check" aria-hidden="true" />
            <h1>Заказ оформлен</h1>
            <p>Состав и историю статусов можно посмотреть в заказах.</p>
          </div>
          <dl className="receipt__details">
            <div>
              <dt>Номер заказа</dt>
              <dd data-testid="order-id">{order.id}</dd>
            </div>
            <div>
              <dt>Способ доставки</dt>
              <dd>{deliveryOptions[order.delivery].label}</dd>
            </div>
            <div>
              <dt>Сумма с доставкой</dt>
              <dd>{formatPrice(order.total)}</dd>
            </div>
            <div>
              <dt>Статус</dt>
              <dd>
                <span className={`status-badge status-badge--${order.status}`}>
                  {statusLabels[order.status]}
                </span>
              </dd>
            </div>
          </dl>
          <footer className="workflow-actions">
            <Link className="btn btn--primary" to="/orders">
              Посмотреть заказ
            </Link>
            <Link className="btn btn--outline" to="/catalog">
              Вернуться в каталог
            </Link>
          </footer>
        </div>
      </div>
    )

  if (!lines.length)
    return (
      <div className="container workflow-page checkout-page">
        <header className="flow-pagehead">
          <h1>Оформление заказа</h1>
        </header>
        <section className="flow-empty" aria-labelledby="checkout-empty-title">
          <ShoppingCart aria-hidden="true" />
          <h2 id="checkout-empty-title">Сначала добавим запчасти</h2>
          <p>Выберите товары в каталоге и добавьте их в корзину.</p>
          <Link className="btn btn--primary" to="/catalog">
            Перейти в каталог
          </Link>
        </section>
      </div>
    )

  return (
    <div className="container workflow-page checkout-page">
      <nav className="breadcrumbs" aria-label="Хлебные крошки">
        <ul className="breadcrumbs__list">
          <li>
            <Link to="/">Главная</Link>
          </li>
          <li>
            <Link to="/cart">Корзина</Link>
          </li>
          <li>
            <span aria-current="page">Оформление</span>
          </li>
        </ul>
      </nav>
      <header className="flow-pagehead">
        <h1>Оформление заказа</h1>
        <Link className="workflow-text-link" to="/cart" aria-label="← Изменить корзину">
          <ArrowLeft size={17} aria-hidden="true" />
          Изменить корзину
        </Link>
      </header>
      <div className="flow-demo-note">
        <Info size={20} aria-hidden="true" />
        <p>
          <strong>Оплата и доставка через сайт не выполняются.</strong> Используйте вымышленные
          контакты.
        </p>
        <button className="btn btn--outline" type="button" disabled={pending} onClick={fillExample}>
          Заполнить пример
        </button>
      </div>
      <form className="flow-cart-layout checkout-form" onSubmit={handleSubmit} aria-busy={pending}>
        {error && (
          <div
            className="workflow-error flow-error-summary"
            role="alert"
            tabIndex={-1}
            ref={errorRef}
          >
            <h2>Не удалось сохранить заказ</h2>
            <p>{error}</p>
            {['name', 'phone', 'email', 'address'].some((key) => fieldError(key)) && (
              <ul>
                {['name', 'phone', 'email', 'address']
                  .filter((key) => fieldError(key))
                  .map((key) => (
                    <li key={key}>
                      <button
                        className="workflow-text-link"
                        type="button"
                        onClick={() => document.getElementById(key)?.focus()}
                      >
                        {fieldError(key)}
                      </button>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        )}
        <div className="flow-checkout-fields">
          <fieldset className="checkout-block" disabled={pending} aria-labelledby="contacts-title">
            <h2 id="contacts-title">Контактные данные</h2>
            <div className="form-grid">
              <div className="field">
                <label className="field__label" htmlFor="name">
                  Имя <span>*</span>
                </label>
                <input
                  className="field__input"
                  id="name"
                  name="name"
                  autoComplete="off"
                  required
                  minLength={2}
                  maxLength={80}
                  value={customer.name}
                  onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
                  aria-invalid={!!fieldError('name')}
                  aria-describedby={fieldError('name') ? 'name-error' : undefined}
                />
                {fieldError('name') && (
                  <span className="field-error" id="name-error">
                    {fieldError('name')}
                  </span>
                )}
              </div>
              <div className="field">
                <label className="field__label" htmlFor="phone">
                  Телефон <span>*</span>
                </label>
                <input
                  className="field__input"
                  id="phone"
                  name="phone"
                  type="tel"
                  autoComplete="off"
                  required
                  minLength={7}
                  maxLength={30}
                  value={customer.phone}
                  onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
                  aria-invalid={!!fieldError('phone')}
                  aria-describedby={fieldError('phone') ? 'phone-error' : undefined}
                />
                {fieldError('phone') && (
                  <span className="field-error" id="phone-error">
                    {fieldError('phone')}
                  </span>
                )}
              </div>
              <div className="field field--full">
                <label className="field__label" htmlFor="email">
                  E-mail <span>*</span>
                </label>
                <input
                  className="field__input"
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="off"
                  required
                  maxLength={254}
                  value={customer.email}
                  onChange={(e) => setCustomer({ ...customer, email: e.target.value })}
                  aria-invalid={!!fieldError('email')}
                  aria-describedby={fieldError('email') ? 'email-error' : undefined}
                />
                {fieldError('email') && (
                  <span className="field-error" id="email-error">
                    {fieldError('email')}
                  </span>
                )}
              </div>
            </div>
          </fieldset>
          <fieldset className="checkout-block" disabled={pending} aria-labelledby="delivery-title">
            <h2 id="delivery-title">Способ доставки</h2>
            <div className="delivery-options">
              {(Object.keys(deliveryFees) as DeliveryMethod[]).map((method) => {
                const { icon: Icon, label } = deliveryOptions[method]
                return (
                  <label
                    className={`radio-card${delivery === method ? ' radio-card--selected' : ''}`}
                    key={method}
                  >
                    <Icon size={22} aria-hidden="true" />
                    <input
                      type="radio"
                      name="delivery"
                      value={method}
                      checked={delivery === method}
                      onChange={() => setDelivery(method)}
                    />
                    <span>{label}</span>
                    <strong>
                      {deliveryFees[method] ? formatPrice(deliveryFees[method]) : 'Бесплатно'}
                    </strong>
                  </label>
                )
              })}
            </div>
            {delivery !== 'pickup' && (
              <div className="field">
                <label className="field__label" htmlFor="address">
                  Адрес доставки <span>*</span>
                </label>
                <input
                  className="field__input"
                  id="address"
                  name="address"
                  required
                  minLength={5}
                  maxLength={300}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Город, улица, дом"
                  aria-invalid={!!fields.address}
                  aria-describedby={fields.address ? 'address-error' : undefined}
                />
                {fields.address && (
                  <span className="field-error" id="address-error">
                    {fields.address}
                  </span>
                )}
              </div>
            )}
          </fieldset>
        </div>
        <aside className="flow-summary">
          <h2>Ваш заказ</h2>
          {lines.map(({ product, qty }) => (
            <div className="flow-summary__row flow-summary__item" key={product.id}>
              <img src={product.image} width={48} height={48} alt="" />
              <span>
                {product.title}
                <small className="workflow-line-quantity">
                  {qty} шт. × {formatPrice(product.price)}
                </small>
              </span>
              <strong>{formatPrice(product.price * qty)}</strong>
            </div>
          ))}
          <div className="flow-summary__row">
            <span>Товары</span>
            <span>{formatPrice(total)}</span>
          </div>
          <div className="flow-summary__row">
            <span>Доставка</span>
            <span data-testid="shipping-price">
              {deliveryFees[delivery] ? formatPrice(deliveryFees[delivery]) : 'Бесплатно'}
            </span>
          </div>
          <div className="flow-summary__row flow-summary__total" aria-live="polite">
            <span>Итого</span>
            <span data-testid="checkout-total">{formatPrice(total + deliveryFees[delivery])}</span>
          </div>
          <button className="btn btn--primary" type="submit" disabled={pending}>
            {pending ? 'Сохраняем заказ…' : error ? 'Повторить отправку' : 'Оформить заказ'}
          </button>
          {pending && (
            <p className="workflow-caption" role="status">
              Ждём ответ сервера…
            </p>
          )}
        </aside>
      </form>
    </div>
  )
}
