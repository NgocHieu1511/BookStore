import { useSyncExternalStore } from "react";
const KEY = "bookstore_theme";
const read = () => { try { return localStorage.getItem(KEY) === "dark"; } catch { return false; } };
let isDark = read(), active = false;
const listeners = new Set();
const emit = () => {
  document.documentElement.classList.toggle("dark", active && isDark);
  listeners.forEach((f) => f());
};
export const setThemeActive = (v) => { active = v; emit(); };
export const toggleTheme = () => {
  isDark = !isDark;
  try { localStorage.setItem(KEY, isDark ? "dark" : "light"); } catch { /* bỏ qua */ }
  emit();
};
const subscribe = (f) => { listeners.add(f); return () => listeners.delete(f); };
export default function useTheme() {
  const dark = useSyncExternalStore(subscribe, () => isDark);
  return { isDark: dark, toggle: toggleTheme };
}