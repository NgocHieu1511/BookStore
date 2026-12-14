import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import useDebounce from "../hooks/useDebounce";
import { searchProducts } from "../config/productRequest";
import { getEffectiveDiscount } from "../utils/price";
import Highlight from "./Highlight";

function SearchBox({ mobile = false }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [keyword, setKeyword] = useState(params.get("q") || "");
  const [hits, setHits] = useState([]);
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);
  const debounced = useDebounce(keyword.trim(), 300);

  useEffect(() => {
    if (debounced.length < 2) {
      setHits([]);
      return;
    }
    const controller = new AbortController(); // hủy request cũ, tránh kết quả về sai thứ tự
    searchProducts({ q: debounced, limit: 6 }, controller.signal)
      .then((res) => {
        setHits(res.metadata?.hits || []);
        setOpen(true);
      })
      .catch((err) => {
        if (err.code !== "ERR_CANCELED") console.error(err);
      });
    return () => controller.abort();
  }, [debounced]);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (!boxRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const submit = (e) => {
    e.preventDefault();
    const q = keyword.trim();
    if (!q) return;
    setOpen(false);
    navigate(`/search?q=${encodeURIComponent(q)}`);
  };

  const showDropdown = open && debounced.length >= 2 && hits.length > 0;

 return (
  <div ref={boxRef} className="relative w-full font-body">
    <form role="search" onSubmit={submit}
      className="flex w-full items-center rounded-full border border-outline-variant bg-surface-container-low px-gutter-md py-1 transition-colors focus-within:border-primary dark:bg-surface-container">
      <input type="search" value={keyword} onChange={(e) => setKeyword(e.target.value)} onFocus={() => setOpen(true)}
        aria-label="Tìm cuốn sách tiếp theo của bạn"
        placeholder={mobile ? "Tìm sách, tác giả, thể loại..." : "Tìm cuốn sách tiếp theo của bạn... (tác giả, thể loại...)"}
        className="min-w-0 flex-1 border-none bg-transparent px-gutter-sm py-gutter-xs font-body text-body-md text-on-surface outline-none placeholder:text-on-surface-variant" />
      <button type="submit" aria-label="Tìm kiếm"
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary hover:opacity-90">
        <Search size={16} strokeWidth={2.5} aria-hidden="true" />
      </button>
    </form>

    {showDropdown && (
      <div className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-card border border-outline-variant bg-surface-container-lowest shadow-lg dark:bg-surface-container-high">
        {hits.map((item) => {
          const author = item.author || item.metadata?.author || item.authorProduct;
          const sourcePrice = Number(item.priceProduct);
          const fallbackPrice = Number.isFinite(sourcePrice)
            ? Math.round(sourcePrice * (1 - getEffectiveDiscount(item) / 100))
            : null;
          const price = item.finalPrice ?? fallbackPrice;

          return (
            <Link key={item._id} to={`/product/${item._id}`} onClick={() => setOpen(false)}
              className="flex items-center gap-gutter-md px-gutter-md py-gutter-sm hover:bg-surface-container-low dark:hover:bg-surface-container-highest">
              <img src={item.imagesProduct?.[1] || item.imagesProduct?.[0]} alt="" className="h-14 w-10 rounded-chip object-cover" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-title text-title-sm text-on-surface"><Highlight text={item._formatted?.nameProduct ?? item.nameProduct} /></p>
                {author && <p className="truncate font-body text-body-sm text-on-surface-variant"><Highlight text={item._formatted?.author || author} /></p>}
              </div>
              <span className="shrink-0 font-num text-mono-md tabular-nums text-primary">
                {price == null ? "Chưa có giá" : `${Number(price).toLocaleString("vi-VN")}đ`}
              </span>
            </Link>
          );
        })}
        <button onClick={submit}
          className="w-full border-t border-outline-variant px-gutter-md py-gutter-sm text-center font-label text-label-lg text-primary hover:bg-surface-container-low dark:hover:bg-surface-container-highest">
          Xem tất cả kết quả cho “{keyword.trim()}”
        </button>
      </div>
    )}
  </div>
);
}

export default SearchBox;