import { describe, expect, it } from 'vitest'
import {
  exampleOrders,
  readReportOrders,
  reportCsv,
  summarizeOrders,
  type ReportOrder,
} from '../src/shared/analytics'
import { orderCatalogue } from '../src/shared/catalog'
import type { Order } from '../src/shared/orders'

const today = new Date(2026, 0, 3, 10)
const order = (status: Order['status'], date = today, quantity = 1): ReportOrder => ({
  createdAt: date.toISOString(),
  status,
  total: 480 * quantity + 350,
  items: [{ productId: 2, title: 'Фильтр', unitPrice: 480, quantity, lineTotal: 480 * quantity }],
})

describe('session analytics', () => {
  it('uses local calendar dates across years, including the first day and zero days', () => {
    const report = summarizeOrders(
      [
        order('new', new Date(2025, 11, 27, 23, 59, 59)),
        order('confirmed', new Date(2025, 11, 28)),
        order('shipped', today),
        order('new', new Date(2026, 0, 4)),
      ],
      7,
      today,
    )
    expect(report.days.map((day) => day.count)).toEqual([1, 0, 0, 0, 0, 0, 1])
    expect(report.total).toBe(1660)
    expect(report.statuses).toEqual({ new: 0, confirmed: 1, shipped: 1, cancelled: 0 })
  })

  it('includes shipping in order totals only, excludes cancellations and flags open orders', () => {
    const report = summarizeOrders(
      [order('new'), order('confirmed', today, 3), order('shipped'), order('cancelled', today, 5)],
      7,
      today,
    )
    expect(report).toMatchObject({
      count: 3,
      total: 3450,
      average: 1150,
      merchandise: 2400,
      units: 5,
      pending: 2,
      products: [{ id: 2, units: 5, total: 2400 }],
    })
    expect(report.days[6]).toMatchObject({ total: 3450, units: 5, count: 3, cancelled: 1 })
  })

  it('handles empty reports and cancellations without dividing by zero', () => {
    for (const orders of [[], [order('cancelled')]]) {
      expect(summarizeOrders(orders, 14, today)).toMatchObject({
        count: 0,
        total: 0,
        average: 0,
        products: [],
        units: 0,
        pending: 0,
      })
    }
  })

  it('excludes personal data and identifiers and exports one aggregated row per day', () => {
    const record: Order = {
      ...order('confirmed'),
      id: 'private-id',
      customer: { name: 'private-name', phone: '', email: '' },
      address: 'private-address',
      shipping: 350,
      subtotal: 480,
      delivery: 'courier',
      history: [],
      version: 1,
      updatedAt: today.toISOString(),
    }
    const parsed = readReportOrders({ orders: [record] })
    expect(parsed).toEqual([order('confirmed')])
    const csv = reportCsv(summarizeOrders(parsed, 7, today), false)
    expect(csv).not.toMatch(/private|Фильтр|Пример данных/)
    expect(csv.split('\r\n')).toHaveLength(8)
    expect(csv).toContain('03.01.2026;1;0;1;830;Текущая сессия')
    expect(() => readReportOrders({ orders: [{ ...record, total: NaN }] })).toThrow()
  })

  it('uses the catalogue for explicitly labelled sample data and ranks products by line totals', () => {
    const sample = exampleOrders(today)
    for (const { items } of sample) {
      for (const line of items) {
        expect(orderCatalogue.find((item) => item.id === line.productId)).toMatchObject({
          price: line.unitPrice,
          title: line.title,
          inStock: true,
        })
      }
    }
    const report = summarizeOrders(sample, 30, today)
    expect(report.count + report.statuses.cancelled).toBe(sample.length)
    const totals = report.products.map((product) => product.total)
    expect(totals).toEqual([...totals].sort((a, b) => b - a))
    expect(
      reportCsv(report, true)
        .split('\r\n')
        .slice(1)
        .every((row) => row.endsWith('Пример данных')),
    ).toBe(true)
  })
})
