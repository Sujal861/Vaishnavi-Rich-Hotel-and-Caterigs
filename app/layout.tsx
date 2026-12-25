import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Stamp card · Vaishnavi Rich Hotel and Caterings",
  description:
    "Digital stamp card for Vaishnavi Rich Hotel and Caterings, Ballari. Scan at the counter, collect 9 stamps, enjoy FREE rice, sambar and mirchi.",
  applicationName: "Vaishnavi Rich Stamp Card",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b5d2e",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
