import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Star } from "lucide-react";
import { listLatestFeedback } from "../config/feedbackRequest";

const avatarTone = [
  "bg-primary-container text-on-primary-container",
  "bg-tertiary-container text-on-tertiary-container",
  "bg-secondary-container text-on-secondary-container",
];

function Stars({ value = 0 }) {
  return (
    <div className="flex text-secondary" aria-label={`${value} trên 5 sao`}>
      {[1, 2, 3, 4, 5].map((s) => (
        <Star key={s} size={14} strokeWidth={0} fill="currentColor" className={s <= value ? "" : "text-outline-variant"} />
      ))}
    </div>
  );
}

function CustomerFeedback() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    (async () => {
      try {
        const res = await listLatestFeedback();
        const list =
          res?.metadata?.feedbacks ||
          res?.metadata ||
          res?.data ||
          [];
        setItems(Array.isArray(list) ? list : []);
      } catch (e) { console.error("Error fetching feedback:", e); }
    })();
  }, []);

  if (items.length === 0) return null;

  return (
    <section aria-labelledby="reviews-heading" className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-xs">
        <span className="font-label text-label-md uppercase tracking-widest text-on-surface-variant">READERS&apos; REVIEWS</span>
        <h2 id="reviews-heading" className="font-headline text-headline-lg-mobile uppercase text-on-surface md:text-headline-lg">Độc giả nói gì về chúng tôi</h2>
      </div>
      <div className="grid grid-cols-1 items-stretch gap-gutter-lg md:grid-cols-3">
        {items.slice(0, 6).map((it, i) => {
          const user = it.userId || {};
          const product = it.productId || {};
          return (
            <article key={it._id} className="flex h-full items-start gap-gutter-md rounded-card border border-outline-variant bg-surface-container-lowest p-gutter-xl dark:bg-surface-container">
              {user.avatar ? (
                <img src={user.avatar} alt={user.fullName} className="h-12 w-12 shrink-0 rounded-full object-cover" />
              ) : (
                <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full font-label text-label-lg ${avatarTone[i % 3]}`}>
                  {(user.fullName || "K").trim().split(/\s+/).slice(-2).map((w) => w[0]).join("").toUpperCase()}
                </span>
              )}
              <div className="flex min-w-0 flex-col gap-gutter-xs">
                <Stars value={it.rating} />
                <p className="line-clamp-4 text-pretty font-body text-body-md text-on-surface">“{it.content}”</p>
                {it.imagesFeedback?.length > 0 && (
                  <div className="flex gap-gutter-sm">
                    {it.imagesFeedback.slice(0, 3).map((img, k) => <img key={k} src={img} alt="" className="h-14 w-14 rounded-chip object-cover" />)}
                  </div>
                )}
                {product._id ? (
                  <Link to={`/product/${product._id}`} className="pt-gutter-xs font-label text-label-md text-on-surface-variant hover:text-primary">
                    Review Sách: {product.nameProduct}
                  </Link>
                ) : (
                  <span className="pt-gutter-xs font-label text-label-md text-on-surface-variant">{user.fullName || "Khách hàng"}</span>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
export default CustomerFeedback;