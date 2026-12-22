import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  CalendarDays,
  CheckCheck,
  ChevronRight,
  CircleAlert,
  ClipboardCheck,
  Download,
  PackageCheck,
  RefreshCw,
  X,
} from 'lucide-react'
import { formatPrice, getProduct } from '../data/products'
import { ensureOrderSession } from '../order-session'
import {
  exampleOrders,
  readReportOrders,
  reportCsv,
  summarizeOrders,
  type Period,
  type Report,
  type ReportOrder,
} from '../shared/analytics'
import '../analytics.css'

type Snapshot = { orders: ReportOrder[]; at: Date }
const shortDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' })
const shortTime = new Intl.DateTimeFormat('ru-RU', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

function useSessionOrders(paused: boolean) {
  const [data, setData] = useState<Snapshot>()
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [revision, setRevision] = useState(0)
  const refresh = () => setRevision((value) => value + 1)

  useEffect(() => {
    if (paused) return
    const controller = new AbortController()
    let disposed = false
    const timeout = window.setTimeout(() => controller.abort(), 20000)
    async function load() {
      setLoading(true)
      try {
        await ensureOrderSession()
        if (disposed) return
        const response = await fetch('/api/orders', {
          cache: 'no-store',
          credentials: 'same-origin',
          signal: controller.signal,
        })
        if (!response.ok) throw new Error()
        const orders = readReportOrders(await response.json())
        if (!disposed) {
          setData({ orders, at: new Date() })
          setFailed(false)
        }
      } catch {
        if (!disposed) setFailed(true)
      } finally {
        window.clearTimeout(timeout)
        if (!disposed) setLoading(false)
      }
    }
    void load()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh()
    }, 60000)
    return () => {
      disposed = true
      controller.abort()
      window.clearTimeout(timeout)
      window.clearInterval(timer)
    }
  }, [paused, revision])
  return { data, loading, failed, refresh }
}

