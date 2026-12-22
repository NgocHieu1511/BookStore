import { useEffect, useMemo, useRef, useState } from "react";
import { MessageCircle, Search, Send } from "lucide-react";
import dayjs from "dayjs";
import { useStore } from "../../../../hooks/useStore";
import {
  requestCreateMessage,
  requestGetConversations,
  requestGetMessages,
} from "../../../../config/messageRequest";

const addUnique = (list, msg) => (list.some((m) => m._id === msg._id) ? list : [...list, msg]);

// Bỏ dấu tiếng Việt để tìm kiếm không phân biệt dấu
const normalize = (text = "") =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();

// Giờ hiển thị ở danh sách: hôm nay -> HH:mm, hôm qua -> "Hôm qua", còn lại -> ngày
const formatListTime = (iso) => {
  if (!iso) return "";
  const d = dayjs(iso);
  const now = dayjs();
  if (d.isSame(now, "day")) return d.format("HH:mm");
  if (d.isSame(now.subtract(1, "day"), "day")) return "Hôm qua";
  return d.format(d.isSame(now, "year") ? "DD/MM" : "DD/MM/YYYY");
};

const FILTERS = [
  { value: "all", label: "Tất cả" },
  { value: "unread", label: "Chưa đọc" },
];

function Avatar({ user, size = 44 }) {
  const style = { width: size, height: size };
  return user?.avatar ? (
    <img
      src={user.avatar}
      alt=""
      style={style}
      className="rounded-full border border-gray-200 object-cover"
    />
  ) : (
    <div
      style={{ ...style, fontSize: size * 0.4 }}
      className="flex items-center justify-center rounded-full bg-emerald-700 font-semibold text-white shadow-sm"
    >
      {user?.fullName?.charAt(0)?.toUpperCase() || "?"}
    </div>
  );
}

