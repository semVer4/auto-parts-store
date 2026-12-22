import { orderCatalogue } from './catalog'
import {
  deliveryFees,
  orderStatuses,
  type Order,
  type OrdersResponse,
  type OrderStatus,
} from './orders'

export type ReportOrder = Pick<Order, 'createdAt' | 'status' | 'total' | 'items'>
export type Period = 7 | 14 | 30

// Keep only the fields used for the report. An incomplete refresh must not replace good data.
export function readReportOrders(body: OrdersResponse): ReportOrder[] {
  if (!Array.isArray(body?.orders)) throw new Error('Invalid order list')
  return body.orders.map(({ createdAt, status, total, items }) => {
    if (
      typeof createdAt !== 'string' ||
      !Number.isFinite(Date.parse(createdAt)) ||
      !orderStatuses.includes(status) ||
      !Number.isFinite(total) ||
      total < 0 ||
      !Array.isArray(items) ||
      !items.length ||
      items.some(
        (line) =>
          !Number.isInteger(line.productId) ||
          typeof line.title !== 'string' ||
          !Number.isInteger(line.quantity) ||
          line.quantity < 1 ||
          !Number.isFinite(line.lineTotal) ||
          line.lineTotal < 0,
      )
    )
      throw new Error('Invalid order data')
    return { createdAt, status, total, items }
  })
}

// Calendar boundaries in the viewer's time zone, including days with a clock change.
function dayAt(date: Date, offset = 0) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset)
}

export function summarizeOrders(orders: ReportOrder[], period: Period, today: Date) {
  const days = Array.from({ length: period }, (_, i) => ({
    date: dayAt(today, i - period + 1),
    count: 0,
    total: 0,
    units: 0,
    cancelled: 0,
  }))
  const byDay = new Map(days.map((day) => [day.date.getTime(), day]))
  const byProduct = new Map<number, { id: number; title: string; units: number; total: number }>()
  const statuses: Record<OrderStatus, number> = { new: 0, confirmed: 0, shipped: 0, cancelled: 0 }
  let total = 0
  let merchandise = 0
  let units = 0
  for (const order of orders) {
    const day = byDay.get(dayAt(new Date(order.createdAt)).getTime())
    if (!day) continue
    statuses[order.status]++
    if (order.status === 'cancelled') {
      day.cancelled++
      continue
    }
    day.total += order.total
    day.count++
    total += order.total
    for (const line of order.items) {
      const product = byProduct.get(line.productId) ?? {
        id: line.productId,
        title: line.title,
        units: 0,
        total: 0,
      }
      product.units += line.quantity
      product.total += line.lineTotal
      units += line.quantity
      merchandise += line.lineTotal
      day.units += line.quantity
      byProduct.set(line.productId, product)
    }
  }
  const pending = statuses.new + statuses.confirmed
  const count = pending + statuses.shipped
  const products = [...byProduct.values()].sort((a, b) => b.total - a.total || b.units - a.units)
  return {
    total,
    count,
    units,
    merchandise,
    products,
    statuses,
    pending,
    days,
    average: count ? Math.round((total * 100) / count) / 100 : 0,
  }
}

export type Report = ReturnType<typeof summarizeOrders>

export function reportCsv(report: Report, example: boolean) {
  const source = example ? 'Пример данных' : 'Текущая сессия'
  const rows = report.days.map(({ date, count, cancelled, units, total }) =>
    [date.toLocaleDateString('ru-RU'), count, cancelled, units, total, source].join(';'),
  )
  return (
    '\uFEFF' +
    [
      'Дата;Заказы без отмен;Отменено;Товары (шт.);Сумма без отмен с доставкой (₽);Источник',
      ...rows,
    ].join('\r\n')
  )
}

// Called only on explicit request. No customer fields or API writes.
export function exampleOrders(today: Date): ReportOrder[] {
  const lines: [daysAgo: number, productId: number, units: number, status: OrderStatus][] = [
    [27, 1, 2, 'shipped'],
    [21, 3, 1, 'shipped'],
    [16, 5, 2, 'shipped'],
    [13, 2, 2, 'shipped'],
    [11, 6, 3, 'shipped'],
    [10, 3, 2, 'shipped'],
    [8, 1, 1, 'shipped'],
    [6, 7, 1, 'shipped'],
    [5, 1, 2, 'shipped'],
    [4, 6, 3, 'shipped'],
    [4, 3, 1, 'cancelled'],
    [3, 5, 2, 'shipped'],
    [2, 2, 2, 'shipped'],
    [2, 7, 3, 'confirmed'],
    [1, 3, 2, 'confirmed'],
    [1, 1, 2, 'new'],
    [0, 3, 1, 'new'],
    [0, 2, 3, 'new'],
  ]
  return lines.map(([offset, id, quantity, status], index) => {
    const product = orderCatalogue.find((item) => item.id === id)!
    const lineTotal = product.price * quantity
    return {
      createdAt: dayAt(today, -offset).toISOString(),
      status,
      total: lineTotal + (index % 2 ? deliveryFees.courier : deliveryFees.pickup),
      items: [
        { productId: id, quantity, title: product.title, unitPrice: product.price, lineTotal },
      ],
    }
  })
}
