/** Minimal geometric brand mark for FinPilot. */
export function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 32 32"
      style={{ width: size, height: size }}
      className="shrink-0"
      fill="none"
    >
      <rect
        x="1.5"
        y="1.5"
        width="29"
        height="29"
        rx="8"
        fill="var(--surface-raised)"
        stroke="var(--primary)"
        strokeOpacity="0.45"
        strokeWidth="1.5"
      />
      <path
        d="M8.5 21.5L14 16L17.8 19.5L23.5 11.5"
        stroke="var(--primary)"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="23.5" cy="11.5" r="2.1" fill="var(--primary)" />
    </svg>
  );
}
