import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Bot, Headset, Package, Send, TicketPercent, Trash2, X } from "lucide-react";
import dayjs from "dayjs";
import { useStore } from "../hooks/useStore";
import { requestAskChatbot } from "../config/chatbotRequest";
import { requestCreateMessage, requestGetMessages } from "../config/messageRequest";

const INITIAL_QUICK_REPLIES = [
  { label: "📦 Tra cứu đơn hàng", action: "track_order", text: "Tra cứu đơn hàng của tôi" },
  { label: "🎟️ Mã giảm giá", action: "coupons", text: "Có mã giảm giá nào không?" },
  { label: "📚 Sách bán chạy", action: "bestsellers", text: "Gợi ý sách bán chạy" },
  { label: "🔄 Chính sách đổi trả", action: "return_policy", text: "Chính sách đổi trả như thế nào?" },
  { label: "🚚 Vận chuyển & thanh toán", action: "shipping_payment", text: "Phí vận chuyển và thanh toán" },
  { label: "🧑‍💼 Gặp nhân viên hỗ trợ", action: "contact_agent", text: "Tôi muốn gặp nhân viên hỗ trợ" },
];

const GREETING = {
  sender: "bot",
  text: "Xin chào! Mình là Trợ lý BookStore. Bạn cần hỗ trợ gì hôm nay?",
  quickReplies: INITIAL_QUICK_REPLIES,
};

const ORDER_BADGE_CLASS = {
  pending: "bg-yellow-100 text-yellow-800",
  confirmed: "bg-blue-100 text-blue-800",
  shipping: "bg-indigo-100 text-indigo-800",
  delivered: "bg-teal-100 text-teal-800",
  completed: "bg-green-100 text-green-800",
  cancelled: "bg-red-100 text-red-700",
};

const fmt = (n) => Number(n || 0).toLocaleString("vi-VN") + "đ";
const addUnique = (list, msg) => (list.some((m) => m._id === msg._id) ? list : [...list, msg]);

