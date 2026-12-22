import { Link } from 'react-router-dom'

export default function Brand() {
  return (
    <Link to="/" className="brand" aria-label="АвтоДеталь — главная">
      <svg width="40" height="32" viewBox="0 0 42 32" fill="currentColor" aria-hidden="true">
        <path d="M0 30 16 2h7L7 30zm11 0L27 2h7l8 28h-9l-5-17-10 17z" />
        <path d="m22 30 5-9 2.6 9z" />
      </svg>
      АвтоДеталь
    </Link>
  )
}