export default function Message() {
  const { socket } = useStore();

  const [conversations, setConversations] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [selectedId, setSelectedId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadedId, setLoadedId] = useState(null); // id cuộc trò chuyện đã tải xong tin nhắn
  const [value, setValue] = useState("");
  const [sending, setSending] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const bottomRef = useRef(null);
  const selectedIdRef = useRef(null);

  // 1. Tải danh sách khách đã nhắn
  useEffect(() => {
    document.title = "Tin nhắn";
    let ignore = false;
    requestGetConversations()
      .then((res) => {
        if (ignore) return;
        setConversations(res.metadata);
        if (res.metadata.length > 0) setSelectedId(res.metadata[0]._id);
      })
      .catch(console.error)
      .finally(() => {
        if (!ignore) setLoadingList(false);
      });
    return () => {
      ignore = true;
    };
  }, []);

  // 2. Đổi khách -> tải tin nhắn của khách đó
  useEffect(() => {
    selectedIdRef.current = selectedId;
    if (!selectedId) return;

    let ignore = false;
    requestGetMessages(selectedId)
      .then((res) => {
        if (!ignore) setMessages(res.metadata);
      })
      .catch(console.error)
      .finally(() => {
        if (!ignore) setLoadedId(selectedId);
      });
    return () => {
      ignore = true;
    };
  }, [selectedId]);

  // 3. Realtime
  useEffect(() => {
    if (!socket) return;

    const onNewMessage = (msg) => {
      // Khách nhắn: receiverId = null -> khách là senderId. Admin nhắn: khách là receiverId.
      const customerId = msg.receiverId || msg.senderId;

      if (customerId === selectedIdRef.current) {
        setMessages((prev) => addUnique(prev, msg));
      }
      setConversations((prev) => {
        const found = prev.find((c) => c._id === customerId);
        if (!found) return prev; // hội thoại mới sẽ được thêm bởi newUserMessage
        const hasNew = found.hasNew || (!msg.receiverId && customerId !== selectedIdRef.current);
        return [
          { ...found, lastMessage: msg.content, lastAt: msg.createdAt, hasNew },
          ...prev.filter((c) => c._id !== customerId),
        ];
      });
    };

    const onNewUserMessage = (user) => {
      setConversations((prev) =>
        prev.some((c) => c._id === user._id)
          ? prev
          : [{ ...user, lastMessage: "", lastAt: new Date().toISOString(), hasNew: true }, ...prev],
      );
    };

    socket.on("newMessage", onNewMessage);
    socket.on("newUserMessage", onNewUserMessage);
    return () => {
      socket.off("newMessage", onNewMessage);
      socket.off("newUserMessage", onNewUserMessage);
    };
  }, [socket]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const selectConversation = (id) => {
    setSelectedId(id);
    setConversations((prev) => prev.map((c) => (c._id === id ? { ...c, hasNew: false } : c)));
  };

  const handleSend = async (e) => {
    e.preventDefault();
    const content = value.trim();
    if (!content || !selectedId || sending) return;

    setSending(true);
    try {
      const res = await requestCreateMessage({ content, receiverId: selectedId });
      setMessages((prev) => addUnique(prev, res.metadata));
      setValue("");
    } catch (error) {
      console.error(error);
    } finally {
      setSending(false);
    }
  };

  const current = conversations.find((c) => c._id === selectedId);
  const loadingMessages = selectedId !== null && loadedId !== selectedId;
  const unreadCount = conversations.filter((c) => c.hasNew).length;

  // Lọc theo tab và từ khóa
  const visibleConversations = useMemo(() => {
    const keyword = normalize(search);
    return conversations.filter((c) => {
      if (filter === "unread" && !c.hasNew) return false;
      if (!keyword) return true;
      return normalize(c.fullName).includes(keyword) || normalize(c.lastMessage).includes(keyword);
    });
  }, [conversations, search, filter]);

  return (
    <section className="flex h-screen w-full overflow-hidden bg-gray-50">
      {/* DANH SÁCH HỘI THOẠI */}
      <aside className="flex w-80 shrink-0 flex-col border-r border-gray-200 bg-white lg:w-96">
        <div className="border-b border-gray-100 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold text-gray-900">Tin nhắn</h2>
            <span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
              {conversations.length} cuộc trò chuyện
            </span>
          </div>

          <div className="relative">
            <label htmlFor="conversation-search" className="sr-only">
              Tìm kiếm cuộc trò chuyện
            </label>
            <Search
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              id="conversation-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm kiếm cuộc trò chuyện..."
              className="w-full rounded-lg border border-gray-200 bg-gray-50 py-2 pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-400 transition-all focus:border-[#c92127] focus:outline-none focus:ring-2 focus:ring-[#c92127]/20"
            />
          </div>

          <div className="mt-3 flex items-center gap-2" role="tablist" aria-label="Lọc cuộc trò chuyện">
            {FILTERS.map((f) => {
              const active = filter === f.value;
              return (
                <button
                  key={f.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(f.value)}
                  className={`flex-1 rounded-md py-1.5 text-xs transition-colors ${
                    active
                      ? "bg-[#FFF0EE] font-semibold text-[#c92127]"
                      : "font-medium text-gray-600 hover:bg-gray-100"
                  }`}
                >
                  {f.label}
                  {f.value === "unread" && unreadCount > 0 ? ` (${unreadCount})` : ""}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {loadingList ? (
            [0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-3 border-b border-gray-100 p-4" aria-hidden="true">
                <div className="h-11 w-11 shrink-0 animate-pulse rounded-full bg-gray-100" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-2/3 animate-pulse rounded bg-gray-100" />
                  <div className="h-3 w-1/2 animate-pulse rounded bg-gray-100" />
                </div>
              </div>
            ))
          ) : visibleConversations.length === 0 ? (
            <p className="p-6 text-center text-sm text-gray-400">
              {conversations.length === 0
                ? "Chưa có cuộc trò chuyện nào"
                : filter === "unread" && !search.trim()
                  ? "Không có tin nhắn chưa đọc"
                  : "Không tìm thấy cuộc trò chuyện phù hợp"}
            </p>
          ) : (
            <ul>
              {visibleConversations.map((c) => {
                const active = selectedId === c._id;
                return (
                  <li key={c._id} className="border-b border-gray-100">
                    <button
                      type="button"
                      onClick={() => selectConversation(c._id)}
                      aria-current={active ? "true" : undefined}
                      className={`flex w-full items-center gap-3 border-l-4 p-4 text-left transition-colors ${
                        active
                          ? "border-[#c92127] bg-[#FFF0EE]"
                          : "border-transparent bg-white hover:bg-gray-50"
                      }`}
                    >
                      <Avatar user={c} />
                      <div className="min-w-0 flex-1">
                        <div className="mb-0.5 flex items-center justify-between gap-2">
                          <h3
                            className={`truncate text-sm text-gray-900 ${
                              c.hasNew ? "font-bold" : "font-semibold"
                            }`}
                          >
                            {c.fullName}
                          </h3>
                          <span className="shrink-0 text-[11px] text-gray-400">
                            {formatListTime(c.lastAt)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <p
                            className={`truncate text-xs ${
                              c.hasNew ? "font-semibold text-gray-900" : "text-gray-500"
                            }`}
                          >
                            {c.lastMessage}
                          </p>
                          {c.hasNew && (
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#c92127]"
                              aria-label="Tin nhắn chưa đọc"
                            />
                          )}
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>

      {/* KHUNG CHAT */}
      <div className="flex min-w-0 flex-1 flex-col bg-gray-50">
        {current ? (
          <>
            <header className="flex h-16 shrink-0 items-center gap-3 border-b border-gray-200 bg-white px-6">
              <Avatar user={current} size={40} />
              <div className="min-w-0">
                <h3 className="truncate text-sm font-bold text-gray-900">{current.fullName}</h3>
                <p className="text-xs text-gray-500">Khách hàng</p>
              </div>
            </header>

            <main className="flex-1 space-y-4 overflow-y-auto p-6">
              {loadingMessages ? (
                <p className="py-10 text-center text-sm text-gray-400">Đang tải tin nhắn...</p>
              ) : messages.length === 0 ? (
                <p className="py-10 text-center text-sm text-gray-400">Chưa có tin nhắn nào</p>
              ) : (
                messages.map((msg) => {
                  const fromCustomer = msg.senderId === selectedId;
                  return (
                    <div key={msg._id} className={`flex ${fromCustomer ? "justify-start" : "justify-end"}`}>
                      <div
                        className={`max-w-[75%] px-4 py-2.5 shadow-sm md:max-w-lg ${
                          fromCustomer
                            ? "rounded-2xl rounded-tl-sm border border-gray-200 bg-white text-gray-800"
                            : "rounded-2xl rounded-tr-sm bg-[#c92127] text-white"
                        }`}
                      >
                        <p className="whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">
                          {msg.content}
                        </p>
                        <span
                          className={`mt-1 block text-[11px] ${
                            fromCustomer ? "text-gray-400" : "text-right text-white/80"
                          }`}
                        >
                          {dayjs(msg.createdAt).format("HH:mm DD/MM")}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </main>

            <footer className="shrink-0 border-t border-gray-200 bg-white p-4">
              <form onSubmit={handleSend} className="flex items-center gap-2">
                <label htmlFor="message-input" className="sr-only">
                  Nhập tin nhắn
                </label>
                <input
                  id="message-input"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder="Nhập tin nhắn..."
                  maxLength={1000}
                  autoComplete="off"
                  className="flex-1 rounded-full border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 transition-all focus:border-[#c92127] focus:outline-none focus:ring-2 focus:ring-[#c92127]/20"
                />
                <button
                  type="submit"
                  title="Gửi tin nhắn"
                  aria-label="Gửi tin nhắn"
                  disabled={!value.trim() || sending}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#c92127] text-white shadow-sm transition-colors hover:bg-[#a81b20] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Send size={18} className="translate-x-px" />
                </button>
              </form>
            </footer>
          </>
        ) : (
          <div className="m-auto flex flex-col items-center gap-3 text-gray-400">
            <MessageCircle size={44} strokeWidth={1.5} aria-hidden="true" />
            <p className="text-sm">
              {loadingList
                ? "Đang tải..."
                : conversations.length === 0
                  ? "Chưa có cuộc trò chuyện nào"
                  : "Chọn một cuộc trò chuyện để bắt đầu"}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}