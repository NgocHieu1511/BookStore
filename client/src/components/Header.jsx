import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { Avatar, ConfigProvider, Dropdown, message, theme as antdTheme } from "antd";
import { UserOutlined, DownOutlined } from "@ant-design/icons";
import { BookOpen, ChevronDown, Heart, LayoutGrid, Moon, ShoppingBag, Sun, UserRound } from "lucide-react";
import { useStore } from "../hooks/useStore";
import useTheme from "../hooks/useTheme";
import { requestLogout } from "../config/userRequest";
import { listCategory } from "../config/categoryRequest";
import { HOTLINE, FREE_SHIP_FROM } from "../config/siteInfo";
import SearchBox from "./SearchBox";

const pad = (n) => String(n).padStart(2, "0");
const actionBtn = "inline-flex items-center gap-gutter-xs font-label text-label-lg text-on-surface-variant transition-colors duration-150 hover:text-primary";

function Header() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { id: activeCategory } = useParams();
  const { dataUser, cart } = useStore();
  const { isDark, toggle: toggleTheme } = useTheme();
  const [categories, setCategories] = useState([]);
  const [catOpen, setCatOpen] = useState(false);
  const [showAccount, setShowAccount] = useState(false);
  const catRef = useRef(null);
  const accountRef = useRef(null);
  const cartCount = cart?.cart?.products?.length || 0;

  useEffect(() => {
    (async () => {
      try { const res = await listCategory(); setCategories(res.metadata || []); }
      catch (e) { console.error("Error fetching categories:", e); }
    })();
  }, []);

  useEffect(() => {
    const onDown = (e) => {
      if (!catRef.current?.contains(e.target)) setCatOpen(false);
      if (!accountRef.current?.contains(e.target)) setShowAccount(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);
  useEffect(() => { setCatOpen(false); setShowAccount(false); }, [pathname]);

  const handleLogout = async () => {
    try {
      await requestLogout();
      setTimeout(() => window.location.reload(), 1000);
      navigate("/");
    } catch (error) { message.error(error); }
  };
  const userMenuItems = [
    { key: "profile", label: "Thông tin cá nhân", onClick: () => navigate("/info-user") },
    { key: "bookings", label: "Đơn hàng của tôi", onClick: () => navigate("/order") },
    { key: "logout", label: "Đăng xuất", onClick: handleLogout },
  ];

  const navItems = [
    { label: "Sách mới", to: { pathname: "/", hash: "#noi-bat" } },
    { label: "Bán chạy", to: { pathname: "/", hash: "#ban-chay" } },
    { label: "Flash Sale", to: { pathname: "/", hash: "#flash-sale" }, accent: true },
    ...categories.slice(0, 4).map((c) => ({ label: c.nameCategory, to: `/category/${c._id}`, path: `/category/${c._id}` })),
    { label: "Tạp chí sách", to: "/blogs", path: "/blogs" },
  ];
  const isActive = (i) => i.path && (pathname === i.path || (i.path === "/blogs" && pathname.startsWith("/blog")));

  return (
    <>
      {/* Thanh tiện ích */}
      <div className="border-b border-outline-variant bg-surface-container-low font-body dark:bg-surface-container-lowest">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-gutter-sm px-page-margin py-gutter-xs">
          <div className="flex flex-wrap items-center gap-x-gutter-md font-body text-body-sm text-on-surface-variant">
            <span>Hotline: {HOTLINE}</span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="hidden sm:inline">Miễn phí vận chuyển từ {FREE_SHIP_FROM}</span>
            <span aria-hidden="true" className="hidden md:inline">·</span>
            <Link to="/order" className="hidden hover:text-primary md:inline">Tra cứu đơn hàng</Link>
          </div>
          <div className="flex items-center gap-gutter-md">
            <button type="button" onClick={toggleTheme} aria-label="Chuyển giao diện sáng tối" aria-pressed={isDark}
              className="inline-flex items-center gap-gutter-xs rounded-full border border-outline-variant bg-surface-container-lowest px-gutter-sm py-gutter-xs text-on-surface hover:border-primary dark:bg-surface-container-high">
              {isDark ? <Moon size={14} className="text-secondary" /> : <Sun size={14} className="text-secondary" />}
              <span className="font-label text-label-md">{isDark ? "Tối" : "Sáng"}</span>
            </button>
            <span className="font-label text-label-md text-on-surface-variant">VN | EN</span>
          </div>
        </div>
      </div>

      <header className="sticky top-0 z-40 border-b border-outline-variant bg-surface-container-lowest font-body dark:bg-surface-container-low">
        <div className="mx-auto max-w-7xl px-page-margin">
          <div className="flex flex-wrap items-center justify-between gap-gutter-lg py-gutter-md">
            <Link to="/" className="flex shrink-0 items-center gap-gutter-sm">
              <span className="flex h-9 w-9 items-center justify-center rounded-chip bg-primary text-on-primary"><BookOpen size={20} /></span>
              <span className="font-headline text-headline-md text-primary">Bookstore.com</span>
            </Link>

            <div className="hidden max-w-lg flex-1 md:block"><SearchBox /></div>

            <div className="flex shrink-0 items-center gap-gutter-lg">
              {/* Danh mục */}
              <div ref={catRef} className="group relative">
                <button type="button" onClick={() => setCatOpen((v) => !v)} aria-expanded={catOpen} className={actionBtn}>
                  <LayoutGrid size={20} />
                  <span className="hidden lg:inline">Danh mục</span>
                  <ChevronDown size={14} className="hidden transition-transform group-hover:rotate-180 lg:block" />
                </button>
                <div className={`absolute left-1/2 top-full z-50 w-64 -translate-x-1/2 pt-gutter-md transition-all duration-200 ${
                  catOpen ? "visible translate-y-0 opacity-100" : "invisible translate-y-2 opacity-0 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100"}`}>
                  <div className="overflow-hidden rounded-card border border-outline-variant bg-surface-container-lowest shadow-[0_8px_30px_rgba(0,0,0,0.15)] dark:bg-surface-container-high">
                    <h3 className="px-gutter-xl pb-gutter-sm pt-gutter-lg font-label text-label-md uppercase tracking-widest text-on-surface-variant">Danh mục sản phẩm</h3>
                    <ul className="max-h-[380px] space-y-1 overflow-y-auto px-gutter-sm pb-gutter-sm">
                      {categories.length > 0 ? categories.map((c) => (
                        <li key={c._id}>
                          <Link to={`/category/${c._id}`} onClick={() => setCatOpen(false)}
                            className={`block rounded-ctl px-gutter-lg py-gutter-md font-title text-title-md text-on-surface hover:bg-surface-container-low dark:hover:bg-surface-container-highest ${activeCategory === c._id ? "bg-surface-container-low dark:bg-surface-container-highest" : ""}`}>
                            {c.nameCategory}
                          </Link>
                        </li>
                      )) : <li className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface-variant">Chưa có danh mục</li>}
                    </ul>
                  </div>
                </div>
              </div>

              <Link to="/favorite" className={actionBtn}><Heart size={20} /><span className="hidden lg:inline">Yêu thích</span></Link>

              <button type="button" onClick={() => navigate("/cart")} className={`${actionBtn} relative text-on-surface`}>
                <ShoppingBag size={20} className="text-primary" />
                <span className="hidden lg:inline">Giỏ hàng (<span className="tabular-nums">{pad(cartCount)}</span>)</span>
                <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 font-num text-[10px] leading-none text-on-primary lg:hidden">{cartCount}</span>
              </button>

              <div ref={accountRef} className="relative">
                {dataUser ? (
                  <ConfigProvider
                    theme={{
                      algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
                    }}
                  >
                    <Dropdown menu={{ items: userMenuItems }} placement="bottomRight" trigger={["click"]}
                      popupRender={(menu) => (
                        <div className="mt-1 min-w-[200px] overflow-hidden rounded-card border border-outline-variant bg-surface-container-lowest shadow-xl dark:bg-surface-container-high">
                          <div className="border-b border-outline-variant px-gutter-lg py-gutter-md">
                            <p className="font-title text-title-sm text-on-surface">{dataUser.user?.fullName || "Người dùng"}</p>
                            <p className="truncate font-body text-body-sm text-on-surface-variant">{dataUser.user?.email}</p>
                          </div>
                          {menu}
                        </div>
                      )}
                    >
                      <div className="flex cursor-pointer items-center gap-gutter-sm">
                        <Avatar icon={<UserOutlined />} className="flex items-center justify-center bg-primary-container" size="large" src={dataUser?.user?.avatar || undefined} />
                        <div className="hidden lg:block">
                          <span className="font-label text-label-lg text-on-surface">{dataUser.user?.fullName || "Người dùng"}</span>
                          <DownOutlined className="ml-1 text-xs text-on-surface-variant" />
                        </div>
                      </div>
                    </Dropdown>
                  </ConfigProvider>
                ) : (
                  <>
                    <button type="button" onClick={() => setShowAccount((v) => !v)} aria-expanded={showAccount} className={actionBtn}>
                      <UserRound size={20} /><span className="hidden lg:inline">Tài khoản</span>
                    </button>
                    {showAccount && (
                      <div className="absolute right-0 z-50 mt-gutter-sm w-64 rounded-card border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-lg dark:bg-surface-container-high">
                        <div className="flex flex-col gap-gutter-md">
                          <Link to="/login" onClick={() => setShowAccount(false)} className="w-full rounded-full bg-primary py-gutter-sm text-center font-label text-label-lg text-on-primary hover:opacity-90">Đăng nhập</Link>
                          <Link to="/login" onClick={() => setShowAccount(false)} className="w-full rounded-full border border-primary py-gutter-sm text-center font-label text-label-lg text-primary hover:bg-primary hover:text-on-primary">Đăng ký</Link>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
          <div className="pb-gutter-md md:hidden"><SearchBox mobile /></div>
        </div>

        <nav aria-label="Danh mục chính" className="border-t border-outline-variant">
          <div className="no-scrollbar mx-auto flex max-w-7xl items-center gap-gutter-xl overflow-x-auto px-page-margin py-gutter-sm md:justify-center">
            {navItems.map((item) => (
              <Link key={item.label} to={item.to} aria-current={isActive(item) ? "page" : undefined}
                className={`shrink-0 whitespace-nowrap border-b-2 py-0.5 font-label text-label-md uppercase tracking-wide transition-colors ${
                  isActive(item) ? "border-primary text-primary"
                  : item.accent ? "border-transparent text-primary hover:border-primary"
                  : "border-transparent text-on-surface-variant hover:text-primary"}`}>
                {item.label}
              </Link>
            ))}
          </div>
        </nav>
      </header>
    </>
  );
}
export default Header;