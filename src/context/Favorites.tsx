import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { Heart } from 'lucide-react'
import { products, type Product } from '../data/products'

const key = 'avtodetal-favorites'
const Favorites = createContext<{ ids: number[]; toggle: (id: number) => void } | null>(null)

function read() {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    if (Array.isArray(saved)) return products.map((p) => p.id).filter((id) => saved.includes(id))
  } catch {
    // Браузер может запрещать локальное хранилище
  }
  return []
}

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState(read)
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(ids))
    } catch {
      /* только до перезагрузки */
    }
  }, [ids])
  const toggle = (id: number) =>
    setIds((prev) => (prev.includes(id) ? prev.filter((value) => value !== id) : [...prev, id]))
  return <Favorites.Provider value={{ ids, toggle }}>{children}</Favorites.Provider>
}

export function useFavorites() {
  const state = useContext(Favorites)
  if (!state) throw new Error('Нет FavoritesProvider')
  return state
}

export function FavoriteButton({ product }: { product: Product }) {
  const { ids, toggle } = useFavorites()
  const selected = ids.includes(product.id)
  return (
    <button
      className="favorite"
      type="button"
      onClick={() => toggle(product.id)}
      aria-pressed={selected}
      aria-label={`В избранное — ${product.title}`}
      title={selected ? 'Убрать из избранного' : 'В избранное'}
    >
      <Heart size={21} fill={selected ? 'currentColor' : 'none'} aria-hidden="true" />
    </button>
  )
}
