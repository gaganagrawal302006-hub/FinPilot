/** Minimal geometric brand mark for FinPilot. */
export function BrandMark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 32 32"
      className="h-8 w-8 shrink-0"
      fill="none"
    >
      <rect
        x="1.5"
        y="1.5"
        width="29"
        height="29"
        rx="8"
        className="fill-surface-elevated stroke-emerald-500/40"
        strokeWidth="1.5"
      />
      <path
        d="M9 21.5L14.5 16L18 19.5L23.5 11.5"
        className="stroke-emerald-400"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="23.5" cy="11.5" r="2" className="fill-emerald-400" />
    </svg>
  );
}
