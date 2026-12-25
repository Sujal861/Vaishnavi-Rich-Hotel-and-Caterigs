import type { Metadata } from "next";
import StampCard from "./StampCard";

export const metadata: Metadata = {
  title: "Stamp card · Vaishnavi Rich Hotel and Caterings",
  description: "Scan at the counter. Collect 9 stamps. Enjoy FREE rice, sambar and mirchi.",
};

export default function StampPage() {
  return <StampCard />;
}
