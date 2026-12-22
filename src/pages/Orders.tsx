import { useCallback, useEffect, useState } from 'react'
import { BarChart3, PackageSearch, RefreshCw, Search } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { formatPrice, getProduct } from '../data/products'
import {
  orderStatuses,
  statusLabels,
  type ApiError,
  type Order,
  type OrderResponse,
  type OrdersResponse,
  type OrderStatus,
} from '../shared/orders'
import { ensureOrderSession } from '../order-session'

const transitions: Record<OrderStatus, OrderStatus[]> = {
  new: ['confirmed', 'cancelled'],
  confirmed: ['shipped', 'cancelled'],
  shipped: [],
  cancelled: [],
}
const actionLabels: Partial<Record<OrderStatus, string>> = {
  confirmed: 'Подтвердить',
  shipped: 'Отметить отправленным',
  cancelled: 'Отменить',
}
const deliveryLabels = { pickup: 'Самовывоз', courier: 'Курьер', post: 'Транспортная компания' }
const dateLabel = (date: string) =>
  new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(date),
  )

export default function Orders() {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [params, setParams] = useSearchParams()
  const filter = orderStatuses.find((status) => status === params.get('status')) ?? 'all'
  const period = [7, 14, 30].find((days) => days === Number(params.get('days')))
  const [search, setSearch] = useState('')
  const [updating, setUpdating] = useState<string | null>(null)

  const setFilter = (status: OrderStatus | 'all') => {
    setNotice('')
    const next = new URLSearchParams(params)
    if (status === 'all') next.delete('status')
    else next.set('status', status)
    setParams(next, { replace: true })
  }

  const load = useCallback(async () => {
    setLoading(true)
    setNotice('')
    setError('')
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 20000)
    try {
      await ensureOrderSession()
      const response = await fetch('/api/orders', {
        credentials: 'same-origin',
        cache: 'no-store',
        signal: controller.signal,
      })
      const body = (await response.json()) as OrdersResponse & ApiError
      if (!response.ok || !Array.isArray(body.orders))
        throw new Error(body.error || 'Не удалось загрузить заказы.')
      setOrders(body.orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
      return true
    } catch (failure) {
      setError(
        failure instanceof Error && failure.name !== 'TypeError' && failure.name !== 'AbortError'
          ? failure.message
          : 'Сервер недоступен. Проверьте соединение и повторите загрузку.',
      )
      return false
    } finally {
      window.clearTimeout(timeout)
      setLoading(false)
    }
  }, [])
  useEffect(() => {
    void load()
  }, [load])

  const update = async (order: Order, status: OrderStatus) => {
    if (updating) return
    setUpdating(order.id)
    setError('')
    setNotice('')
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 20000)
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(order.id)}`, {
        method: 'PATCH',
        credentials: 'same-origin',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, version: order.version }),
      })
      const body = (await response.json()) as OrderResponse & ApiError
      if (response.status === 409) {
        if (await load()) {
          setNotice(
            'Заказ уже изменён в другой вкладке. Список обновлён — проверьте актуальный статус.',
          )
        }
        return
      }
      if (!response.ok || !body.order?.id)
        throw new Error(body.error || 'Изменение статуса не сохранено.')
      setOrders((previous) => previous.map((item) => (item.id === order.id ? body.order : item)))
      setNotice(
        `Заказ от ${dateLabel(order.createdAt)} ${statusLabels[body.order.status].toLowerCase()}.`,
      )
    } catch (failure) {
      setError(
        failure instanceof Error && failure.name !== 'TypeError' && failure.name !== 'AbortError'
          ? failure.message
          : 'Не получено подтверждение изменения. Обновите список, чтобы проверить статус на сервере.',
      )
    } finally {
      window.clearTimeout(timeout)
      setUpdating(null)
    }
  }
  const query = search.trim().toLowerCase()
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() + 1 - (period ?? 1))
  const inPeriod = period
    ? orders.filter((order) => Date.parse(order.createdAt) >= start.getTime())
    : orders
  const matches = query
    ? inPeriod.filter(
        (order) =>
          order.id.toLowerCase().includes(query) ||
          order.items.some((line) => line.title.toLowerCase().includes(query)),
      )
    : inPeriod
  const visible = filter === 'all' ? matches : matches.filter((order) => order.status === filter)

  return (
    <div className="container workflow-page orders-page">
      <nav className="breadcrumbs" aria-label="Хлебные крошки">
        <ul className="breadcrumbs__list">
          <li>
            <Link to="/">Главная</Link>
          </li>
          <li>
            <span aria-current="page">Заказы</span>
          </li>
        </ul>
      </nav>
      <header className="flow-pagehead">
        <h1>Заказы</h1>
        <div className="workflow-actions">
          <button
            className="btn btn--outline"
            type="button"
            onClick={() => void load()}
            disabled={loading || !!updating}
          >
            <RefreshCw className={loading ? 'flow-refresh' : ''} size={17} aria-hidden="true" />
            {loading ? 'Обновляем…' : 'Обновить список'}
          </button>
          <Link className="btn btn--primary" to="/analytics">
            <BarChart3 size={18} aria-hidden="true" />
            Аналитика заказов
          </Link>
        </div>
      </header>
      {period && (
        <p className="workflow-caption">
          За последние {period} дней ·{' '}
          <button
            type="button"
            className="workflow-text-link"
            onClick={() => setParams(filter === 'all' ? {} : { status: filter }, { replace: true })}
          >
            Снять ограничение по дате
          </button>
        </p>
      )}
      <div className="order-toolbar">
        <div className="status-filters" role="group" aria-label="Фильтр по статусу">
          {(['all', ...orderStatuses] as const).map((status) => (
            <button
              key={status}
              type="button"
              className={`status-filter${filter === status ? ' status-filter--active' : ''}`}
              aria-pressed={filter === status}
              onClick={() => setFilter(status)}
            >
              {status === 'all' ? 'Все' : statusLabels[status]}
              <span>
                {status === 'all'
                  ? matches.length
                  : matches.filter((order) => order.status === status).length}
              </span>
            </button>
          ))}
        </div>
        <label className="order-search">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            aria-label="Поиск по номеру заказа или названию товара"
            placeholder="Номер заказа или товар"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
      </div>
      <p className="workflow-caption" role="status">
        {loading
          ? 'Загружаем заказы…'
          : `Заказы из этого браузера · ${visible.length} из ${orders.length}`}
      </p>
      {error && (
        <div className="workflow-error" role="alert">
          {error}
          <button
            className="workflow-text-link"
            type="button"
            onClick={() => void load()}
            disabled={loading}
          >
            Повторить загрузку
          </button>
        </div>
      )}
      {notice && (
        <div className="flow-notice" role="status">
          {notice}
        </div>
      )}
      {loading && !orders.length ? (
        <div className="order-skeleton" aria-label="Загрузка заказов" role="status">
          <p className="flow-loading-caption">Получаем данные с сервера</p>
          <span aria-hidden="true" />
          <span aria-hidden="true" />
          <span aria-hidden="true" />
        </div>
      ) : !visible.length && !error ? (
        <section className="flow-empty" aria-labelledby="empty-orders-title">
          <PackageSearch aria-hidden="true" />
          <h2 id="empty-orders-title">
            {!orders.length
              ? 'Пока нет заказов'
              : query
                ? 'Заказы не найдены'
                : 'Заказов с таким статусом нет'}
          </h2>
          {orders.length ? (
            <button
              type="button"
              className="btn btn--outline"
              onClick={() => {
                setParams({}, { replace: true })
                setSearch('')
              }}
            >
              Показать все заказы
            </button>
          ) : (
            <>
              <p>Оформите заказ, чтобы проверить его состав и изменить статус.</p>
              <Link className="btn btn--primary" to="/catalog">
                Выбрать запчасти
              </Link>
            </>
          )}
        </section>
      ) : (
        <div className="order-list" aria-busy={loading}>
          {visible.map((order) => (
            <article className="order-card" key={order.id} data-testid="order-card">
              <header className="order-card__header">
                <div>
                  <h2>
                    Заказ от <time dateTime={order.createdAt}>{dateLabel(order.createdAt)}</time>
                  </h2>
                  <span className="order-card__id">{order.id}</span>
                </div>
                <span className={`status-badge status-badge--${order.status}`}>
                  {statusLabels[order.status]}
                </span>
              </header>
              <div className="order-card__body">
                <div>
                  <ul className="order-lines" aria-label="Состав заказа">
                    {order.items.map((line) => {
                      const product = getProduct(line.productId)
                      return (
                        <li key={line.productId}>
                          {product && (
                            <img src={product.image} alt="" width={52} height={52} loading="lazy" />
                          )}
                          <span>
                            {line.title}
                            <small>
                              {line.quantity} шт. × {formatPrice(line.unitPrice)}
                            </small>
                          </span>
                          <strong>{formatPrice(line.lineTotal)}</strong>
                        </li>
                      )
                    })}
                  </ul>
                  <div className="order-card__total">
                    <span>
                      Итого с доставкой <small>Доставка: {formatPrice(order.shipping)}</small>
                    </span>
                    <strong>{formatPrice(order.total)}</strong>
                  </div>
                </div>
                <dl className="order-customer">
                  <div>
                    <dt>Покупатель</dt>
                    <dd>{order.customer.name}</dd>
                  </div>
                  <div>
                    <dt>Контакты</dt>
                    <dd>
                      {order.customer.email}
                      <br />
                      {order.customer.phone}
                    </dd>
                  </div>
                  <div>
                    <dt>Доставка</dt>
                    <dd>
                      {deliveryLabels[order.delivery]}
                      {order.address && (
                        <>
                          <br />
                          {order.address}
                        </>
                      )}
                    </dd>
                  </div>
                </dl>
              </div>
              <footer className="order-card__footer">
                <ol className="order-timeline" aria-label="История статусов">
                  {order.history.map((entry, index) => (
                    <li key={`${entry.at}-${index}`}>
                      <span>{statusLabels[entry.status]}</span>
                      <time dateTime={entry.at}>{dateLabel(entry.at)}</time>
                    </li>
                  ))}
                </ol>
                <div className="workflow-actions">
                  {transitions[order.status].length ? (
                    transitions[order.status].map((status) => (
                      <button
                        key={status}
                        className={`btn ${status === 'cancelled' ? 'btn--danger-ghost' : 'btn--primary'}`}
                        type="button"
                        disabled={!!updating || loading}
                        onClick={() => void update(order, status)}
                      >
                        {updating === order.id ? 'Сохраняем…' : actionLabels[status]}
                      </button>
                    ))
                  ) : (
                    <span className="workflow-caption">Обработка завершена</span>
                  )}
                </div>
              </footer>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
