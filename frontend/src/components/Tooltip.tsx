interface TooltipProps {
  text: string;
}

function InfoIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 10v6M12 7h.01" strokeLinecap="round" />
    </svg>
  );
}

export function Tooltip({ text }: TooltipProps) {
  return (
    <span className="tooltip-wrap">
      <button type="button" className="tooltip-trigger" aria-label={text}>
        <InfoIcon />
      </button>
      <span className="tooltip-bubble" role="tooltip">
        {text}
      </span>
    </span>
  );
}
