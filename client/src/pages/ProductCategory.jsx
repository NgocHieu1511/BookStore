
import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ChevronRight, PackageOpen, RotateCcw, SlidersHorizontal } from "lucide-react";

import Header from "../components/Header";
import Footer from "../components/Footer";
import ProductCard from "../components/ProductCard";
import PaginationPage from "../components/Pagination/Pagination";
import { getProductsByCategory } from "../config/productRequest";
import { listCategory } from "../config/categoryRequest";

// Số sản phẩm mỗi trang
const PAGE_SIZE = 20;

// Các lựa chọn sắp xếp
const SORT_OPTIONS = [
  { value: "newest", label: "Mới nhất" },
  { value: "bestseller", label: "Bán chạy" },
  { value: "price-asc", label: "Giá thấp → cao" },
  { value: "price-desc", label: "Giá cao → thấp" },
];

// Các lựa chọn lọc giá
const PRICE_OPTIONS = [
  { value: "under-100", label: "Dưới 100.000 ₫" },
  { value: "100-250", label: "100.000 ₫ – 250.000 ₫" },
  { value: "over-250", label: "Trên 250.000 ₫" },
];

// Hàm sắp xếp sản phẩm
function sortProducts(list, sort) {
  const arr = [...list];

  switch (sort) {
    case "price-asc":
      return arr.sort(
        (a, b) => Number(a.priceProduct) - Number(b.priceProduct)
      );

    case "price-desc":
      return arr.sort(
        (a, b) => Number(b.priceProduct) - Number(a.priceProduct)
      );

    case "bestseller":
      return arr.sort(
        (a, b) => (b.countBuy || 0) - (a.countBuy || 0)
      );

    default:
      return arr.sort(
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
      );
  }
}

