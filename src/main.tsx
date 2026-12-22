import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import { CartProvider } from './context/CartContext'
import './index.css'
import { FavoritesProvider } from './context/Favorites'
import './home.css'
import './content.css'
import './catalog.css'
import './workflow.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Hash routes keep deep links portable between static hosting environments. */}
    <HashRouter>
      <CartProvider>
        <FavoritesProvider>
          <App />
        </FavoritesProvider>
      </CartProvider>
    </HashRouter>
  </StrictMode>,
)
