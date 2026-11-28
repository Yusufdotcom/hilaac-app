export const ADMIN_THEME_STORAGE_KEY = "hilaac-admin-theme";

export type AdminTheme = "light" | "dark";

export function readStoredAdminTheme(): AdminTheme | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(ADMIN_THEME_STORAGE_KEY);
    if (raw === "light" || raw === "dark") return raw;
  } catch {
    // private mode
  }
  return null;
}

export function writeStoredAdminTheme(theme: AdminTheme) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(ADMIN_THEME_STORAGE_KEY, theme);
  } catch {
    // ignore
  }
}

export function systemPrefersDark(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

/**
 * Cookie mirror of the resolved admin theme so the server can render the shell
 * in the right theme on first paint (localStorage is client-only → light flash).
 */
export const ADMIN_THEME_COOKIE = "hilaac-admin-theme";

export function parseAdminThemeCookie(value: string | undefined | null): AdminTheme | null {
  return value === "light" || value === "dark" ? value : null;
}

export function writeAdminThemeCookie(theme: AdminTheme) {
  if (typeof document === "undefined") return;
  try {
    document.cookie = `${ADMIN_THEME_COOKIE}=${theme}; Path=/; Max-Age=31536000; SameSite=Lax`;
  } catch {
    // ignore
  }
}
