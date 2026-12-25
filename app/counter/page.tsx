import type { Metadata } from "next";
import CounterClient from "./CounterClient";

export const metadata: Metadata = {
  title: "Counter QR · Vaishnavi Rich Hotel and Caterings",
  robots: { index: false, follow: false },
};

export default function CounterPage() {
  return <CounterClient />;
}
