import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "INTB 1203 | International Business and Global Social Responsibility | Lokesh Addagiri",
  description:
    "International business coursework on trade, foreign investment, culture, and ethics, featuring a seven-person plan for Costco to enter Chile and a team ethics debate.",
};

export default function INTB1203Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
