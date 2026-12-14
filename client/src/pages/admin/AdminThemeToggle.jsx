import { Moon, Sun } from "lucide-react";
import useTheme from "../../hooks/useTheme";

function AdminThemeToggle({ className = "" }) {
  const { isDark, toggle } = useTheme();
  const nextMode = isDark ? "sáng" : "tối";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Chuyển sang giao diện ${nextMode}`}
      aria-pressed={isDark}
      title={`Chuyển sang giao diện ${nextMode}`}
      className={`inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 dark:border-outline-variant dark:bg-surface-container-high dark:text-on-surface dark:hover:bg-surface-container-highest ${className}`}
    >
      {isDark ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
      <span>{isDark ? "Chế độ tối" : "Chế độ sáng"}</span>
    </button>
  );
}

export default AdminThemeToggle;
