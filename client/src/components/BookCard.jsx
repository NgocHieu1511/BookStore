import { Link } from "react-router-dom";
import { ShoppingCart, Star } from "lucide-react";
import { getEffectiveDiscount } from "../utils/price";
import useAddToCart from "../hooks/useAddToCart";

const excerpt = (html = "", max = 110) => {
  let t = String(html).replace(/<[^>]*>/g, " ");
  for (let i = 0; i < 3; i += 1) {
    const decoded = new DOMParser().parseFromString(t, "text/html").body.textContent || "";
    if (decoded === t) break;
    t = decoded;
  }
  t = t.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max)}…` : t;
};
const money = (n) => `${Number(n || 0).toLocaleString("vi-VN")} ₫`;

function Rating({ value }) {
  if (!value) return null;
  return (
    <span className="inline-flex items-center gap-0.5 font-label text-label-md tabular-nums text-secondary">
      {Number(value).toFixed(1)}
      <Star size={13} fill="currentColor" strokeWidth={0} aria-hidden="true" />
    </span>
  );
}

// variant "deal" = thẻ Flash Sale, "featured" = thẻ Tác phẩm nổi bật
function BookCard({ dataItem, variant = "featured" }) {
  const addToCart = useAddToCart();
  const discount = getEffectiveDiscount(dataItem);
  const oldPrice = Number(dataItem?.priceProduct || 0);
  const price = discount > 0 ? Math.round(oldPrice * (1 - discount / 100)) : oldPrice;
  const cover = dataItem?.imagesProduct?.[0] || dataItem?.imagesProduct?.[0];
  const author = dataItem?.metadata?.author;
  const outOfStock = Number(dataItem?.stockProduct) <= 0;
  const sold = Number(dataItem?.countBuy) || 0;
  const link = `/product/${dataItem?._id}`;

  return (
    <article className="flex h-full flex-col justify-between gap-gutter-md rounded-ctl border border-outline-variant bg-surface-container-lowest p-gutter-md dark:bg-surface-container">
      <div className="flex flex-col gap-gutter-sm">
        {variant === "deal" && (
          <div className="flex min-h-6 items-center justify-between">
            {discount > 0 ? (
              <span className="rounded-full bg-primary px-gutter-sm py-gutter-xs font-num text-label-md tabular-nums text-on-primary">-{discount}%</span>
            ) : <span />}
            <Rating value={dataItem?.rating} />
          </div>
        )}

        <Link to={link} className="block aspect-[3/4] overflow-hidden rounded-chip bg-surface-container-low dark:bg-surface-container-high">
          {cover ? (
            <img src={cover} alt={dataItem?.nameProduct || "Sách"} loading="lazy"
              className="h-full w-full object-cover transition-transform duration-200 hover:scale-105" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-5xl text-outline-variant">📚</div>
          )}
        </Link>

        <div className="flex flex-col gap-gutter-xs">
          <h3 className="line-clamp-2 min-h-10 font-title text-title-sm text-on-surface">
            <Link to={link} className="hover:text-primary">{dataItem?.nameProduct}</Link>
          </h3>
          {variant === "deal" ? (
            <span className="line-clamp-1 min-h-[18px] font-body text-body-sm text-on-surface-variant">{author || "\u00A0"}</span>
          ) : (
            <div className="flex items-center gap-gutter-xs font-body text-body-sm text-on-surface-variant">
              {dataItem?.rating > 0 ? (<><Rating value={dataItem.rating} /><span>({dataItem.totalReviews || 0} đánh giá)</span></>) : (<span>{author || "Chưa có đánh giá"}</span>)}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-gutter-sm">
        <div className="flex flex-wrap items-baseline gap-x-gutter-sm">
          <span className="font-num text-mono-md tabular-nums text-primary">{money(price)}</span>
          {discount > 0 && <span className="font-body text-body-sm tabular-nums text-on-surface-variant line-through">{money(oldPrice)}</span>}
        </div>

        {variant === "featured" && (
          <p className="line-clamp-2 min-h-9 font-body text-body-sm text-on-surface-variant">{excerpt(dataItem?.descriptionProduct)}</p>
        )}

        {variant === "deal" && (
          <div className="flex flex-col gap-gutter-xs">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container dark:bg-surface-container-highest">
              <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min((sold / 500) * 100, 100)}%` }} />
            </div>
            <span className="font-body text-body-sm tabular-nums text-on-surface-variant">Đã bán {sold.toLocaleString("vi-VN")}</span>
          </div>
        )}

        {variant === "deal" ? (
          <button type="button" disabled={outOfStock} onClick={() => addToCart(dataItem, { redirectToCart: true })}
            className="w-full rounded-full bg-primary py-gutter-xs font-label text-label-md text-on-primary transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">
            {outOfStock ? "Hết hàng" : "Mua ngay"}
          </button>
        ) : (
          <button type="button" disabled={outOfStock} onClick={() => addToCart(dataItem)}
            className="inline-flex w-full items-center justify-center gap-gutter-xs rounded-full border border-outline-variant bg-surface-container-low py-gutter-xs font-label text-label-md text-on-surface transition-colors hover:border-primary hover:bg-primary hover:text-on-primary disabled:cursor-not-allowed disabled:opacity-50 dark:bg-surface-container-high">
            <ShoppingCart size={14} aria-hidden="true" />
            {outOfStock ? "Hết hàng" : "Thêm vào giỏ"}
          </button>
        )}
      </div>
    </article>
  );
}
export default BookCard;