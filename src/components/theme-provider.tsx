"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      storageKey="lokeshwebsite-theme"
    >
      {/* framer-motion is not loaded here (it would ship on every page): each component that animates with it sets
          reducedMotion="user" on its own MotionConfig. */}
      {children}
    </NextThemesProvider>
  );
}