function ProductCategory() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  // State bộ lọc nhanh
  const [priceFilter, setPriceFilter] = useState("");
  const [onlyDiscount, setOnlyDiscount] = useState(false);
  const [freeShipping, setFreeShipping] = useState(false);

  // Lấy thông tin từ URL
  const sort = searchParams.get("sort") || "newest";
  const page = parseInt(searchParams.get("page"), 10) || 1;

  // ==============================
  // LẤY DANH SÁCH DANH MỤC
  // ==============================
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const res = await listCategory();
        setCategories(res.metadata || []);
      } catch (error) {
        console.error("Error fetching categories:", error);
      }
    };

    fetchCategories();
  }, []);

  // ==============================
  // LẤY SẢN PHẨM THEO DANH MỤC
  // ==============================
  useEffect(() => {
    let ignore = false;

    const fetchProducts = async () => {
      setLoading(true);

      try {
        const res = await getProductsByCategory(id);

        if (!ignore) {
          setProducts(res.metadata || []);
        }
      } catch (error) {
        console.error("Error fetching products:", error);

        if (!ignore) {
          setProducts([]);
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    fetchProducts();

    return () => {
      ignore = true;
    };
  }, [id]);

  // Reset bộ lọc khi chuyển danh mục
  useEffect(() => {
    setPriceFilter("");
    setOnlyDiscount(false);
    setFreeShipping(false);
  }, [id]);

  // Cuộn lên đầu khi đổi danh mục hoặc trang
  useEffect(() => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }, [id, page]);

  // ==============================
  // LỌC SẢN PHẨM
  // ==============================
  const filteredProducts = useMemo(() => {
    let result = [...products];

    // Lọc theo khoảng giá
    if (priceFilter === "under-100") {
      result = result.filter(
        (item) => Number(item.priceProduct) < 100000
      );
    } else if (priceFilter === "100-250") {
      result = result.filter(
        (item) =>
          Number(item.priceProduct) >= 100000 &&
          Number(item.priceProduct) <= 250000
      );
    } else if (priceFilter === "over-250") {
      result = result.filter(
        (item) => Number(item.priceProduct) > 250000
      );
    }

    // Lọc sản phẩm đang giảm giá
    if (onlyDiscount) {
      result = result.filter(
        (item) => Number(item.discountProduct) > 0
      );
    }

    // Lọc sản phẩm miễn phí vận chuyển
    if (freeShipping) {
      result = result.filter(
        (item) => item.freeShipping === true
      );
    }

    return result;
  }, [products, priceFilter, onlyDiscount, freeShipping]);

  // ==============================
  // SẮP XẾP SẢN PHẨM
  // ==============================
  const sortedProducts = useMemo(
    () => sortProducts(filteredProducts, sort),
    [filteredProducts, sort]
  );

  // ==============================
  // PHÂN TRANG
  // ==============================
  const totalPages = Math.ceil(
    sortedProducts.length / PAGE_SIZE
  );

  const currentPage = Math.min(
    page,
    Math.max(totalPages, 1)
  );

  const pagedProducts = sortedProducts.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  // Danh mục hiện tại
  const currentCategory = categories.find(
    (c) => c._id === id
  );

  // ==============================
  // XỬ LÝ SẮP XẾP
  // ==============================
  const handleSort = (value) => {
    setSearchParams({
      sort: value,
      page: "1",
    });
  };

  // ==============================
  // ĐẶT LẠI BỘ LỌC
  // ==============================
  const resetFilters = () => {
    setPriceFilter("");
    setOnlyDiscount(false);
    setFreeShipping(false);
    setSearchParams({
      sort,
      page: "1",
    });
  };

  return (
    <div className="min-h-screen bg-[#FFF8F6] text-[#302522]">
      <Header />

      <main className="mx-auto w-full max-w-[1280px] px-3 py-6 md:px-6 lg:px-8">

        {/* ================= BREADCRUMB ================= */}
        <nav className="mb-6 flex items-center gap-2 text-sm text-gray-500">
          <Link to="/" className="transition hover:text-[#A02918]">
            Trang chủ
          </Link>

          <ChevronRight size={15} />

          <span className="font-semibold text-[#A02918]">
            {currentCategory?.nameCategory || "Danh mục"}
          </span>
        </nav>

        {/* ================= DANH MỤC MOBILE ================= */}
        <div className="mb-5 flex gap-2 overflow-x-auto pb-2 lg:hidden">
          {categories.map((category) => (
            <Link
              key={category._id}
              to={`/category/${category._id}`}
              className={`
                shrink-0 whitespace-nowrap rounded-full border px-4 py-2
                text-sm font-semibold transition
                ${
                  category._id === id
                    ? "border-[#A02918] bg-[#A02918] text-white"
                    : "border-[#eaded8] bg-white text-gray-700 hover:border-[#A02918] hover:text-[#A02918]"
                }
              `}
            >
              {category.nameCategory}
            </Link>
          ))}
        </div>

        {/* ================= LAYOUT CHÍNH ================= */}
        <div className="flex flex-col items-start gap-6 lg:flex-row">

          {/* ================= SIDEBAR ================= */}
          <aside className="flex w-full shrink-0 flex-col gap-5 lg:sticky lg:top-28 lg:w-[260px]">

            {/* DANH MỤC SẢN PHẨM */}
            <div className="rounded-xl border border-[#eaded8] bg-white p-5 shadow-sm">

              <h2 className="mb-4 text-sm font-bold uppercase tracking-wider text-[#4b2923]">
                Danh mục sản phẩm
              </h2>

              <ul className="hidden space-y-1 lg:block">
                {categories.map((category) => {
                  const isActive = category._id === id;

                  return (
                    <li key={category._id}>
                      <Link
                        to={`/category/${category._id}`}
                        className={`
                          flex items-center justify-between rounded-lg
                          px-3 py-3 text-sm transition
                          ${
                            isActive
                              ? "bg-[#FFF1ED] font-bold text-[#A02918]"
                              : "text-gray-600 hover:bg-[#FFF8F6] hover:text-[#A02918]"
                          }
                        `}
                      >
                        <span>{category.nameCategory}</span>

                        {isActive && (
                          <ChevronRight size={16} />
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>

              {/* Danh mục khi không có dữ liệu */}
              {categories.length === 0 && (
                <p className="text-sm text-gray-400">
                  Chưa có danh mục.
                </p>
              )}
            </div>

            {/* ================= BỘ LỌC NHANH ================= */}
            <div className="rounded-xl border border-[#eaded8] bg-white p-5 shadow-sm">

              {/* Tiêu đề bộ lọc */}
              <div className="mb-5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal
                    size={18}
                    className="text-[#A02918]"
                  />

                  <h2 className="text-sm font-bold uppercase tracking-wider text-[#4b2923]">
                    Bộ lọc nhanh
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={resetFilters}
                  className="flex items-center gap-1 text-xs font-semibold text-[#A02918] transition hover:underline"
                >
                  <RotateCcw size={13} />
                  Đặt lại
                </button>
              </div>

              {/* KHOẢNG GIÁ */}
              <div className="flex flex-col gap-3">

                <h3 className="text-sm font-semibold text-[#302522]">
                  Khoảng giá
                </h3>

                {PRICE_OPTIONS.map((option) => (
                  <label
                    key={option.value}
                    className="flex cursor-pointer items-center gap-3 text-sm text-gray-600 transition hover:text-[#A02918]"
                  >
                    <input
                      type="radio"
                      name="priceFilter"
                      value={option.value}
                      checked={priceFilter === option.value}
                      onChange={() => {
                        setPriceFilter(option.value);
                        setSearchParams({
                          sort,
                          page: "1",
                        });
                      }}
                      className="h-4 w-4 accent-[#A02918]"
                    />

                    <span>{option.label}</span>
                  </label>
                ))}
              </div>

              {/* ƯU ĐÃI VÀ GIAO HÀNG */}
              <div className="mt-5 flex flex-col gap-3 border-t border-[#f0e7e3] pt-5">

                <h3 className="text-sm font-semibold text-[#302522]">
                  Ưu đãi & Giao hàng
                </h3>

                {/* Đang giảm giá */}
                <label className="flex cursor-pointer items-center gap-3 text-sm text-gray-600 transition hover:text-[#A02918]">
                  <input
                    type="checkbox"
                    checked={onlyDiscount}
                    onChange={(e) => {
                      setOnlyDiscount(e.target.checked);
                      setSearchParams({
                        sort,
                        page: "1",
                      });
                    }}
                    className="h-4 w-4 rounded accent-[#A02918]"
                  />

                  <span>Đang giảm giá</span>
                </label>

                {/* Miễn phí vận chuyển */}
                <label className="flex cursor-pointer items-center gap-3 text-sm text-gray-600 transition hover:text-[#A02918]">
                  <input
                    type="checkbox"
                    checked={freeShipping}
                    onChange={(e) => {
                      setFreeShipping(e.target.checked);
                      setSearchParams({
                        sort,
                        page: "1",
                      });
                    }}
                    className="h-4 w-4 rounded accent-[#A02918]"
                  />

                  <span>Miễn phí vận chuyển</span>
                </label>
              </div>

              {/* Nút áp dụng */}
              <button
                type="button"
                onClick={() => {
                  setSearchParams({
                    sort,
                    page: "1",
                  });
                }}
                className="mt-6 w-full rounded-lg bg-[#A02918] py-2.5 text-sm font-bold text-white transition hover:bg-[#7e2014]"
              >
                Áp dụng bộ lọc
              </button>
            </div>
          </aside>

          {/* ================= NỘI DUNG SẢN PHẨM ================= */}
          <section className="min-w-0 flex-1 rounded-xl border border-[#eaded8] bg-white p-4 shadow-sm md:p-6">

            {/* TIÊU ĐỀ */}
            <div className="mb-5 border-b border-[#eee4df] pb-5">

              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">

                <div>
                  <p className="mb-1 text-xs font-semibold uppercase tracking-[0.2em] text-[#A02918]">
                    Khám phá bộ sưu tập
                  </p>

                  <h1 className="font-headline text-2xl font-bold tracking-normal text-[#4b2923] md:text-3xl">
                    {currentCategory?.nameCategory || "Sản phẩm"}
                  </h1>
                </div>

                {!loading && (
                  <span className="rounded-full bg-[#FFF1ED] px-4 py-2 text-sm font-semibold text-[#A02918]">
                    {sortedProducts.length} sản phẩm
                  </span>
                )}
              </div>

              {/* THANH SẮP XẾP */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">

                <span className="shrink-0 text-sm font-semibold text-gray-600">
                  Sắp xếp theo:
                </span>

                <div className="flex flex-wrap gap-2">
                  {SORT_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => handleSort(option.value)}
                      className={`
                        rounded-full border px-4 py-2 text-xs
                        font-semibold transition md:text-sm
                        ${
                          sort === option.value
                            ? "border-[#A02918] bg-[#A02918] text-white"
                            : "border-[#eaded8] bg-white text-gray-600 hover:border-[#A02918] hover:text-[#A02918]"
                        }
                      `}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* HIỂN THỊ BỘ LỌC ĐANG CHỌN */}
              {(priceFilter || onlyDiscount || freeShipping) && (
                <div className="mt-4 flex flex-wrap items-center gap-2">

                  <span className="text-xs font-semibold text-gray-500">
                    Đang lọc:
                  </span>

                  {priceFilter && (
                    <span className="rounded-full bg-[#FFF1ED] px-3 py-1 text-xs font-medium text-[#A02918]">
                      {
                        PRICE_OPTIONS.find(
                          (item) => item.value === priceFilter
                        )?.label
                      }
                    </span>
                  )}

                  {onlyDiscount && (
                    <span className="rounded-full bg-[#FFF1ED] px-3 py-1 text-xs font-medium text-[#A02918]">
                      Đang giảm giá
                    </span>
                  )}

                  {freeShipping && (
                    <span className="rounded-full bg-[#FFF1ED] px-3 py-1 text-xs font-medium text-[#A02918]">
                      Miễn phí vận chuyển
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={resetFilters}
                    className="text-xs font-semibold text-gray-500 hover:text-[#A02918]"
                  >
                    Xóa tất cả
                  </button>
                </div>
              )}
            </div>

            {/* ================= DANH SÁCH SẢN PHẨM ================= */}
            <div className="mt-4">

              {/* LOADING */}
              {loading ? (
                <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div
                      key={i}
                      className="aspect-[3/4.6] animate-pulse rounded-xl bg-[#f2f4f5]"
                    />
                  ))}
                </div>
              ) : pagedProducts.length > 0 ? (

                /* SẢN PHẨM */
                <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
                  {pagedProducts.map((item) => (
                    <div
                      key={item._id}
                      className="overflow-hidden rounded-xl border border-[#f0e7e3] transition hover:-translate-y-1 hover:shadow-lg"
                    >
                      <ProductCard dataItem={item} />
                    </div>
                  ))}
                </div>

              ) : (

                /* KHÔNG CÓ SẢN PHẨM */
                <div className="flex flex-col items-center gap-3 py-16 text-gray-400">

                  <PackageOpen
                    size={60}
                    strokeWidth={1.3}
                    className="text-[#d7b8ad]"
                  />

                  <h3 className="text-lg font-bold text-[#4b2923]">
                    Không tìm thấy sản phẩm
                  </h3>

                  <p className="text-center text-sm text-gray-500">
                    Không có sản phẩm phù hợp với bộ lọc hiện tại.
                  </p>

                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-2 rounded-lg bg-[#A02918] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#7e2014]"
                  >
                    Xóa bộ lọc
                  </button>

                  <Link
                    to="/"
                    className="text-sm font-semibold text-[#A02918] hover:underline"
                  >
                    Về trang chủ
                  </Link>
                </div>
              )}
            </div>

            {/* ================= PHÂN TRANG ================= */}
            {!loading && totalPages > 1 && (
              <div className="mt-8 border-t border-[#eee4df] pt-5">
                <PaginationPage totalPages={totalPages} />
              </div>
            )}

          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default ProductCategory;
