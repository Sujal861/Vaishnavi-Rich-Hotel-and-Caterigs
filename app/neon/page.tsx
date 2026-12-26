import type { Metadata } from "next";
import NeonClient from "./NeonClient";

export const metadata: Metadata = {
  title: "Neon data · Vaishnavi Rich Hotel and Caterings",
  robots: { index: false, follow: false },
};

export default function NeonPage() {
  return <NeonClient />;
}
