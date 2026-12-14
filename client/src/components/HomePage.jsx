import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { BadgeCheck, Gift, Headset, RefreshCw, Zap, BookOpen } from "lucide-react";
import { listCategory } from "../config/categoryRequest";
import { listProducts } from "../config/productRequest";
import Banner from "./Banner";
import BookCard from "./BookCard";
import FlashSale from "./FlashSale";
import WeeklyBestSeller from "./WeeklyBestSeller";
import CustomerFeedback from "./CustomerFeedback";
import LatestBlogs from "./LatestBlogs";
import { listLatestFeedback } from "../config/feedbackRequest";

const trust = [
  { icon: Zap, text: "Giao hỏa tốc trong ngày" },
  { icon: BadgeCheck, text: "Cam kết sách thật 100%" },
  { icon: RefreshCw, text: "Đổi trả trong 15 ngày" },
  { icon: Headset, text: "Hỗ trợ độc giả 24/7" },
  { icon: Gift, text: "Quà tặng cho mọi đơn hàng" },
];
const catIdOf = (p) => p.categoryProduct?._id || p.categoryProduct;
const tabOn = "bg-primary text-on-primary";
const tabOff = "border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:border-primary dark:bg-surface-container";

function HomePage() {
  const { hash, key } = useLocation();
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("all");
  const [feedbackSummary, setFeedbackSummary] = useState({
    averageRating: 0,
    totalReviews: 0,
    recentUsers: [],
  });

  useEffect(() => {
    (async () => {
      try { const r = await listCategory(); setCategories(r.metadata || []); } catch (e) { console.error(e); }
    })();
    (async () => {
      try { const r = await listProducts(); setProducts(r.metadata || []); }
      catch (e) { console.error(e); }
      finally { setLoading(false); }
    })();
    (async () => {
      try {
        const r = await listLatestFeedback();
        const feedbacks = r?.metadata?.feedbacks || [];
        const recentUsers = Array.from(
          new Map(
            feedbacks
              .filter((item) => item.userId)
              .map((item) => [item.userId._id || item.userId.fullName, item.userId])
          ).values()
        ).slice(0, 3);
        setFeedbackSummary({
          averageRating: r?.metadata?.averageRating || 0,
          totalReviews: r?.metadata?.totalReviews || 0,
          recentUsers,
        });
      } catch (e) { console.error(e); }
    })();
  }, []);

  // Cuộn tới mục neo (#noi-bat, #ban-chay, #flash-sale...) kể cả khi tới từ trang khác
  useEffect(() => {
    if (!hash) return;
    const id = decodeURIComponent(hash.slice(1));
    let tries = 0, timer;
    const go = () => {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      else if (tries++ < 15) timer = setTimeout(go, 200);
    };
    go();
    return () => clearTimeout(timer);
  }, [hash, key]);

  const heroCovers = useMemo(
    () => [...products].filter((p) => p.imagesProduct?.length).sort((a, b) => (b.countBuy || 0) - (a.countBuy || 0)).slice(0, 3),
    [products],
  );
  const counts = useMemo(() => {
    const m = {};
    products.forEach((p) => { const id = catIdOf(p); m[id] = (m[id] || 0) + 1; });
    return m;
  }, [products]);
  const tabs = [{ id: "all", label: "Tất cả" }, ...categories.slice(0, 4).map((c) => ({ id: c._id, label: c.nameCategory }))];
  const featured = useMemo(
    () => products.filter((p) => tab === "all" || catIdOf(p) === tab).slice(0, 10),
    [products, tab],
  );

  return (
    <main className="flex-1">
      <Banner covers={heroCovers} feedbackSummary={feedbackSummary} />

      {/* Cam kết */}
      <section aria-label="Cam kết Bookstore.com" className="border-b border-outline-variant bg-surface-container-lowest dark:bg-surface-container-low">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-gutter-md px-page-margin py-gutter-lg md:grid-cols-5">
          {trust.map(({ icon: Icon, text }, i) => (
            <div key={text} className={`flex items-center justify-center gap-gutter-sm text-on-surface-variant ${i === 4 ? "col-span-2 md:col-span-1" : ""}`}>
              <Icon size={18} className="text-primary" aria-hidden="true" />
              <span className="font-label text-label-md">{text}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="mx-auto flex max-w-7xl flex-col gap-section px-page-margin py-section">
        {/* Chủ đề */}
        {categories.length > 0 && (
          <section id="chu-de" aria-labelledby="topic-heading" className="flex scroll-mt-36 flex-col gap-gutter-xl">
            <div className="flex flex-col items-center gap-gutter-xs text-center">
              <span className="font-label text-label-md uppercase tracking-widest text-on-surface-variant">DANH MỤC TUYỂN CHỌN</span>
              <h2 id="topic-heading" className="font-headline text-headline-lg-mobile text-on-surface md:text-headline-lg">Khám Phá Theo Chủ Đề</h2>
              <p className="font-body text-body-md text-on-surface-variant">Tìm kiếm tri thức theo sở thích của bạn</p>
            </div>
            <div className="grid grid-cols-1 gap-gutter-lg sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((c) => (
                <Link key={c._id} to={`/category/${c._id}`}
                  className="flex items-center justify-between gap-gutter-md rounded-card border border-outline-variant bg-surface-container-low p-gutter-xl transition-colors hover:border-primary dark:bg-surface-container">
                  <div className="flex flex-col gap-gutter-xs">
                    <h3 className="font-headline text-headline-md text-on-surface">{c.nameCategory}</h3>
                    <span className="font-body text-body-sm text-on-surface-variant">{(counts[c._id] || 0).toLocaleString("vi-VN")} đầu sách</span>
                  </div>
                  <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-card bg-surface-container-lowest text-primary dark:bg-surface-container-high">
                    {c.imageCategory ? <img src={c.imageCategory} alt="" className="h-full w-full object-cover" /> : <BookOpen size={28} />}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <FlashSale />

        {/* Nổi bật */}
        <section id="noi-bat" aria-labelledby="featured-heading" className="flex scroll-mt-36 flex-col gap-gutter-xl">
          <div className="flex flex-wrap items-end justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md uppercase tracking-widest text-on-surface-variant">SẢN PHẨM NỔI BẬT</span>
              <h2 id="featured-heading" className="font-headline text-headline-lg-mobile uppercase text-on-surface md:text-headline-lg">Tác phẩm đáng đọc nhất tuần</h2>
            </div>
            <div role="tablist" aria-label="Lọc tác phẩm nổi bật" className="flex flex-wrap items-center gap-gutter-sm">
              {tabs.map((t) => (
                <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
                  className={`rounded-full px-gutter-md py-gutter-xs font-label text-label-md transition-colors ${tab === t.id ? tabOn : tabOff}`}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 gap-gutter-md lg:grid-cols-5">
              {Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-80 animate-pulse rounded-ctl bg-surface-container" />)}
            </div>
          ) : featured.length > 0 ? (
            <div className="grid grid-cols-2 items-stretch gap-gutter-md sm:grid-cols-3 lg:grid-cols-5">
              {featured.map((item) => <BookCard key={item._id} dataItem={item} variant="featured" />)}
            </div>
          ) : (
            <p className="py-gutter-2xl text-center font-body text-body-md text-on-surface-variant">Chưa có sách trong mục này.</p>
          )}
        </section>

        <WeeklyBestSeller />
        <CustomerFeedback />
        <LatestBlogs />
      </div>
    </main>
  );
}
export default HomePage;