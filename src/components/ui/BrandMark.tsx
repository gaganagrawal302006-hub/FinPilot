/** FinPilot's original piggy-bank mark, with a rupee coin at its centre. */
export function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 48 48"
      style={{ width: size, height: size }}
      className="shrink-0"
      fill="none"
    >
      <rect x="1" y="1" width="46" height="46" rx="14" fill="#0B2C20" />
      <path d="M10.8 22.8c-2.9-.2-4.8-2.4-4.1-4.6.6-1.9 2.7-2.6 4.5-1.5" stroke="#68DDAA" strokeWidth="2.2" strokeLinecap="round" />
      <path d="m15.1 14.4-1.3-5.1c-.3-1 .9-1.7 1.7-1l5.2 4.2M26.8 12.7l2.4-4.6c.5-1 1.9-.7 2 .4l.2 5.1" fill="#68DDAA" stroke="#68DDAA" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M10.1 24.1c0-7 5.7-12.6 12.6-12.6h5.1c6.1 0 11.1 4.4 12.1 10.2l2.2.7c2.6.8 2.6 4.5 0 5.3l-2.3.7c-1.2 5.5-6.1 9.5-12 9.5h-5.1c-7 0-12.6-5.7-12.6-12.6v-1.2Z" fill="#68DDAA" />
      <path d="M38.9 22.9h3a3.1 3.1 0 0 1 0 6.2h-3" stroke="#68DDAA" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="35.1" cy="20.5" r="1.35" fill="#0B2C20" />
      <path d="M18 37.2v3.4M29.3 37.2v3.4" stroke="#68DDAA" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="23.7" cy="26.1" r="7.5" fill="#F1C56F" stroke="#A97022" strokeWidth=".9" />
      <circle cx="23.7" cy="26.1" r="5.9" stroke="#A97022" strokeOpacity=".45" strokeWidth=".7" />
      <text x="23.7" y="29.35" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="9.6" fontWeight="700" fill="#173A2B">₹</text>
      <circle cx="41" cy="24.8" r=".7" fill="#0B2C20" />
      <circle cx="41" cy="27.4" r=".7" fill="#0B2C20" />
    </svg>
  );
}
