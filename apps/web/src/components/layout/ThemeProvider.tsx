"use client";

import { createContext, useContext } from "react";
import { useTheme } from "@/hooks/use-theme";

const ThemeContext = createContext<ReturnType<typeof useTheme>>({
  isDark: true,
  toggleTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
  );
}

export function useThemeContext() {
  return useContext(ThemeContext);
}