function downloadCsv(report: Report, example: boolean) {
  const blob = new Blob([reportCsv(report, example)], { type: 'text/csv;charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `${example ? 'example-' : ''}orders-${report.days.length}d.csv`
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

function Trend({ days }: Pick<Report, 'days'>) {
  const [metric, setMetric] = useState<'total' | 'count'>('total')
  const [selection, setSelection] = useState<number>()
  const last = days.length - 1
  const peak = Math.max(...days.map((day) => day[metric]))
  const step = metric === 'count' ? Math.ceil(peak / 4) : Math.ceil(peak / 400) * 100
  const ceiling = Math.max(step, 1) * 4
  const x = (index: number) => (index / last) * 100
  const y = (index: number) => (1 - days[index][metric] / ceiling) * 100
  const line = days.map((_, i) => `${x(i)} ${y(i)}`).join(' L')
  const intervals = days.length === 7 ? 6 : 4
  const active = Math.min(selection ?? last, last)
  const point = days[active]
  const detail = `${shortDate.format(point.date)} · Заказов ${point.count} · ${formatPrice(point.total)}`

  return (
    <section className="an-card an-trend" aria-label="Динамика заказов">
      <div className="an-row">
        <h2>Динамика заказов</h2>
        <div className="an-switch" role="group" aria-label="Показатель графика">
          <button
            type="button"
            aria-pressed={metric === 'total'}
            onClick={() => setMetric('total')}
          >
            Сумма, ₽
          </button>
          <button
            type="button"
            aria-pressed={metric === 'count'}
            onClick={() => setMetric('count')}
          >
            Заказы
          </button>
        </div>
      </div>
      <div className="an-plot">
        {[0, 1, 2, 3, 4].map((tick) => (
          <span key={tick} className="an-tick" style={{ bottom: tick * 25 + '%' }}>
            <span>{((tick * ceiling) / 4).toLocaleString('ru-RU', { notation: 'compact' })}</span>
          </span>
        ))}
        <svg width="100%" height="100%" overflow="visible" aria-hidden="true">
          <defs>
            <linearGradient id="an-area" x1="0" x2="0" y1="0" y2="1">
              <stop stopColor="currentColor" stopOpacity=".16" />
              <stop offset="1" stopColor="currentColor" stopOpacity=".01" />
            </linearGradient>
          </defs>
          <svg
            width="100%"
            height="100%"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            overflow="visible"
          >
            <path d={`M${line} L100 100 H0 Z`} fill="url(#an-area)" />
            <path
              d={`M${line}`}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {selection !== undefined && (
            <line
              x1={x(active) + '%'}
              x2={x(active) + '%'}
              y2="100%"
              stroke="currentColor"
              strokeDasharray="4 4"
            />
          )}
          {days.map((day, i) => (
            <circle
              key={day.date.getTime()}
              cx={x(i) + '%'}
              cy={y(i) + '%'}
              r={selection === i ? 5 : last > 14 ? 2.5 : 3.5}
              fill="currentColor"
              stroke="white"
              strokeWidth="1.5"
            />
          ))}
        </svg>
        {Array.from({ length: intervals + 1 }, (_, step) => {
          const index = Math.round((last * step) / intervals)
          const secondary = step % (intervals / 2) !== 0
          return (
            <span
              className={secondary ? 'an-day an-day-secondary' : 'an-day'}
              key={index}
              style={{ left: x(index) + '%' }}
            >
              {shortDate.format(days[index].date)}
            </span>
          )
        })}
        <input
          type="range"
          min={0}
          max={last}
          value={active}
          aria-label="День на графике"
          aria-valuetext={detail}
          onChange={(event) => setSelection(Number(event.target.value))}
          onFocus={() => setSelection(active)}
          onBlur={() => setSelection(undefined)}
          onPointerMove={(event) => {
            const rect = event.currentTarget.getBoundingClientRect()
            const index = Math.round(((event.clientX - rect.left) / rect.width) * last)
            setSelection(Math.min(last, Math.max(0, index)))
          }}
          onPointerLeave={(event) => {
            if (event.pointerType === 'mouse') setSelection(undefined)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setSelection(undefined)
          }}
        />
        {selection !== undefined && (
          <div
            className="an-tip"
            aria-hidden="true"
            style={{
              left: x(active) + '%',
              transform: `translateX(-${x(active)}%)`,
              top: y(active) > 48 ? '0' : 'auto',
              bottom: y(active) > 48 ? 'auto' : '0',
            }}
          >
            {shortDate.format(point.date)} · Заказов {point.count}
            <strong>{formatPrice(point.total)}</strong>
          </div>
        )}
      </div>
    </section>
  )
}

function Actions({ report, example }: { report: Report; example: boolean }) {
  const { statuses, pending } = report
  return (
    <section className="an-card an-actions">
      <div className="an-row">
        <h2>Требуют внимания</h2>
        <strong>{pending}</strong>
      </div>
      {pending === 0 && (
        <p>
          <CheckCheck size={18} /> Все заказы обработаны
        </p>
      )}
      {(['new', 'confirmed'] as const).map((status) => {
        if (!statuses[status]) return null
        const content = (
          <>
            {status === 'new' ? <ClipboardCheck size={20} /> : <PackageCheck size={20} />}
            {status === 'new' ? 'Подтвердить' : 'Отправить'}
            <strong>{statuses[status]}</strong>
            {!example && <ChevronRight size={16} />}
          </>
        )
        return example ? (
          <div className="an-task" key={status}>
            {content}
          </div>
        ) : (
          <Link
            className="an-task"
            key={status}
            to={`/orders?status=${status}&days=${report.days.length}`}
          >
            {content}
          </Link>
        )
      })}
      <div className="an-outcomes">
        <span>
          Отправлено <strong>{statuses.shipped}</strong>
        </span>
        <span>
          Отменено <strong>{statuses.cancelled}</strong>
        </span>
      </div>
      {!example && (
        <Link className="an-link" to="/orders">
          Все заказы <ArrowRight size={16} />
        </Link>
      )}
    </section>
  )
}

function Products({ report }: { report: Report }) {
  const [byUnits, setByUnits] = useState(false)
  const products = byUnits
    ? [...report.products].sort((a, b) => b.units - a.units)
    : report.products
  if (!products.length) return null
  return (
    <section className="an-card an-products">
      <div className="an-row">
        <h2>Товары в заказах</h2>
        <div className="an-switch" role="group" aria-label="Сортировка товаров">
          <button type="button" aria-pressed={!byUnits} onClick={() => setByUnits(false)}>
            По сумме
          </button>
          <button type="button" aria-pressed={byUnits} onClick={() => setByUnits(true)}>
            По количеству
          </button>
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th>Товар</th>
            <th>Доля суммы без доставки</th>
            <th>Шт.</th>
            <th>Сумма</th>
          </tr>
        </thead>
        <tbody>
          {products.map((item) => {
            const product = getProduct(item.id)
            const share = report.merchandise ? (item.total / report.merchandise) * 100 : 0
            return (
              <tr key={item.id}>
                <th scope="row">
                  {product ? (
                    <Link to={`/product/${item.id}`}>
                      <img src={product.image} width="44" height="44" alt="" loading="lazy" />
                      {item.title}
                    </Link>
                  ) : (
                    item.title
                  )}
                </th>
                <td>
                  <div className="an-share">
                    <span>
                      <i style={{ width: share + '%' }} />
                    </span>
                    {Math.round(share)}%
                  </div>
                </td>
                <td>{item.units}</td>
                <td>{formatPrice(item.total)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}

function Summary({ report, example }: { report: Report; example: boolean }) {
  return (
    <>
      <dl className="an-card an-summary">
        <div>
          <dt>Сумма заказов</dt>
          <dd>{formatPrice(report.total)}</dd>
        </div>
        <div>
          <dt>Заказы без отмен</dt>
          <dd>{report.count}</dd>
        </div>
        <div>
          <dt>Средний чек</dt>
          <dd>{report.count ? formatPrice(report.average) : '—'}</dd>
        </div>
        <div>
          <dt>Товары, шт.</dt>
          <dd>{report.units}</dd>
        </div>
      </dl>
      <div className="an-grid">
        <Trend days={report.days} />
        <Actions report={report} example={example} />
      </div>
      <Products report={report} />
      <p className="an-note">
        Расчёт по дате оформления без отменённых заказов. Сумма и средний чек включают доставку.
        Данных об оплате нет.
      </p>
    </>
  )
}

export default function Analytics() {
  const [period, setPeriod] = useState<Period>(7)
  const [params, setParams] = useSearchParams()
  const example = params.get('example') === '1'
  const sample = useMemo(() => {
    if (!example) return undefined
    const at = new Date()
    return { at, orders: exampleOrders(at) }
  }, [example])
  const { data, loading, failed, refresh } = useSessionOrders(!!sample)
  const snapshot = sample ?? data
  const report = snapshot?.orders.length
    ? summarizeOrders(snapshot.orders, period, snapshot.at)
    : null
  const showExample = () => setParams({ example: '1' })
  return (
    <div className="container an-page">
      <header className="an-row an-heading">
        <div>
          <h1>Аналитика заказов</h1>
          {sample ? (
            <p className="an-source" role="status">
              <strong>Пример данных</strong> Тестовые заказы не сохраняются
            </p>
          ) : (
            <p className="an-source" role="status">
              Заказы в этом браузере{data && ` · Обновлено в ${shortTime.format(data.at)}`}
            </p>
          )}
        </div>
        <div className="an-buttons">
          {sample ? (
            <button type="button" className="an-button" onClick={() => setParams({})}>
              <X size={16} />
              Закрыть пример
            </button>
          ) : (
            <button type="button" className="an-button" disabled={loading} onClick={refresh}>
              <RefreshCw size={16} />
              {loading ? 'Обновляем…' : 'Обновить'}
            </button>
          )}
          {report && !sample && (
            <button className="an-button" type="button" onClick={showExample}>
              Показать пример
            </button>
          )}
          {report && (
            <button
              type="button"
              className="an-button an-primary"
              title="Скачать сводку по дням без персональных данных"
              onClick={() => downloadCsv(report, !!sample)}
            >
              <Download size={16} />
              Экспорт CSV
            </button>
          )}
        </div>
      </header>
      {!sample && failed && (
        <div className="an-error" role="alert">
          <CircleAlert size={18} />
          {data
            ? 'Не удалось обновить отчёт. Показаны данные последней успешной загрузки.'
            : 'Не удалось загрузить заказы. Проверьте соединение и нажмите «Обновить».'}
        </div>
      )}
      {report ? (
        <>
          <div className="an-row an-period">
            <div className="an-switch" role="group" aria-label="Период отчёта">
              {([7, 14, 30] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  aria-pressed={days === period}
                  onClick={() => setPeriod(days)}
                >
                  {days} дней
                </button>
              ))}
            </div>
            <span>
              <CalendarDays size={16} />
              {shortDate.format(report.days[0].date)} –{' '}
              {shortDate.format(report.days[period - 1].date)}
            </span>
          </div>
          {report.count + report.statuses.cancelled ? (
            <Summary report={report} example={!!sample} />
          ) : (
            <section className="an-card an-empty">
              <h2>За этот период заказов нет</h2>
              <p>Выберите другой период или откройте все заказы.</p>
              <Link className="an-link" to="/orders">
                Все заказы <ArrowRight size={16} />
              </Link>
            </section>
          )}
        </>
      ) : !snapshot && loading && !failed ? (
        <div className="an-card an-empty" role="status">
          Загружаем заказы…
        </div>
      ) : (
        <section className="an-card an-empty">
          <h2>{data ? 'Пока нет заказов' : 'Посмотрите пример отчёта'}</h2>
          <p>
            После первого заказа здесь появятся суммы по дням, популярные товары и заказы, которые
            нужно обработать.
          </p>
          <div className="an-buttons">
            <button className="an-button an-primary" type="button" onClick={showExample}>
              Показать пример <ArrowRight size={16} />
            </button>
            <Link to="/catalog" className="an-button">
              В каталог
            </Link>
          </div>
          <svg className="an-sketch" viewBox="-8 0 416 180" aria-hidden="true">
            <path
              d="M0 20H400M0 65H400M0 110H400M0 155H400"
              stroke="currentColor"
              strokeOpacity=".15"
              strokeDasharray="4 5"
            />
            <path
              d="M0 144L80 108L160 123L240 50L320 76L400 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
            />
            {[144, 108, 123, 50, 76, 20].map((cy, i) => (
              <circle
                key={i}
                cx={i * 80}
                cy={cy}
                r="5"
                fill="white"
                stroke="currentColor"
                strokeWidth="3"
              />
            ))}
          </svg>
        </section>
      )}
    </div>
  )
}
