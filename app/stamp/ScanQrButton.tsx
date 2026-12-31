"use client";

import { useState } from "react";
import "./scan-qr.css";

/** QR icon (same shapes as lucide-react "qr-code"), inline so no icon package is needed. */
export function QrIcon({
  size = 16,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect width="5" height="5" x="3" y="3" rx="1" />
      <rect width="5" height="5" x="16" y="3" rx="1" />
      <rect width="5" height="5" x="3" y="16" rx="1" />
      <path d="M21 16h-3a2 2 0 0 0-2 2v3" />
      <path d="M21 21v.01" />
      <path d="M12 7v3a2 2 0 0 1-2 2H7" />
      <path d="M3 12h.01" />
      <path d="M12 3h.01" />
      <path d="M12 16v.01" />
      <path d="M16 12h1" />
      <path d="M21 12v.01" />
      <path d="M12 21v-1" />
    </svg>
  );
}

/**
 * Split "Scan QR" button, same design as Ruixen UI NeoQRbutton-2:
 * a main button joined to a QR icon button, with a glassy QR popover on hover
 * (or on tap of the icon on phones).
 */
export default function ScanQrButton({
  label,
  onScan,
  disabled = false,
}: {
  label: string;
  onScan: () => void;
  disabled?: boolean;
}) {
  const [showPopover, setShowPopover] = useState(false);

  return (
    <div
      className="vr-qrbtn"
      onMouseEnter={() => setShowPopover(true)}
      onMouseLeave={() => setShowPopover(false)}
    >
      <button
        type="button"
        className="vr-qrbtn__main"
        onClick={onScan}
        disabled={disabled}
      >
        {label}
      </button>
      <button
        type="button"
        className="vr-qrbtn__icon"
        aria-label="QR code"
        onClick={() => setShowPopover((value) => !value)}
      >
        <QrIcon size={16} />
      </button>
      <div
        className={`vr-qrbtn__pop${showPopover ? " is-open" : ""}`}
        aria-hidden="true"
      >
        <QrIcon size={96} className="vr-qrbtn__big" />
      </div>
    </div>
  );
}
