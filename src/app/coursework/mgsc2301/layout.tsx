import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates: { canonical: "/coursework/mgsc2301" },
};

export default function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
