const drawings = [
  <path d="M7 16h6l4-5h13v5h5v5h4v-5h3v18h-3v-6h-4v7H18l-5-5H7zM20 5h9m-4.5 0v6M2 19v10m0-5h5m17-8-4 8h7l-4 7" />,
  <>
    <path d="M27 5A19 19 0 1 0 43 23M27 4a20 20 0 0 1 17 18h-8a12 12 0 0 0-9-10z" />
    <circle cx="24" cy="24" r="9" />
    <circle cx="24" cy="24" r="3" />
    <path d="M11 20h1m1 12h1m12 6h1m8-7h1M19 11h1" />
  </>,
  <g transform="rotate(32 24 24)">
    <path d="M24 7v4m-9 0h18m-16 0c-6 2-1 6 1 6h13c6 0 4 5 0 5H17c-5 0-6 5 0 5h14c5 0 6 5 0 5H17m3 0v6h8v-6m-4 6v3m-6-24h12m-6-6v5" />
    <circle cx="24" cy="4" r="3" />
    <circle cx="24" cy="44" r="3" />
  </g>,
  <>
    <rect x="4" y="13" width="40" height="26" rx="3" />
    <path d="M9 13V8h8v5m14 0V8h8v5M4 19h40M10 28h7m14 0h7m-3.5-3.5v7" />
  </>,
  <path d="M9 14V8h11v6l8-5h6a4 4 0 0 1 4 4v26a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3V18l2-4h11m12 1h-3l-5 4h8zm-6 16c0-2-4-7-4-7s-4 5-4 7a4 4 0 1 0 8 0Z" />,
]

export default function CategoryIcon({ index }: { index: number }) {
  return (
    <svg
      viewBox="0 0 48 48"
      width="40"
      height="40"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      {drawings[index]}
    </svg>
  )
}
