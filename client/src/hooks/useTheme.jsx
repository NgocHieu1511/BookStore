import { useSyncExternalStore } from "react";
const KEY = "bookstore_theme";
const read = () => { try { return localStorage.getItem(KEY) === "dark"; } catch { return false; } };
let isDark = read();
const listeners = new Set();
const emit = () => {
  document.documentElement.classList.toggle("dark", isDark);
  listeners.forEach((f) => f());
};
emit();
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