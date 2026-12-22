import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Bookmark,
  CalendarDays,
  Check,
  ChevronRight,
  Clock,
  Home,
  Newspaper,
  Share2,
} from "lucide-react";

import Header from "../components/Header";
import Footer from "../components/Footer";
import { requestGetBlogs, requestGetOneBlog } from "../config/blogRequest";

const BOOKMARK_KEY = "bookmarkedBlogs";

// Kiểu cho nội dung HTML do TinyMCE tạo ra. Tailwind preflight đã xóa style mặc định
// của h2, ul, blockquote... nên khai báo lại bằng arbitrary variant: [&_thẻ]:class
const CONTENT_CLASS = [
  "text-[17px] leading-[1.75] [overflow-wrap:anywhere]",
  "[&>*+*]:mt-6",
  // tiêu đề
  "[&_h1]:mt-8 [&_h1]:text-[26px] [&_h1]:font-bold [&_h1]:leading-snug",
  "[&_h2]:mt-8 [&_h2]:text-[22px] [&_h2]:font-bold [&_h2]:leading-snug",
  "[&_h3]:mt-8 [&_h3]:text-lg [&_h3]:font-bold [&_h3]:leading-snug",
  "[&_h4]:mt-8 [&_h4]:text-base [&_h4]:font-bold",
  "[&_strong]:font-bold [&_b]:font-bold",
  // liên kết
  "[&_a]:text-[#c92127] [&_a]:underline [&_a]:underline-offset-[3px]",
  // danh sách
  "[&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_li+li]:mt-2",
  // trích dẫn nổi bật: viền đỏ bên trái
  "[&_blockquote]:my-8 [&_blockquote]:rounded-r-lg [&_blockquote]:border-l-4 [&_blockquote]:border-[#c92127]",
  "[&_blockquote]:bg-black/5 dark:[&_blockquote]:bg-white/5",
  "[&_blockquote]:py-4 [&_blockquote]:pl-6 [&_blockquote]:pr-4",
  "[&_blockquote]:text-lg [&_blockquote]:font-semibold [&_blockquote]:italic",
  // ảnh, video, chú thích
  "[&_img]:mx-auto [&_img]:block [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-xl",
  "[&_video]:mx-auto [&_video]:block [&_video]:max-w-full [&_video]:rounded-xl",
  "[&_iframe]:max-w-full [&_iframe]:rounded-xl",
  "[&_figure]:my-8",
  "[&_figcaption]:mt-2.5 [&_figcaption]:text-center [&_figcaption]:text-sm [&_figcaption]:italic [&_figcaption]:opacity-70",
  // bảng rộng cuộn ngang trong khung
  "[&_table]:block [&_table]:w-full [&_table]:overflow-x-auto [&_table]:border-collapse",
  "[&_th]:border [&_th]:border-outline-variant [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:font-bold",
  "[&_td]:border [&_td]:border-outline-variant [&_td]:px-3 [&_td]:py-2 [&_td]:text-left",
  // đường kẻ, code
  "[&_hr]:border-0 [&_hr]:border-t [&_hr]:border-outline-variant",
  "[&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-black/5 dark:[&_pre]:bg-white/5 [&_pre]:p-4 [&_pre]:text-[15px]",
].join(" ");

