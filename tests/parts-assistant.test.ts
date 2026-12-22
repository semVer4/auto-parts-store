import { describe, expect, it } from 'vitest'
import { products } from '../src/data/products'
import { findParts } from '../src/shared/parts-assistant'

const ids = (query: string) => findParts(query, products).products.map((p) => p.id)

// Held-out phrases exercise all ten labels without article, brand, or price hints.
describe('parts assistant — held-out Russian queries', () => {
  it.each([
    ['Ищу передние калодки', [1]],
    ['Покажите диски на переднюю ось', [5]],
    ['При торможении появился скрип', [1, 5]],
    ['Фильтр маслянный на мотор', [2]],
    ['Воздушник для мотора', [6]],
    ['Подбери филтр', [2, 6]],
    ['Доливка моторного масла', [3]],
    ['Утром сел аккум', [4]],
    ['Акумулятор разрядился', [4]],
    ['Пропадает искра', [7]],
    ['Свечки бы поменять', [7]],
    ['Пара аммортизаторов', [8]],
    ['Хочу стойку', [8]],
  ] as const)('%s', (query, expected) => {
    expect(findParts(query, products).mode).toBe('suggestion')
    expect(ids(query)).toEqual(expected)
  })

  it.each(['Как доехать до сервиса?', 'Дворники на зиму', 'Замена ремня ГРМ', 'Где мой заказ?'])(
    'abstains for %s',
    (query) => {
      expect(findParts(query, products)).toMatchObject({ mode: 'empty', products: [] })
    },
  )
})

describe('parts assistant — catalogue constraints', () => {
  it.each([
    ['W71275', [2]],
    ['артикул w 712/75', [2]],
    ['C 30 005', [6]],
    ['0 986 424 815', [1]],
    ['5W-40', [3]],
    ['mann-filter', [2, 6]],
    ['Бош', [1]],
    ['NGK', [7]],
  ] as const)('matches %s exactly', (query, expected) => {
    expect(findParts(query, products).mode).toBe('exact')
    expect(ids(query)).toEqual(expected)
  })

  it.each([
    ['масло', [3]],
    ['фильтр масла', [2]],
    ['воздушный фильтр', [6]],
    ['фильтр', [2, 6]],
    ['искра', [7]],
    ['нужны передние колодки до 3000', [1]],
    ['тормоза', [1, 5]],
    ['тормоза до 3 000 ₽', [1]],
    ['масло до 3000', []],
    ['W71275 до 479', []],
    ['до 760 рублей', [2, 6]],
    ['Mann-Filter не дороже 500', [2]],
    ['масло и фильтр до 4000', [3, 2]],
    ['масло с фильтром до 3730', [3, 2]],
    ['что взять для замены масла', [3, 2]],
    ['замена масла до 3729', []],
    ['колодки и диски до 6660', [1, 5]],
    ['колодки и диски до 6659', []],
  ] as const)('respects %s', (query, expected) => {
    expect(ids(query)).toEqual(expected)
  })

  it.each([
    '',
    '???',
    'W712750',
    'Mann-Filter W71276',
    'масло 5W-30',
    'задние колодки',
    'топливный фильтр',
    'диск сцепления',
    'свечи Bosch',
    'аккумулятор в наличии',
    '560408054 только в наличии',
    'KYB на складе',
  ])('does not substitute %s', (query) => {
    expect(findParts(query, products)).toMatchObject({ mode: 'empty', products: [] })
  })

  it('states that a matched item is unavailable', () => {
    expect(ids('Varta')).toEqual([4])
    expect(findParts('Varta', products).message).toContain('нет в наличии')
  })

  it('distinguishes a requested bundle from independent options', () => {
    expect(findParts('замена масла', products).bundle).toBe(true)
    expect(findParts('5W-40 и фильтр', products).bundle).toBe(true)
    expect(findParts('колодки и диски', products).bundle).toBe(true)
    expect(findParts('замена масла до 3000', products).bundle).toBeFalsy()
    expect(findParts('тормоза', products).bundle).toBeFalsy()
    expect(findParts('фильтры', products).bundle).toBeFalsy()
    expect(findParts('Mann-Filter', products).bundle).toBeFalsy()
  })

  it('uses the supplied catalogue and never returns a partial service bundle', () => {
    const filter = products.find((p) => p.id === 2)!
    const oil = products.find((p) => p.id === 3)!
    expect(findParts('замена масла', [oil]).products).toEqual([])
    expect(findParts('масло и фильтр до 4000', [oil, { ...filter, price: 900 }]).products).toEqual(
      [],
    )
    expect(
      findParts('масло и фильтр в наличии', [oil, { ...filter, inStock: false }]).products,
    ).toEqual([])
    expect(findParts('масло', [oil]).products[0]).toBe(oil)
  })
})
