import type { Metadata } from "next";
import OwnerClient from "./OwnerClient";

export const metadata: Metadata = {
  title: "Owner settings · Vaishnavi Rich Hotel and Caterings",
  robots: { index: false, follow: false },
};

export default function OwnerPage() {
  return <OwnerClient />;
}
