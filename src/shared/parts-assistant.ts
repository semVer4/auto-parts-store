import type { Product } from '../data/products'

interface Result {
  products: Product[]
  message: string
  mode: 'exact' | 'suggestion' | 'empty'
  bundle?: boolean
}

// Each class describes one intent. IDs refer to the demo catalogue, never to array positions.
const training = [
  { ids: [1], examples: ['колодки', 'тормозные колодки', 'колодка', 'колодок', 'колодочки'] },
  { ids: [5], examples: ['диск', 'тормозные диски', 'диск тормозной', 'вентилируемые диски'] },
  {
    ids: [1, 5],
    examples: [
      'тормоза',
      'тормозная система',
      'скрипят тормоза',
      'скрип при торможении',
      'ремонт тормозов',
    ],
  },
  {
    ids: [2],
    examples: [
      'масляный фильтр',
      'фильтр масла',
      'масляник',
      'фильтр масляный',
      'фильтр для моторного масла',
      'масляного фильтра',
    ],
  },
  { ids: [6], examples: ['фильтр воздушный', 'воздушник', 'воздушные фильтры', 'фильтр воздуха'] },
  { ids: [2, 6], examples: ['фильтр', 'фильтры', 'фильтра'] },
  {
    ids: [3],
    examples: [
      'масло',
      'моторное масло',
      'долить масла',
      'синтетика',
      'масла',
      'синтетическое масло',
    ],
  },
  {
    ids: [4],
    examples: [
      'аккумулятор',
      'аккум',
      'акб',
      'батарея',
      'разрядилась батарея',
      'сел аккумулятор',
      'разрядился аккум',
    ],
  },
  {
    ids: [7],
    examples: [
      'свечи',
      'свеча зажигания',
      'свечки',
      'нет искры',
      'слабая искра',
      'искры',
      'свечей',
      'искра зажигания',
    ],
  },
  { ids: [8], examples: ['амортизатор', 'стойки', 'стойка', 'амортизаторы', 'аморты', 'подвеска'] },
]

type Vector = Map<string, number>

function normalize(vector: Vector) {
  const norm = Math.hypot(...vector.values())
  for (const [feature, weight] of vector) vector.set(feature, weight / norm)
  return vector
}

const stopWords = new Set(
  'хочу для что как взять есть найди покажи купить мне подбери ищу пожалуйста комплект'.split(' '),
)
const service = /^(?:замен|смен|поменя|менят|меняю)/

function features(phrase: string) {
  const vector: Vector = new Map()
  for (const word of phrase.split(' ')) {
    if (
      word.length < 3 ||
      stopWords.has(word) ||
      service.test(word) ||
      /^(нуж|передн|пропа)/.test(word)
    )
      continue
    vector.set(word, 1)
    const padded = '^' + word + '$'
    for (let i = 0; i < word.length; i++) vector.set('#' + padded.slice(i, i + 3), 1)
  }
  return normalize(vector)
}

// The direction of each class mean gives its linear weights for cosine scoring.
const classes = training.map(({ ids, examples }) => {
  const sum: Vector = new Map()
  for (const example of examples) {
    for (const [key, value] of features(example)) sum.set(key, (sum.get(key) ?? 0) + value)
  }
  return { ids, weights: normalize(sum) }
})

function classify(text: string) {
  const vector = features(text)
  const [best, next] = classes
    .map(({ ids, weights }) => {
      let score = 0
      for (const [key, value] of vector) score += (weights.get(key) ?? 0) * value
      return { ids, score }
    })
    .sort((a, b) => b.score - a.score)
  if (best.score < 0.32 || best.score - next.score < 0.025) return []
  return best.ids
}

const words = (text: string) =>
  text
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^a-zа-я0-9]+/g, ' ')
    .trim()
const empty = (message: string): Result => ({ products: [], message, mode: 'empty' })
const unclear = 'Уточните название детали, бренд или артикул.'
const noMatch = 'В каталоге нет совпадений с такими условиями.'

function matchesCode(text: string, value: string) {
  const code = words(value).replace(/ /g, '')
  return code && new RegExp('(?:^| )' + code.split('').join(' ?') + '(?: |$)').test(text)
}

// Use the learned labels for individual parts, then apply deterministic bundle rules.
const oil = 3
const oilFilter = 2

