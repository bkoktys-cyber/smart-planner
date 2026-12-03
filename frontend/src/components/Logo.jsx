export default function Logo({ size = 32, withText = true }) {
  return (
    <span className="flex items-center gap-2.5">
      <svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label="успею">
        <rect width="48" height="48" rx="13" className="fill-ink dark:fill-lime" />
        <rect x="10" y="12" width="15" height="5.5" rx="2.75" className="fill-bg dark:fill-ink" />
        <rect x="17" y="21" width="15" height="5.5" rx="2.75" className="fill-bg dark:fill-ink" />
        <path
          d="M22.5 33l4.5 4.5 10-11"
          fill="none"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-lime dark:stroke-ink"
        />
      </svg>
      {withText && <span className="font-display font-bold text-xl tracking-tight">успею</span>}
    </span>
  )
}