"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { useTheme } from "next-themes";
import {
  readStoredAdminTheme,
  systemPrefersDark,
  writeAdminThemeCookie,
  writeStoredAdminTheme,
  type AdminTheme,
} from "@/lib/admin/appearance";

type AdminAppearanceContextValue = {
  theme: AdminTheme;
  toggleTheme: () => void;
  setTheme: (theme: AdminTheme) => void;
};

const AdminAppearanceContext = createContext<AdminAppearanceContextValue | null>(null);

export function AdminAppearanceProvider({
  children,
  initialTheme = null,
}: {
  children: React.ReactNode;
  /** From the theme cookie on the server, so SSR paints the right theme (no light flash). */
  initialTheme?: AdminTheme | null;
}) {
  const [theme, setThemeState] = useState<AdminTheme>(initialTheme ?? "light");
  const { setTheme: setNextTheme } = useTheme();

  useEffect(() => {
    const stored = readStoredAdminTheme();
    setThemeState(stored ?? (systemPrefersDark() ? "dark" : "light"));
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-admin-theme", theme);
    writeAdminThemeCookie(theme);
    // Keep Tailwind `dark:` + next-themes in sync (alerts, dialogs portaled to body).
    root.classList.toggle("dark", theme === "dark");
    setNextTheme(theme);
    return () => {
      root.removeAttribute("data-admin-theme");
      root.classList.remove("dark");
    };
  }, [theme, setNextTheme]);

  function setTheme(next: AdminTheme) {
    setThemeState(next);
    writeStoredAdminTheme(next);
  }

  function toggleTheme() {
    setTheme(theme === "dark" ? "light" : "dark");
  }

  return (
    <AdminAppearanceContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </AdminAppearanceContext.Provider>
  );
}

export function useAdminAppearance() {
  const ctx = useContext(AdminAppearanceContext);
  if (!ctx) {
    throw new Error("useAdminAppearance must be used within AdminAppearanceProvider");
  }
  return ctx;
}
