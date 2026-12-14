import { Link } from "react-router-dom";
import { BookOpen, MapPin, Phone, Mail, Smartphone } from "lucide-react";
import { HOTLINE, SUPPORT_EMAIL, ADDRESS, COMPANY } from "../config/siteInfo";

const cols = [
  { title: "VỀ BOOKSTORE", links: [["Về chúng tôi", "#"], ["Tạp chí sách", "/blogs"], ["Tuyển dụng", "#"], ["Liên hệ", "#"]] },
  { title: "DỊCH VỤ KHÁCH HÀNG", links: [["Chính sách đổi trả", "#"], ["Giao hàng hỏa tốc", "#"], ["Bảo mật thanh toán", "#"], ["Điều khoản sử dụng", "#"], ["Câu hỏi thường gặp (FAQs)", "#"]] },
];
const box = "rounded-chip border border-inverse-on-surface/25 dark:border-outline-variant";

function Footer() {
  return (
    <footer className="border-t border-outline-variant bg-inverse-surface font-body text-inverse-on-surface dark:bg-surface-container-lowest dark:text-on-surface">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-gutter-2xl px-page-margin py-section md:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <BookOpen size={22} className="text-secondary-container dark:text-secondary" />
            <span className="font-headline text-headline-md">Bookstore.com</span>
          </div>
          <p className="font-body text-body-sm opacity-80">Người bạn đồng hành tin cậy trên hành trình tri thức của độc giả Việt Nam.</p>
          <p className="font-body text-body-sm opacity-80">{COMPANY}</p>
          <div className="flex flex-col gap-gutter-xs font-body text-body-sm opacity-80">
            <span className="inline-flex items-start gap-gutter-xs"><MapPin size={14} className="mt-0.5 shrink-0" />{ADDRESS}</span>
            <span className="inline-flex items-center gap-gutter-xs"><Phone size={14} />{HOTLINE}</span>
            <span className="inline-flex items-center gap-gutter-xs"><Mail size={14} />{SUPPORT_EMAIL}</span>
          </div>
        </div>

        {cols.map((c) => (
          <div key={c.title} className="flex flex-col gap-gutter-md">
            <h3 className="font-title text-title-sm uppercase tracking-wider">{c.title}</h3>
            <ul className="flex flex-col gap-gutter-sm font-body text-body-md opacity-80">
              {c.links.map(([label, to]) => (
                <li key={label}>{to.startsWith("/") ? <Link to={to} className="hover:underline">{label}</Link> : <a href={to} className="hover:underline">{label}</a>}</li>
              ))}
            </ul>
          </div>
        ))}

        <div className="flex flex-col gap-gutter-md">
          <h3 className="font-title text-title-sm uppercase tracking-wider">TẢI ỨNG DỤNG &amp; ĐỐI TÁC</h3>
          <div className="flex flex-wrap gap-gutter-sm">
            {["App Store", "Google Play"].map((s) => (
              <span key={s} className={`${box} inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs font-label text-label-md`}><Smartphone size={14} />{s}</span>
            ))}
          </div>
          <div className="flex flex-col gap-gutter-xs pt-gutter-xs">
            <span className="font-label text-label-md opacity-80">THANH TOÁN AN TOÀN</span>
            <div className="flex flex-wrap gap-gutter-xs font-num text-label-md">
              {["VISA", "MC", "MoMo", "ZaloPay"].map((p) => <span key={p} className={`${box} px-gutter-sm py-gutter-xs`}>{p}</span>)}
            </div>
          </div>
        </div>
      </div>
      <div className="border-t border-inverse-on-surface/20 py-gutter-lg text-center dark:border-outline-variant">
        <p className="font-body text-body-sm opacity-75">© {new Date().getFullYear()} Bookstore.com. All rights reserved.</p>
      </div>
    </footer>
  );
}
export default Footer;