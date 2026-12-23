/** The if3t mark: a bold "then" arrow on a yellow tile. Same drawing as app/icon.svg. */
export function LogoMark({ className = "logo-mark" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden focusable="false">
      <rect width="100" height="100" rx="22" fill="#ffda00" />
      <path d="M20 40h50M20 60h50" stroke="#18181b" strokeWidth="9" strokeLinecap="round" />
      <path
        d="M60 26l22 24-22 24"
        fill="none"
        stroke="#18181b"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="wordmark-text" role="img" aria-label="if3t">
      <LogoMark />
      <span aria-hidden>if3t</span>
    </span>
  );
}
