import "./App.css";
import Header from "./components/Header";
import HomePage from "./components/HomePage";
import Footer from "./components/Footer";

function App() {
  return (
    <div className="flex min-h-screen flex-col bg-surface font-body text-on-surface">
      <Header />
      <HomePage />
      <Footer />
    </div>
  );
}
export default App;