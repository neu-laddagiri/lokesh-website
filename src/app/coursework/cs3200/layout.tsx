import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates: { canonical: "/coursework/cs3200" },
  title: "CS 3200 | Introduction to Databases | Lokesh Addagiri",
  description:
    "Database design and SQL on MySQL 8, a gene-disease research poster, and Rate Shifts, a six-person study of how ten funds moved around the September 2026 Fed rate hike.",
};

export default function CS3200Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
