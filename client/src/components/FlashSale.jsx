import { useCallback, useEffect, useState } from "react";
import { Zap } from "lucide-react";
import BookCard from "./BookCard";
import useCountdown from "../hooks/useCountdown";
import { getFlashSale } from "../config/flashSaleRequest";

const pad = (n) => String(n).padStart(2, "0");
const isToday = (d) => { const a = new Date(d), b = new Date(); return a.toDateString() === b.toDateString(); };

function Timer({ endAt, onEnd }) {
  const { left, h, m, s } = useCountdown(endAt);
  useEffect(() => { if (left === 0) onEnd(); }, [left, onEnd]);
  return (
    <div role="timer" className="flex items-center gap-gutter-xs rounded-chip bg-primary-container px-gutter-md py-gutter-xs font-num text-mono-md tabular-nums text-on-primary dark:bg-surface-container-lowest dark:text-on-surface">
      <span>{pad(h)} giờ</span><span aria-hidden="true">:</span><span>{pad(m)} phút</span><span aria-hidden="true">:</span><span>{pad(s)} giây</span>
    </div>
  );
}

export default function FlashSale() {
  const [products, setProducts] = useState([]);
  const load = useCallback(async () => {
    try { const res = await getFlashSale(); setProducts(res.metadata || []); }
    catch (e) { console.error("Flash sale:", e); }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (products.length === 0) return null;
  const endAt = products[0].dateEnd;

  return (
    <section id="flash-sale" aria-labelledby="flash-heading"
      className="flex scroll-mt-36 flex-col gap-gutter-xl rounded-panel border border-primary-container bg-primary p-gutter-lg dark:border-outline-variant dark:bg-surface-container-high md:p-gutter-2xl">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md uppercase tracking-widest text-on-primary-container dark:text-secondary">SĂN DEAL GIỜ VÀNG</span>
          <div className="flex items-center gap-gutter-sm">
            <Zap size={26} fill="currentColor" strokeWidth={1.5} className="text-secondary-container dark:text-secondary" />
            <h2 id="flash-heading" className="font-headline text-headline-lg-mobile uppercase text-on-primary dark:text-on-surface md:text-headline-lg">
              {isToday(endAt) ? "Chỉ trong hôm nay" : "Ưu đãi có hạn"}
            </h2>
          </div>
        </div>
        <Timer key={endAt} endAt={endAt} onEnd={load} />
      </div>
      <div className="grid grid-cols-2 items-stretch gap-gutter-md md:grid-cols-3 lg:grid-cols-5">
        {products.slice(0, 10).map((item) => <BookCard key={item._id} dataItem={item} variant="deal" />)}
      </div>
    </section>
  );
}