// Đọc / ghi danh sách bài đã lưu. localStorage có thể bị chặn nên luôn bọc try/catch.
const readBookmarks = () => {
  try {
    const list = JSON.parse(localStorage.getItem(BOOKMARK_KEY) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};
const writeBookmarks = (list) => {
  try {
    localStorage.setItem(BOOKMARK_KEY, JSON.stringify(list));
  } catch {
    /* bỏ qua */
  }
};

// Bỏ thẻ HTML để đếm chữ hoặc làm đoạn trích
const stripHtml = (html = "") =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// ~200 từ/phút
const getReadMinutes = (html) => {
  const words = stripHtml(html).split(" ").filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
};

function DetailBlog() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [blog, setBlog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [related, setRelated] = useState([]);
  const [bookmarks, setBookmarks] = useState(readBookmarks);
  const [copied, setCopied] = useState(false);
  const [progress, setProgress] = useState(0);

  // Tải bài viết
  useEffect(() => {
    let ignore = false;
    const fetchBlog = async () => {
      setLoading(true);
      try {
        const res = await requestGetOneBlog({ idBlog: id });
        if (!ignore) {
          setBlog(res.metadata);
          document.title = `${res.metadata.nameBlog} | Book Store`;
        }
      } catch (error) {
        console.error("Error fetching blog:", error);
        navigate("/notfound", { replace: true });
      } finally {
        if (!ignore) setLoading(false);
      }
    };
    fetchBlog();
    window.scrollTo({ top: 0 });
    return () => {
      ignore = true;
    };
  }, [id, navigate]);

  // Tải bài viết liên quan (các bài khác, lấy tối đa 3)
  useEffect(() => {
    let ignore = false;
    const fetchRelated = async () => {
      try {
        const res = await requestGetBlogs();
        if (ignore) return;
        const others = (res.metadata || []).filter((b) => b._id !== id);
        setRelated(others.slice(0, 3));
      } catch (error) {
        console.error("Error fetching related blogs:", error);
        if (!ignore) setRelated([]);
      }
    };
    fetchRelated();
    return () => {
      ignore = true;
    };
  }, [id]);

  // Thanh tiến độ đọc
  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const saved = bookmarks.includes(id);

  const readMinutes = useMemo(() => getReadMinutes(blog?.content), [blog?.content]);

  const toggleBookmark = () => {
    const next = bookmarks.includes(id) ? bookmarks.filter((x) => x !== id) : [...bookmarks, id];
    writeBookmarks(next);
    setBookmarks(next);
  };

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: blog?.nameBlog, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* người dùng đóng hộp thoại chia sẻ: không cần xử lý */
    }
  };

  const iconBtn = (active) =>
    `flex items-center justify-center rounded-lg border p-2 transition-colors hover:border-[#c92127] hover:text-[#c92127] ${
      active ? "border-[#c92127] text-[#c92127]" : "border-gray-200 text-gray-600"
    }`;

  return (
    <div className="min-h-screen bg-[#F2F4F5] text-[#191c1d]">
      {/* Thanh tiến độ đọc */}
      <div
        className="fixed left-0 top-0 z-50 h-1 bg-[#c92127] transition-[width] duration-150"
        style={{ width: `${progress}%` }}
        role="progressbar"
        aria-label="Tiến độ đọc"
        aria-valuenow={Math.round(progress)}
        aria-valuemin={0}
        aria-valuemax={100}
      />

      <Header />

      <main className="mx-auto w-full max-w-[1230px] px-3 py-6 md:px-6 md:py-8">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 text-sm text-gray-500">
          <Link to="/" className="flex items-center gap-1 transition-colors hover:text-[#c92127]">
            <Home size={16} />
            <span>Trang chủ</span>
          </Link>
          <ChevronRight size={16} className="text-gray-300" />
          <Link to="/blogs" className="transition-colors hover:text-[#c92127]">
            Bài viết
          </Link>
          <ChevronRight size={16} className="text-gray-300" />
          <span className="max-w-xs truncate font-semibold text-[#191c1d] sm:max-w-md md:max-w-none">
            {blog?.nameBlog}
          </span>
        </nav>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
          {/* Cột đọc chính */}
          <article className="rounded-xl border border-gray-200 bg-white p-5 sm:p-8 md:p-10 lg:col-span-8">
            {loading || !blog ? (
              <div className="space-y-4" aria-busy="true">
                <div className="h-5 w-48 animate-pulse rounded bg-[#f2f4f5]" />
                <div className="h-10 w-3/4 animate-pulse rounded bg-[#f2f4f5]" />
                <div className="h-14 animate-pulse rounded bg-[#f2f4f5]" />
                <div className="h-72 animate-pulse rounded-xl bg-[#f2f4f5] sm:h-96" />
                <div className="h-4 animate-pulse rounded bg-[#f2f4f5]" />
                <div className="h-4 w-5/6 animate-pulse rounded bg-[#f2f4f5]" />
              </div>
            ) : (
              <>
                {/* Nhãn và thông tin */}
                <div className="mb-4 flex flex-wrap items-center gap-3 text-sm text-gray-500">
                  <span className="rounded-full bg-[#ffdad6] px-3 py-1 text-[11px] font-bold tracking-wide text-[#a30014]">
                    BÀI VIẾT
                  </span>
                  <span className="text-gray-300">•</span>
                  <span className="flex items-center gap-1.5">
                    <CalendarDays size={16} />
                    <time dateTime={blog.createdAt}>
                      {new Date(blog.createdAt).toLocaleDateString("vi-VN")}
                    </time>
                  </span>
                  <span className="text-gray-300">•</span>
                  <span className="flex items-center gap-1.5">
                    <Clock size={16} />
                    <span>{readMinutes} phút đọc</span>
                  </span>
                </div>

                <h1 className="mb-6 text-2xl font-bold leading-tight md:text-3xl">{blog.nameBlog}</h1>

                {/* Tác giả và thao tác */}
                <div className="mb-8 flex items-center justify-between border-y border-gray-200 py-4">
                  <div className="flex items-center gap-3">
                    <div
                      aria-hidden="true"
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-[#ffdad6] text-sm font-bold text-[#a30014]"
                    >
                      BB
                    </div>
                    <div>
                      <p className="text-sm font-semibold">Ban Biên Tập Bookstore</p>
                      <p className="text-sm text-gray-500">Chuyên mục Bài viết</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={toggleBookmark}
                      aria-label={saved ? "Bỏ lưu bài viết" : "Lưu bài viết"}
                      aria-pressed={saved}
                      className={iconBtn(saved)}
                    >
                      <Bookmark size={20} fill={saved ? "currentColor" : "none"} />
                    </button>
                    <button
                      type="button"
                      onClick={handleShare}
                      aria-label="Chia sẻ bài viết"
                      title={copied ? "Đã sao chép liên kết" : "Chia sẻ"}
                      className={iconBtn(copied)}
                    >
                      {copied ? <Check size={20} /> : <Share2 size={20} />}
                    </button>
                  </div>
                </div>

                {/* Ảnh bìa */}
                {blog.image && (
                  <figure className="mb-8">
                    <div className="overflow-hidden rounded-xl border border-gray-200 bg-[#f2f4f5] shadow-sm">
                      <img
                        src={blog.image}
                        alt={blog.nameBlog}
                        className="h-72 w-full object-cover sm:h-96"
                      />
                    </div>
                  </figure>
                )}

                {/* Nội dung HTML do TinyMCE tạo ra */}
                <div
                  className={CONTENT_CLASS}
                  dangerouslySetInnerHTML={{ __html: blog.content }}
                />
              </>
            )}
          </article>

          {/* Cột bên: bài viết liên quan */}
          <aside className="space-y-6 lg:sticky lg:top-28 lg:col-span-4">
            <div className="rounded-xl border border-gray-200 bg-white p-5">
              <h2 className="mb-4 flex items-center gap-2 text-lg font-bold">
                <Newspaper size={20} className="text-[#c92127]" />
                <span>Bài viết liên quan</span>
              </h2>

              {related.length > 0 ? (
                <div className="space-y-4">
                  {related.map((item) => (
                    <Link
                      key={item._id}
                      to={`/blog/${item._id}`}
                      className="group -mx-2 flex items-start gap-3.5 rounded-lg p-2 transition-colors hover:bg-gray-50"
                    >
                      <img
                        src={item.image}
                        alt=""
                        loading="lazy"
                        className="h-20 w-20 shrink-0 rounded-lg border border-gray-200 object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <span className="text-[11px] font-bold tracking-wide text-[#c92127]">BÀI VIẾT</span>
                        <h3 className="mt-0.5 line-clamp-2 text-[13px] font-semibold transition-colors group-hover:text-[#c92127]">
                          {item.nameBlog}
                        </h3>
                        <p className="mt-1 text-xs text-gray-400">
                          {new Date(item.createdAt).toLocaleDateString("vi-VN")}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-500">Chưa có bài viết liên quan.</p>
              )}

              <Link
                to="/blogs"
                className="mt-4 block rounded-lg border border-gray-200 py-2 text-center text-sm font-semibold transition-colors hover:border-[#c92127] hover:text-[#c92127]"
              >
                Xem tất cả bài viết
              </Link>
            </div>
          </aside>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default DetailBlog;