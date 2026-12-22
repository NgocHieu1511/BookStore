
import { Link } from "react-router-dom";
import vnpayLogo from "../assets/vnpay-logo.png";
import {
  ArrowRight,
  Bookmark,
  RefreshCw,
  Star,
} from "lucide-react";

const chip =
  "inline-flex items-center gap-2 rounded-full border border-outline-variant bg-surface-container-lowest px-4 py-2 text-sm text-on-surface-variant dark:bg-surface-container";

// Vị trí 3 cuốn sách
const bookPositions = [
  {
    className:
      "absolute left-[9%] top-[36%] z-10 w-[29%] -rotate-[7deg] sm:left-[13%] sm:top-[35%] sm:w-[27%]",
  },
  {
    className:
      "absolute left-1/2 top-[28%] z-20 w-[31%] -translate-x-1/2 sm:top-[27%] sm:w-[29%]",
  },
  {
    className:
      "absolute right-[7%] top-[36%] z-10 w-[29%] rotate-[7deg] sm:right-[10%] sm:top-[35%] sm:w-[27%]",
  },
];

function Banner({ covers = [], feedbackSummary = {} }) {
  // Lọc sách có ID và ảnh hợp lệ
  const heroBooks = Array.isArray(covers)
    ? covers
        .filter(
          (book) =>
            book &&
            book._id &&
            Array.isArray(book.imagesProduct) &&
            book.imagesProduct.some(Boolean)
        )
        .slice(0, 3)
    : [];
  const averageRating = Number(feedbackSummary.averageRating || 0);
  const totalReviews = Number(feedbackSummary.totalReviews || 0);
  const recentUsers = Array.isArray(feedbackSummary.recentUsers)
    ? feedbackSummary.recentUsers.slice(0, 3)
    : [];
  const formattedReviewCount =
    totalReviews >= 1000
      ? `${(totalReviews / 1000).toFixed(totalReviews >= 10000 ? 1 : 1).replace(".0", "")}k+`
      : String(totalReviews);
  const initialsOf = (user) =>
    (user?.fullName || "Khách")
      .trim()
      .split(/\s+/)
      .slice(-2)
      .map((word) => word[0])
      .join("")
      .toUpperCase();

  return (
    <section className="overflow-hidden border-b border-outline-variant bg-gradient-to-br from-[#f8f0e3] via-[#fffaf2] to-[#f1e7d8] dark:from-surface dark:via-surface-container-low dark:to-surface">

      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-page-margin py-12 lg:grid-cols-12 lg:gap-12 lg:py-20">

        {/* LEFT CONTENT */}
        <div className="flex flex-col gap-6 lg:col-span-5">

          <span className="flex items-center gap-2 font-label text-label-md uppercase tracking-[0.2em] text-primary">
            <span className="h-2 w-2 rounded-full bg-primary" />
            EDITORIAL FEATURE SHOWCASE
          </span>

          <h1 className="text-balance font-display text-display-lg-mobile uppercase leading-tight text-on-surface md:text-display-lg">
            Khám phá thế giới
            <span className="block text-primary">
              tri thức mới
            </span>
          </h1>

          <div className="flex flex-col gap-3">
            <p className="font-title text-title-lg text-on-surface">
              Sách mới đổ bộ - Ưu đãi tới 35% cho mùa đọc mới
            </p>

            <p className="max-w-xl font-body text-body-lg leading-relaxed text-on-surface-variant">
              Những tựa sách tuyển chọn tinh hoa giúp định hình
              tư duy, nuôi dưỡng cảm xúc và mở ra chân trời
              sáng tạo mỗi ngày.
            </p>
          </div>

          {/* CTA */}
          <div className="flex flex-wrap items-center gap-3">

            <Link
              to={{ pathname: "/", hash: "#noi-bat" }}
              className="inline-flex items-center justify-center gap-3 rounded-full bg-primary px-7 py-3.5 font-label text-label-lg text-on-primary shadow-lg transition hover:-translate-y-1 hover:shadow-xl"
            >
              Khám phá bộ sưu tập
              <ArrowRight size={19} />
            </Link>

            <Link
              to={{ pathname: "/", hash: "#bestsellers" }}
              className="inline-flex items-center justify-center rounded-full border border-outline-variant bg-surface-container-lowest px-6 py-3.5 font-label text-label-lg text-on-surface transition hover:border-primary hover:text-primary dark:bg-surface-container"
            >
              Top 5 bán chạy
            </Link>

          </div>

          {/* PERKS */}
          <div className="flex flex-wrap gap-3 pt-2">

            <span className={chip}>
              <Bookmark size={15} className="text-primary" />
              Tặng Bookmark
            </span>

            <span className={chip}>
              <RefreshCw size={15} className="text-primary" />
              Đổi trả 15 ngày
            </span>

          </div>
        </div>

        {/* RIGHT VISUAL */}
        <div className="relative lg:col-span-7">

          {/* STAGE */}
          <div className="relative isolate min-h-[410px] overflow-visible rounded-[32px] border border-white/80 bg-white/90 shadow-[0_25px_70px_rgba(85,60,35,0.14)] sm:min-h-[480px] lg:min-h-[510px]">

            {/* BACKGROUND DECORATION */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[32px]">

              {/* Light glow */}
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(245,205,145,0.25),transparent_65%)]" />

              {/* Bookshelf lines */}
              <div className="absolute left-[11%] top-[15%] h-[35%] w-[28%] border-l-2 border-t-2 border-[#d7c6ad]/30">
                <div className="absolute left-0 top-1/2 h-px w-full bg-[#d7c6ad]/40" />
              </div>

              {/* Decorative circles */}
              <div className="absolute right-[12%] top-[10%] h-32 w-32 rounded-full border-2 border-[#d7c6ad]/30 sm:h-40 sm:w-40" />

              <div className="absolute right-[15%] top-[14%] h-24 w-24 rounded-full border-2 border-[#d7c6ad]/30 sm:h-32 sm:w-32" />

              {/* Bottom shadow */}
              <div className="absolute bottom-[17%] left-[12%] right-[12%] h-8 rounded-full bg-black/10 blur-2xl" />

            </div>

            {/* RATING FLOATING CARD */}
            <div className="absolute left-3 top-5 z-40 flex items-center gap-2 rounded-[20px] border border-[#ddd3c6] bg-[#fffdf9]/95 px-3 py-3 shadow-lg backdrop-blur-md sm:left-6 sm:top-6 sm:gap-3 sm:px-5">

              <div className="flex -space-x-2">
                {recentUsers.map((user, index) => (
                  user.avatar ? (
                    <img
                      key={user._id || index}
                      src={user.avatar}
                      alt={user.fullName || "Người đánh giá"}
                      className="h-8 w-8 rounded-full border-2 border-white object-cover"
                    />
                  ) : (
                    <span
                      key={user._id || index}
                      className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#315d48] text-xs font-bold text-white"
                    >
                      {initialsOf(user)}
                    </span>
                  )
                ))}
              </div>

              <div>
                <div className="flex items-center gap-1 whitespace-nowrap text-xs font-bold text-[#30251f] sm:text-sm">
                  {averageRating.toFixed(1)}/5
                  <Star
                    size={13}
                    fill="#d99b37"
                    stroke="#d99b37"
                  />
                  ({formattedReviewCount} đánh giá)
                </div>

                <p className="text-[10px] text-[#92877c] sm:text-xs">
                  Cộng đồng yêu sách tin chọn
                </p>
              </div>

            </div>

            {/* THREE BOOKS */}
            <div className="absolute inset-0 z-10">

              {heroBooks.map((book, index) => {
                const position = bookPositions[index];

                const image =
                  book.imagesProduct?.[1] ||
                  book.imagesProduct?.[0];

                if (!position || !image) return null;

                return (
                  <Link
                    key={book._id}
                    to={`/product/${book._id}`}
                    aria-label={`Xem sách ${book.nameProduct}`}
                    className={`
                      ${position.className}
                      block aspect-[3/4]
                      overflow-hidden
                      rounded-[3px]
                      bg-white
                      shadow-[0_20px_30px_rgba(0,0,0,0.25)]
                      transition-all duration-500
                      hover:z-30
                      hover:-translate-y-3
                      hover:rotate-0
                      hover:scale-105
                    `}
                  >
                    <img
                      src={image}
                      alt={book.nameProduct || "Sách nổi bật"}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </Link>
                );
              })}

            </div>

            {/* PROMOTION FLOATING CARD */}
            <div className="absolute -bottom-5 right-3 z-40 flex items-center gap-3 rounded-[22px] border border-[#ded8d0] bg-white px-4 py-3 shadow-[0_15px_35px_rgba(0,0,0,0.12)] dark:border-outline-variant dark:bg-surface-container-lowest dark:shadow-none sm:right-6 sm:px-5">

              <img
                src={vnpayLogo}
                alt="VNPay"
                className="h-11 w-11 shrink-0 rounded-xl bg-white object-contain p-1 shadow-sm"
              />

              <div>
                <p className="font-label text-xs font-bold uppercase tracking-wide text-[#ff5035] sm:text-sm">
                  Ưu đãi đặc biệt
                </p>

                <p className="whitespace-nowrap text-sm text-[#30251f] dark:text-on-surface sm:text-base">
                  Giảm ngay{" "}
                  <strong className="font-extrabold">
                    50k
                  </strong>{" "}
                  qua VNPay
                </p>
              </div>

            </div>

          </div>
        </div>

      </div>
    </section>
  );
}

export default Banner;
