import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates: { canonical: "/coursework/ds3000" },
  title: "DS 3000 | Mathematical Foundations of Artificial Intelligence | Lokesh Addagiri",
  description:
    "Python data science coursework: NumPy, Pandas, and regression from first principles, applied to whether Premier League referees favor the home team across all 380 matches of the 2024-25 season.",
};

export default function DS3000Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
