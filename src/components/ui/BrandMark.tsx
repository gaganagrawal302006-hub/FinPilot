/** Compact FinPilot piggy-bank mark used across the product. */
export function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 40 40"
      style={{ width: size, height: size }}
      className="shrink-0"
      fill="none"
    >
      <rect x="1" y="1" width="38" height="38" rx="12" fill="#102B27" />
      <path d="M8.5 20.5c0-5.7 4.9-10.3 11-10.3h4.8c5.1 0 9.2 3.9 9.2 8.8v7.1c0 4.3-3.5 7.8-7.8 7.8h-8.4c-4.9 0-8.8-4-8.8-8.8v-4.6Z" fill="#20C997"/>
      <path d="M32.2 19.1h2.4a3.2 3.2 0 0 1 0 6.4h-2" stroke="#20C997" strokeWidth="2.8" strokeLinecap="round"/>
      <path d="m11.2 13.1-3-3M16 10.4l-1.1-3" stroke="#20C997" strokeWidth="2.8" strokeLinecap="round"/>
      <circle cx="27.1" cy="18.2" r="1.8" fill="#102B27"/>
      <path d="M17.8 26c2.6 2.1 6.1 2.1 8.7 0" stroke="#102B27" strokeWidth="2.3" strokeLinecap="round"/>
      <path d="M16.4 33v2M27.2 33v2" stroke="#20C997" strokeWidth="2.8" strokeLinecap="round"/>
      <path d="m21 2.8 1.5 3.4 3.5 1.2-3.5 1.1-1.5 3.4-1.5-3.4L16 7.4l3.5-1.2L21 2.8Z" fill="#F7C66B"/>
    </svg>
  );
}
