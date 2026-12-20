import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates: { canonical: "/coursework/af3116" },
};

export default function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
