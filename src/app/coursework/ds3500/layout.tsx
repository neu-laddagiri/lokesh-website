import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "DS 3500 | Advanced Programming with Data | Lokesh Addagiri",
  description:
    "Software engineering for data work: a command-line pipeline, a FastAPI service, SQLite with a cache, and Vibe Check, a team Spotify genre explorer with 51 tests.",
};

export default function DS3500Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
