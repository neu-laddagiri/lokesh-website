import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates: { canonical: "/coursework/cs1210" },
  title: "CS 1210 | Professional Development for Khoury Co-op | Lokesh Addagiri",
  description:
    "Khoury's co-op preparation course: resume, elevator pitch, cover letter, and a mock case interview, run alongside a search that ended in a Verisk co-op offer.",
};

export default function CS1210Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
