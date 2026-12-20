import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates: { canonical: "/coursework/econ1115" },
  title: "ECON 1115 | Principles of Macroeconomics | Lokesh Addagiri",
  description:
    "Macroeconomics coursework covering GDP, inflation, fiscal and monetary policy, international trade, and a partnered Malaysia savings and investment analysis built on IMF World Economic Outlook data.",
};

export default function ECON1115Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