function intent(request: string) {
  const parts = request
    .split(/ (?:и|с|плюс) /)
    .map(classify)
    .filter((ids) => ids.length)
  const ids = [...new Set(parts.flat())]
  const oilChange = parts.length === 1 && request.split(' ').some((word) => service.test(word))
  if (ids.includes(oil) && (ids.includes(oilFilter) || oilChange)) {
    return { ids: [oil, oilFilter], bundle: true }
  }
  return { ids, bundle: parts.length > 1 && ids.length > 1 }
}

const aliases: Record<string, string> = {
  бош: 'bosch',
  мобил: 'mobil',
  варта: 'varta',
  брембо: 'brembo',
  манн: 'mann filter',
  mann: 'mann filter',
  mannfilter: 'mann filter',
  нгк: 'ngk',
  каяба: 'kyb',
}

function findBrand(request: string, catalog: readonly Product[]) {
  const names = catalog.map((p) => words(p.brand))
  const exact = names.find((name) => (' ' + request + ' ').includes(' ' + name + ' '))
  if (exact) return { brand: exact, phrase: exact }
  const phrase = request.split(' ').find((word) => names.includes(aliases[word]))
  return phrase ? { brand: aliases[phrase], phrase } : undefined
}

export function findParts(query: string, catalog: readonly Product[]): Result {
  if (query.length > 512) return empty(unclear)
  const text = words(query.replace(/\+/g, ' и '))
  if (!text) return empty(unclear)

  const budget =
    /(?:^| )(?:до|не дороже|максимум|бюджет) *(\d{1,3} \d{3}|\d+) *(тыс[а-я]*|к(?= |$))?/
  const limit = text.match(budget)
  const maxPrice = limit ? Number(limit[1].replace(' ', '')) * (limit[2] ? 1000 : 1) : Infinity
  const stock = /(?:только )?(?:в наличии|на складе|доступные)/
  const onlyAvailable = stock.test(text)
  let request = text
    .replace(budget, ' ')
    .replace(stock, ' ')
    .replace(/(?:^| )руб[а-я]*/g, ' ')
    .replace(/ +/g, ' ')
    .trim()

  let products = catalog.filter((p) => matchesCode(request, p.article))
  let bundle = false
  let message = 'Нашлось совпадение по артикулу.'
  let mode: Result['mode'] = 'exact'
  if (!products.length) {
    const brand = findBrand(request, catalog)
    if (brand) request = request.replace(brand.phrase, '').trim()
    const grade = request.match(/\d{1,2} *w *\d{2}/)?.[0]
    if (grade) request = request.replace(grade, request === grade ? '' : 'масло').trim()
    // Unknown part numbers and incompatible variants must never silently become near matches.
    const unlisted =
      /задн|салон|топлив|трансмисс|коробк|кпп|жидк|тормозух|колес|сцеплен|накалив|насос|стабилизатор|датчик|шланг|суппорт|барабан/
    if (/[a-z]+ *\d{3}|\d{5}/.test(request) || unlisted.test(request)) return empty(noMatch)
    const selection = intent(request)
    const { ids } = selection
    bundle = selection.bundle
    if (!ids.length && !brand && !grade && (request || !(onlyAvailable || limit)))
      return empty(unclear)
    products = catalog.filter(
      (p) =>
        (!ids.length || ids.includes(p.id)) &&
        (!brand || words(p.brand) === brand.brand) &&
        (!grade ||
          (bundle && p.id !== oil) ||
          p.specs.some((s) => s.label === 'Вязкость' && matchesCode(words(s.value), grade))),
    )
    mode = ids.length ? 'suggestion' : 'exact'
    message = 'Перед покупкой сверьте артикул с каталогом для вашей машины.'
    if (bundle) {
      if (products.length !== ids.length || (onlyAvailable && products.some((p) => !p.inStock)))
        return empty(noMatch)
      const total = products.reduce((sum, p) => sum + p.price, 0)
      if (total > maxPrice) return empty('Вместе эти товары стоят больше указанной суммы.')
      message = 'Вместе эти товары стоят ' + total.toLocaleString('ru-RU') + ' ₽ без доставки.'
      products.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
    }
  }

  products = products.filter((p) => p.price <= maxPrice && (!onlyAvailable || p.inStock))
  if (!products.length) return empty(noMatch)
  if (products.some((p) => !p.inStock)) {
    message =
      products.length === 1
        ? 'По данным каталога, этого товара сейчас нет в наличии.'
        : 'По данным каталога, не все товары есть в наличии.'
  }
  return { products, message, mode, bundle }
}
