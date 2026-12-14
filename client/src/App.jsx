import { useEffect } from "react";
import "./App.css";
import Header from "./components/Header";
import HomePage from "./components/HomePage";
import Footer from "./components/Footer";
import { setThemeActive } from "./hooks/useTheme";

function App() {
  // Bật dark mode (nếu người dùng đã chọn) chỉ khi đang ở trang Home
  useEffect(() => {
    setThemeActive(true);
    return () => setThemeActive(false);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-surface font-body text-on-surface">
      <Header />
      <HomePage />
      <Footer />
    </div>
  );
}
export default App;