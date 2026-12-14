import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ShoppingCart, Trophy } from "lucide-react";
import { getBestSeller } from "../config/productRequest";
import { listCategory } from "../config/categoryRequest";
import { getEffectiveDiscount } from "../utils/price";
import useAddToCart from "../hooks/useAddToCart";

const money = (n) => `${Number(n || 0).toLocaleString("vi-VN")} ₫`;
const badge = [
  "bg-secondary text-on-secondary",
  "bg-inverse-surface text-inverse-on-surface",
  "bg-tertiary text-on-tertiary",
  "bg-surface-container-highest text-on-surface",
  "bg-surface-container-highest text-on-surface",
];

function WeeklyBestSeller() {
  const addToCart = useAddToCart();
  const [categories, setCategories] = useState([]);
  const [selected, setSelected] = useState("");
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try { const r = await listCategory(); setCategories(r.metadata || []); } catch (e) { console.error(e); }
    })();
  }, []);

  useEffect(() => {
    let ignore = false;
    (async () => {
      try { const r = await getBestSeller(selected); if (!ignore) setProducts(r.metadata || []); }
      catch (e) { console.error(e); if (!ignore) setProducts([]); }
      finally { if (!ignore) setLoading(false); }
    })();
    return () => { ignore = true; };
  }, [selected]);

  return (
    <section id="ban-chay" aria-labelledby="bestseller-heading" className="flex scroll-mt-36 flex-col gap-gutter-xl">
      <div className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md uppercase tracking-widest text-on-surface-variant">BẢNG XẾP HẠNG BÁN CHẠY</span>
          <div className="flex items-center gap-gutter-sm">
            <Trophy size={26} className="text-secondary" />
            <h2 id="bestseller-heading" className="font-headline text-headline-lg-mobile uppercase text-on-surface md:text-headline-lg">Top 5 sách bán chạy nhất</h2>
          </div>
        </div>
        <div role="tablist" className="flex flex-wrap items-center gap-gutter-sm">
          {[{ _id: "", nameCategory: "Tất cả" }, ...categories].map((c) => (
            <button key={c._id || "all"} role="tab" aria-selected={selected === c._id} onClick={() => setSelected(c._id)}
              className={`rounded-full px-gutter-md py-gutter-xs font-label text-label-md transition-colors ${
                selected === c._id ? "bg-primary text-on-primary"
                : "border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:border-primary dark:bg-surface-container"}`}>
              {c.nameCategory}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 items-stretch gap-gutter-md md:grid-cols-3 lg:grid-cols-5">
        {products.map((p, i) => {
          const discount = getEffectiveDiscount(p);
          const original = Number(p.priceProduct || 0);
          const price = discount > 0 ? Math.round(original * (1 - discount / 100)) : original;
          const cover = p.imagesProduct?.[0] || p.imagesProduct?.[0];
          const out = p.stockProduct <= 0;
          return (
            <article key={p._id} className="flex h-full flex-col justify-between gap-gutter-md rounded-ctl border border-outline-variant bg-surface-container-lowest p-gutter-md dark:bg-surface-container">
              <div className="flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between">
                  <span className={`font-display text-headline-md tabular-nums ${i === 0 ? "text-secondary" : "text-on-surface-variant"}`}>{String(i + 1).padStart(2, "0")}</span>
                  <span className={`rounded-chip px-gutter-sm py-gutter-xs font-num text-label-md tabular-nums ${badge[i] || badge[4]}`}>TOP {i + 1}</span>
                </div>
                <Link to={`/product/${p._id}`} className="block aspect-[3/4] overflow-hidden rounded-chip bg-surface-container-low dark:bg-surface-container-high">
                  {cover ? <img src={cover} alt={p.nameProduct} loading="lazy" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-5xl text-outline-variant">📚</div>}
                </Link>
                <div className="flex flex-col gap-gutter-xs">
                  <h3 className="line-clamp-2 min-h-10 font-title text-title-sm text-on-surface"><Link to={`/product/${p._id}`} className="hover:text-primary">{p.nameProduct}</Link></h3>
                  <span className="line-clamp-1 min-h-[18px] font-body text-body-sm text-on-surface-variant">{p.metadata?.author || "\u00A0"}</span>
                </div>
              </div>
              <div className="flex flex-col gap-gutter-sm">
                <div className="flex flex-wrap items-baseline gap-x-gutter-sm">
                  <span className="font-num text-mono-md tabular-nums text-primary">{money(price)}</span>
                  {discount > 0 && <span className="font-body text-body-sm tabular-nums text-on-surface-variant line-through">{money(original)}</span>}
                </div>
                <span className="font-body text-body-sm tabular-nums text-on-surface-variant">Đã bán {(p.sold || 0).toLocaleString("vi-VN")}</span>
                <button type="button" disabled={out} onClick={() => addToCart(p)}
                  className="inline-flex w-full items-center justify-center gap-gutter-xs rounded-full border border-outline-variant bg-surface-container-low py-gutter-xs font-label text-label-md text-on-surface transition-colors hover:border-primary hover:bg-primary hover:text-on-primary disabled:cursor-not-allowed disabled:opacity-50 dark:bg-surface-container-high">
                  <ShoppingCart size={14} />{out ? "Hết hàng" : "Thêm vào giỏ"}
                </button>
              </div>
            </article>
          );
        })}
        {!loading && products.length === 0 && (
          <div className="col-span-full py-gutter-2xl text-center font-body text-body-md text-on-surface-variant">Chưa có sản phẩm trong danh mục này.</div>
        )}
      </div>
    </section>
  );
}
export default WeeklyBestSeller;