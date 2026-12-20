import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates: { canonical: "/coursework/mg4057" },
};

export default function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
