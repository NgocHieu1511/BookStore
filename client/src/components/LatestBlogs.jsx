import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { requestGetBlogs } from "../config/blogRequest";
import TimeAgo from "../utils/TimeAgo";

function LatestBlogs() {
  const [blogs, setBlogs] = useState([]);
  useEffect(() => {
    (async () => {
      try { const res = await requestGetBlogs({ limit: 3 }); setBlogs(res.metadata || []); }
      catch (e) { console.error("Error fetching latest blogs:", e); }
    })();
  }, []);

  if (blogs.length === 0) return null;

  return (
    <section id="tap-chi" aria-labelledby="magazine-heading" className="flex scroll-mt-36 flex-col gap-gutter-lg">
      <div className="flex items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md uppercase tracking-widest text-on-surface-variant">TẠP CHÍ ĐỌC SÁCH</span>
          <h2 id="magazine-heading" className="font-headline text-headline-lg-mobile uppercase text-on-surface md:text-headline-lg">Tạp chí tri thức &amp; góc đọc</h2>
        </div>
        <Link to="/blogs" className="inline-flex shrink-0 items-center gap-gutter-xs font-label text-label-lg text-primary hover:underline">
          Xem tất cả bài viết <ArrowRight size={16} />
        </Link>
      </div>
      <div className="grid grid-cols-1 items-stretch gap-gutter-lg md:grid-cols-3">
        {blogs.map((b) => (
          <Link key={b._id} to={`/blog/${b._id}`} className="group flex h-full flex-col gap-gutter-md">
            <div className="aspect-[16/9] overflow-hidden rounded-card border border-outline-variant bg-surface-container">
              <img src={b.image} alt={b.nameBlog} loading="lazy" className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105" />
            </div>
            <h3 className="text-balance font-headline text-headline-md text-on-surface transition-colors group-hover:text-primary">{b.nameBlog}</h3>
            <p className="font-body text-body-sm text-on-surface-variant"><TimeAgo createdAt={b.createdAt} /></p>
          </Link>
        ))}
      </div>
    </section>
  );
}
export default LatestBlogs;