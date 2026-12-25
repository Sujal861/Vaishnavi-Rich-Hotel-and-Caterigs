/**
 * Light version of the pasted StampingPress: a hand stamp press drawn as one
 * small SVG (no WebGL, no library), so it stays fast on cheap phones.
 * The parent adds `.vr-press--go` to slam the head down when a stamp lands.
 */
export default function StampingPress({ stamps, size = 9 }: { stamps: number; size?: number }) {
  const slots = 9;
  const filled = size > 0 ? Math.round((Math.min(stamps, size) / size) * slots) : 0;
  const step = 160 / (slots - 1);

  return (
    <svg viewBox="0 0 480 204" role="presentation" focusable="false" aria-hidden="true">
      {/* Counter base */}
      <rect x="36" y="184" width="408" height="12" rx="2" fill="var(--ink)" />
      <rect
        x="36"
        y="168"
        width="408"
        height="16"
        rx="2"
        fill="var(--paper-light)"
        stroke="var(--ink)"
        strokeWidth="1.5"
      />

      {/* The stamp card sitting on the base */}
      <rect
        x="150"
        y="150"
        width="180"
        height="18"
        rx="2"
        fill="var(--paper)"
        stroke="var(--line-strong)"
        strokeWidth="1.5"
      />
      {Array.from({ length: slots }, (_, i) => {
        const on = i < filled;
        return (
          <circle
            key={i}
            cx={160 + i * step * 0.9}
            cy={159}
            r="4.2"
            fill={on ? "var(--accent)" : "var(--paper)"}
            stroke={on ? "var(--accent)" : "var(--line-strong)"}
            strokeWidth="1.2"
          />
        );
      })}

      {/* Frame */}
      <rect x="86" y="66" width="12" height="102" fill="var(--ink)" />
      <rect x="382" y="66" width="12" height="102" fill="var(--ink)" />
      <rect x="64" y="50" width="352" height="18" rx="2" fill="var(--ink)" />

      {/* Lever */}
      <path d="M392 44 L452 20" stroke="var(--ink)" strokeWidth="7" strokeLinecap="round" />
      <circle cx="455" cy="19" r="12" fill="var(--accent)" stroke="var(--ink)" strokeWidth="3" />

      {/* Plunger and stamp head, raised by default */}
      <g className="vr-press-head">
        <rect x="228" y="68" width="24" height="34" fill="var(--ink)" />
        <rect x="190" y="98" width="100" height="28" rx="2" fill="var(--ink)" />
        <rect x="182" y="126" width="116" height="16" rx="2" fill="var(--accent)" />
        <rect x="182" y="139" width="116" height="4" fill="var(--accent-deep)" />
      </g>
    </svg>
  );
}