export default function AIChatbot() {
  const { dataUser, socket } = useStore();
  const { pathname } = useLocation();
  const user = dataUser?.user;

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("bot"); // "bot" | "agent"

  // State cho Trợ lý tự động (Bot)
  const [messages, setMessages] = useState([GREETING]);
  const [value, setValue] = useState("");
  const [loading, setLoading] = useState(false);
  const botBottomRef = useRef(null);

  // State cho Live Chat với nhân viên (Admin)
  const [agentMessages, setAgentMessages] = useState([]);
  const [agentValue, setAgentValue] = useState("");
  const [agentSending, setAgentSending] = useState(false);
  const [unread, setUnread] = useState(0);
  const agentBottomRef = useRef(null);
  const openRef = useRef(false);
  const tabRef = useRef("bot");

  useEffect(() => {
    openRef.current = open;
    tabRef.current = tab;
  }, [open, tab]);

  // Mở tab Nhân viên -> tải lịch sử chat với admin
  useEffect(() => {
    if (!open || tab !== "agent" || !user?._id) return;
    setUnread(0);
    requestGetMessages()
      .then((res) => setAgentMessages(res.metadata || []))
      .catch(console.error);
  }, [open, tab, user?._id]);

  // Realtime: admin trả lời qua socket.io
  useEffect(() => {
    if (!socket) return;
    const onNewMessage = (msg) => {
      setAgentMessages((prev) => addUnique(prev, msg));
      if (!openRef.current || tabRef.current !== "agent") {
        setUnread((n) => n + 1);
      }
    };
    socket.on("newMessage", onNewMessage);
    return () => socket.off("newMessage", onNewMessage);
  }, [socket]);

  useEffect(() => {
    if (tab === "bot") botBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, open, tab]);

  useEffect(() => {
    if (tab === "agent") agentBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [agentMessages, open, tab]);

  const handleClearHistory = () => {
    if (loading) return;
    setMessages([GREETING]);
    setValue("");
  };

  const askBot = async ({ question, action = "" }) => {
    const cleanQuestion = (question || "").trim();
    if ((!cleanQuestion && !action) || loading) return;

    // Nút chuyển tiếp nhân viên -> mở thẳng tab Nhân viên
    if (action === "contact_agent") {
      setMessages((prev) => [
        ...prev,
        { sender: "user", text: cleanQuestion || "Tôi muốn gặp nhân viên hỗ trợ" },
        {
          sender: "bot",
          text: "Mình đã chuyển bạn sang kênh trò chuyện trực tiếp với nhân viên hỗ trợ BookStore nhé!",
        },
      ]);
      setTab("agent");
      return;
    }

    const history = messages.slice(1).map(({ sender, text }) => ({ sender, text }));
    setMessages((prev) => [...prev, { sender: "user", text: cleanQuestion }]);
    setValue("");
    setLoading(true);
    try {
      const { metadata } = await requestAskChatbot({
        question: cleanQuestion,
        history,
        action: action || undefined,
      });
      setMessages((prev) => [
        ...prev,
        {
          sender: "bot",
          text: metadata.answer,
          products: metadata.products,
          orders: metadata.orders,
          coupons: metadata.coupons,
          quickReplies: metadata.quickReplies,
          requireLogin: metadata.requireLogin,
          handoff: metadata.handoff,
        },
      ]);
      if (metadata.handoff) {
        setTimeout(() => setTab("agent"), 500);
      }
    } catch (error) {
      console.error(error);
      setMessages((prev) => [
        ...prev,
        {
          sender: "bot",
          text: "Xin lỗi, mình đang gặp sự cố. Bạn thử lại hoặc chuyển sang chat với nhân viên nhé.",
          quickReplies: INITIAL_QUICK_REPLIES,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSendAgent = async () => {
    const content = agentValue.trim();
    if (!content || agentSending) return;
    setAgentSending(true);
    try {
      const res = await requestCreateMessage({ content });
      setAgentMessages((prev) => addUnique(prev, res.metadata));
      setAgentValue("");
    } catch (error) {
      console.error(error);
    } finally {
      setAgentSending(false);
    }
  };

  // Ẩn với admin và ở trang admin
  if (user?.isAdmin || pathname.startsWith("/admin")) return null;

  return (
    <>
      {open && (
        <div className="fixed bottom-24 right-6 z-50 flex h-[540px] w-[380px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl">
          {/* Header kiểu Tiki Assistant */}
          <header className="bg-red-600 px-4 pt-3 pb-2 text-white">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20">
                  {tab === "bot" ? <Bot size={18} /> : <Headset size={18} />}
                </div>
                <div>
                  <h4 className="text-sm font-semibold leading-tight">Trợ lý BookStore</h4>
                  <p className="text-[11px] text-white/80">
                    {tab === "bot" ? "Hỗ trợ tự động 24/7" : "Chat trực tiếp với nhân viên"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                {tab === "bot" && (
                  <button
                    type="button"
                    onClick={handleClearHistory}
                    disabled={loading || messages.length <= 1}
                    aria-label="Xóa lịch sử trò chuyện"
                    title="Làm mới cuộc trò chuyện"
                    className="rounded p-1.5 transition-opacity hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Đóng trợ lý"
                  className="rounded p-1.5 hover:bg-red-700"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* 2 tab: Trợ lý tự động | Nhân viên hỗ trợ */}
            <div className="mt-2.5 grid grid-cols-2 gap-1 rounded-xl bg-red-700/60 p-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => setTab("bot")}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 transition ${
                  tab === "bot" ? "bg-white text-red-600 shadow-sm" : "text-white/90 hover:bg-white/10"
                }`}
              >
                <Bot size={14} />
                Trợ lý
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab("agent");
                  setUnread(0);
                }}
                className={`relative flex items-center justify-center gap-1.5 rounded-lg py-1.5 transition ${
                  tab === "agent" ? "bg-white text-red-600 shadow-sm" : "text-white/90 hover:bg-white/10"
                }`}
              >
                <Headset size={14} />
                Nhân viên
                {unread > 0 && tab !== "agent" && (
                  <span className="ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-yellow-400 px-1 text-[10px] font-bold text-gray-900">
                    {unread}
                  </span>
                )}
              </button>
            </div>
          </header>

          {/* TAB 1: TRỢ LÝ TỰ ĐỘNG */}
          {tab === "bot" ? (
            <>
              <main className="flex-1 space-y-3 overflow-y-auto bg-gray-50 p-3.5">
                {messages.map((msg, i) => {
                  const mine = msg.sender === "user";
                  return (
                    <div key={i} className="space-y-2">
                      <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                        <div
                          className={`max-w-[88%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
                            mine
                              ? "rounded-br-sm bg-red-600 text-white"
                              : "rounded-bl-sm bg-white text-gray-800 shadow-sm"
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words">{msg.text}</p>

                          {/* Gợi ý đăng nhập khi tra cứu đơn hàng */}
                          {msg.requireLogin && (
                            <Link
                              to="/login"
                              onClick={() => setOpen(false)}
                              className="mt-2 inline-block rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
                            >
                              Đăng nhập ngay
                            </Link>
                          )}

                          {/* Thẻ sản phẩm */}
                          {msg.products?.length > 0 && (
                            <div className="mt-2 space-y-1.5">
                              {msg.products.slice(0, 5).map((p) => (
                                <Link
                                  key={p._id}
                                  to={`/product/${p._id}`}
                                  onClick={() => setOpen(false)}
                                  className="block rounded-lg border border-gray-200 bg-gray-50/70 px-2.5 py-1.5 transition hover:border-red-300 hover:bg-red-50/40"
                                >
                                  <span className="line-clamp-1 text-xs font-medium text-gray-800">{p.name}</span>
                                  <span className="text-xs font-semibold text-red-600">{fmt(p.finalPrice)}</span>
                                </Link>
                              ))}
                            </div>
                          )}

                          {/* Thẻ đơn hàng */}
                          {msg.orders?.length > 0 && (
                            <div className="mt-2 space-y-1.5">
                              {msg.orders.map((o) => (
                                <Link
                                  key={o._id}
                                  to={`/order/${o._id}`}
                                  onClick={() => setOpen(false)}
                                  className="block rounded-lg border border-gray-200 bg-gray-50/70 px-2.5 py-2 transition hover:border-red-300 hover:bg-red-50/40"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="flex items-center gap-1 text-xs font-semibold text-gray-800">
                                      <Package size={13} className="text-red-600" />
                                      Đơn #{o.shortId}
                                    </span>
                                    <span
                                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                        ORDER_BADGE_CLASS[o.status] || "bg-gray-100 text-gray-700"
                                      }`}
                                    >
                                      {o.statusLabel}
                                    </span>
                                  </div>
                                  <div className="mt-1 flex items-center justify-between text-[11px] text-gray-500">
                                    <span>{dayjs(o.createdAt).format("DD/MM/YYYY")}</span>
                                    <span className="font-semibold text-red-600">{fmt(o.finalPrice)}</span>
                                  </div>
                                </Link>
                              ))}
                            </div>
                          )}

                          {/* Thẻ mã giảm giá */}
                          {msg.coupons?.length > 0 && (
                            <div className="mt-2 space-y-1.5">
                              {msg.coupons.map((c) => (
                                <div
                                  key={c._id}
                                  className="rounded-lg border border-dashed border-red-300 bg-red-50/60 px-2.5 py-1.5"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="flex items-center gap-1 text-xs font-bold text-red-600">
                                      <TicketPercent size={13} />
                                      {c.nameCoupon}
                                    </span>
                                    <span className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                      -{c.discount}%
                                    </span>
                                  </div>
                                  <p className="mt-0.5 text-[11px] text-gray-600">
                                    Đơn tối thiểu {fmt(c.minPrice)} · HSD {dayjs(c.endDate).format("DD/MM/YYYY")}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Nút chọn nhanh (Quick Replies) kiểu Tiki */}
                      {!mine && msg.quickReplies?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pl-1">
                          {msg.quickReplies.map((qr) => (
                            <button
                              key={`${i}-${qr.action}-${qr.label}`}
                              type="button"
                              disabled={loading}
                              onClick={() => askBot({ question: qr.text, action: qr.action })}
                              className="rounded-full border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                            >
                              {qr.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
                {loading && (
                  <div className="flex justify-start">
                    <div className="rounded-2xl bg-white px-3.5 py-2 text-xs text-gray-400 shadow-sm">
                      Trợ lý đang kiểm tra thông tin...
                    </div>
                  </div>
                )}
                <div ref={botBottomRef} />
              </main>

              <footer className="flex gap-2 border-t border-gray-200 bg-white p-3">
                <input
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && askBot({ question: value })}
                  placeholder="Nhập câu hỏi hoặc chọn chủ đề..."
                  maxLength={500}
                  className="flex-1 rounded-full border border-gray-300 bg-white px-4 py-2 text-sm text-gray-900 placeholder:text-gray-400 outline-none [color-scheme:light] focus:border-red-500"
                />
                <button
                  type="button"
                  onClick={() => askBot({ question: value })}
                  disabled={loading || !value.trim()}
                  aria-label="Gửi câu hỏi"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-red-600 text-white transition hover:bg-red-700 disabled:opacity-50"
                >
                  <Send size={17} />
                </button>
              </footer>
            </>
          ) : (
            /* TAB 2: LIVE CHAT VỚI NHÂN VIÊN HỖ TRỢ */
            <>
              {!user?._id ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-gray-50 p-6 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600">
                    <Headset size={24} />
                  </div>
                  <p className="text-sm font-medium text-gray-800">
                    Đăng nhập để trò chuyện trực tiếp với nhân viên hỗ trợ
                  </p>
                  <p className="text-xs text-gray-500">
                    Hoặc quay lại tab <strong>Trợ lý</strong> để tra cứu nhanh chính sách, mã giảm giá và gợi ý sách.
                  </p>
                  <div className="flex gap-2">
                    <Link
                      to="/login"
                      onClick={() => setOpen(false)}
                      className="rounded-full bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
                    >
                      Đăng nhập
                    </Link>
                    <button
                      type="button"
                      onClick={() => setTab("bot")}
                      className="rounded-full border border-gray-300 bg-white px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-100"
                    >
                      Hỏi Trợ lý
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <main className="flex-1 space-y-3 overflow-y-auto bg-gray-50 p-3.5">
                    {agentMessages.length === 0 && (
                      <p className="pt-10 text-center text-xs text-gray-400">
                        Hãy gửi tin nhắn, nhân viên BookStore sẽ phản hồi sớm nhất.
                      </p>
                    )}
                    {agentMessages.map((msg) => {
                      const mine = msg.senderId === user._id;
                      return (
                        <div key={msg._id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                          <div
                            className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm ${
                              mine
                                ? "rounded-br-sm bg-red-600 text-white"
                                : "rounded-bl-sm bg-white text-gray-800 shadow-sm"
                            }`}
                          >
                            <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                            <span className="mt-1 block text-[10px] opacity-70">
                              {dayjs(msg.createdAt).format("HH:mm DD/MM")}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                    <div ref={agentBottomRef} />
                  </main>

                  <footer className="flex gap-2 border-t border-gray-200 bg-white p-3">
                    <input
                      value={agentValue}
                      onChange={(e) => setAgentValue(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleSendAgent()}
                      placeholder="Nhập tin nhắn gửi nhân viên..."
                      maxLength={1000}
                      className="flex-1 rounded-full border border-gray-300 bg-white px-4 py-2 text-sm text-gray-900 placeholder:text-gray-400 outline-none [color-scheme:light] focus:border-red-500"
                    />
                    <button
                      type="button"
                      onClick={handleSendAgent}
                      disabled={agentSending || !agentValue.trim()}
                      aria-label="Gửi tin nhắn"
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-red-600 text-white transition hover:bg-red-700 disabled:opacity-50"
                    >
                      <Send size={17} />
                    </button>
                  </footer>
                </>
              )}
            </>
          )}
        </div>
      )}

      {/* Nút nổi duy nhất kiểu Tiki Assistant */}
      <button
        type="button"
        onClick={() => {
          setOpen((o) => !o);
          if (!open && tab === "agent") setUnread(0);
        }}
        aria-label="Mở Trợ lý BookStore"
        title="Trợ lý BookStore"
        className="fixed bottom-6 right-6 z-50 flex h-14 items-center gap-2 rounded-full bg-red-600 px-4 text-white shadow-lg transition hover:bg-red-700"
      >
        <Bot size={24} />
        <span className="hidden text-sm font-semibold sm:inline">Trợ lý</span>
        {unread > 0 && !open && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-yellow-400 px-1 text-xs font-bold text-gray-900">
            {unread}
          </span>
        )}
      </button>
    </>
  );
}
