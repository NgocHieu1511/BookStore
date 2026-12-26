// Hybrid Chatbot kiểu Tiki (Trợ lý cá nhân / CSKH):
// Rule-based (kịch bản + nút bấm nhanh) + Tra cứu dữ liệu thật (đơn hàng, mã giảm giá, sách)
// + Fallback AI (Ollama local) + Chuyển tiếp nhân viên hỗ trợ (Human Handoff qua socket.io).
const mongoose = require("mongoose");
const productSearch = require("./productSearch.service");
const paymentModel = require("../models/payment.model");
const couponModel = require("../models/coupon.model");
const categoryModel = require("../models/category.model");

const OLLAMA_HOST = process.env.OLLAMA_HOST || "http://127.0.0.1:11434";
const MODEL = process.env.OLLAMA_MODEL || "bookstore-bot";
const TIMEOUT_MS = Number(process.env.OLLAMA_TIMEOUT_MS) || 60000;

const SYSTEM = `Bạn là trợ lý chăm sóc khách hàng và tư vấn sách của cửa hàng BookStore.
- Chỉ tư vấn dựa trên danh sách sách được cung cấp. Không bịa tên sách, tác giả, giá.
- Khi giới thiệu sách, ghi đúng nguyên tên sách như trong danh sách.
- Nếu khách chỉ chào hỏi hoặc không hỏi về sách, trả lời bình thường, không giới thiệu sách.
- Nếu danh sách không có sách phù hợp, nói thẳng và gợi ý khách thử từ khóa khác.
- Không khẳng định về tồn kho, thời gian giao hàng hay khuyến mãi nếu không có trong dữ liệu.
- Trả lời bằng tiếng Việt, thân thiện, ngắn gọn (tối đa khoảng 5 câu). Không dùng markdown.`;

const vnd = (n) => Number(n || 0).toLocaleString("vi-VN") + "đ";

const ORDER_STATUS_LABEL = {
  pending: "Chờ xác nhận",
  confirmed: "Đã xác nhận",
  shipping: "Đang giao hàng",
  delivered: "Đã giao hàng",
  completed: "Hoàn thành",
  cancelled: "Đã hủy",
};

const PAYMENT_METHOD_LABEL = {
  cod: "Thanh toán khi nhận hàng (COD)",
  vnpay: "VNPay",
  momo: "MoMo",
};

const DEFAULT_QUICK_REPLIES = [
  { label: "📦 Tra cứu đơn hàng", action: "track_order", text: "Tra cứu đơn hàng của tôi" },
  { label: "🎟️ Mã giảm giá", action: "coupons", text: "Có mã giảm giá nào không?" },
  { label: "📚 Sách bán chạy", action: "bestsellers", text: "Gợi ý sách bán chạy" },
  { label: "🔄 Chính sách đổi trả", action: "return_policy", text: "Chính sách đổi trả như thế nào?" },
  { label: "🚚 Vận chuyển & thanh toán", action: "shipping_payment", text: "Phí vận chuyển và thanh toán" },
  { label: "🧑‍💼 Gặp nhân viên hỗ trợ", action: "contact_agent", text: "Tôi muốn gặp nhân viên hỗ trợ" },
];

const FOLLOW_UP_QUICK_REPLIES = [
  { label: "📦 Đơn hàng", action: "track_order", text: "Tra cứu đơn hàng của tôi" },
  { label: "🎟️ Mã giảm giá", action: "coupons", text: "Có mã giảm giá nào không?" },
  { label: "🧑‍💼 Gặp nhân viên", action: "contact_agent", text: "Tôi muốn gặp nhân viên hỗ trợ" },
];

const normalize = (h) => {
  const discount = h.discountProduct || 0;
  return {
    _id: String(h._id),
    name: h.nameProduct,
    author: h.author || h.metadata?.author || "",
    discount,
    finalPrice: h.finalPrice ?? Math.round(h.priceProduct * (1 - discount / 100)),
  };
};

// Từ không giúp ích cho việc tìm sách
const STOP_WORDS = new Set(
  ("xin chào hello hi bạn mình tôi em anh chị ơi ạ nhé với cho giúp gợi ý tư vấn " +
    "tìm kiếm mua muốn cần có không nào gì một vài cuốn quyển sách về được thể loại " +
    "giá bao nhiêu cảm ơn")
    .normalize("NFC")
    .split(" "),
);

const toKeywords = (question) =>
  question
    .normalize("NFC")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w && !STOP_WORDS.has(w))
    .join(" ");

const parseVietnameseNumber = (raw) => {
  const value = raw.replace(/\./g, "").replace(/,/g, ".");
  return Number(value);
};

function parsePriceConstraints(question) {
  const text = question.normalize("NFC").toLowerCase();
  let minPrice;
  let maxPrice;

  const amount = String.raw`(?:\d+(?:[.,]\d+)?)\s*(?:nghìn|ngàn|k|triệu|tr)?`;
  const underMatch = text.match(new RegExp(`(?:dưới|<=|bé hơn|ít hơn)\\s*(${amount})`, "u"));
  const overMatch = text.match(new RegExp(`(?:trên|>=|lớn hơn|nhiều hơn|từ)\\s*(${amount})`, "u"));

  const toVnd = (raw) => {
    const match = raw.match(/(\d+(?:[.,]\d+)?)\s*(nghìn|ngàn|k|triệu|tr)?/u);
    if (!match) return undefined;
    let value = parseVietnameseNumber(match[1]);
    if (/(triệu|tr)/u.test(match[2] || "")) value *= 1000000;
    else if (/(nghìn|ngàn|k)/u.test(match[2] || "")) value *= 1000;
    return value;
  };

  if (underMatch) maxPrice = toVnd(underMatch[1]);
  if (overMatch) minPrice = toVnd(overMatch[1]);
  return { minPrice, maxPrice };
}

function removePriceConstraints(question) {
  return question
    .normalize("NFC")
    .replace(
      /(?:dưới|<=|bé hơn|ít hơn|trên|>=|lớn hơn|nhiều hơn|từ)\s*(?:\d+(?:[.,]\d+)?)\s*(?:nghìn|ngàn|k|triệu|tr)?/giu,
      " ",
    )
    .replace(/\b(?:rẻ|đắt)\b/giu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const isProductQuestion = (question) =>
  /sách|cuốn|quyển|tác giả|giá|tìm|gợi ý|mua|kinh tế|văn học|tiểu thuyết|truyện/u.test(
    question.normalize("NFC").toLowerCase(),
  );

function detectIntent(question, action) {
  if (action) return action;
  const text = (question || "").normalize("NFC").toLowerCase();

  if (/nhân viên|tư vấn viên|admin|chăm sóc khách hàng|cskh|người thật|khiếu nại|báo lỗi|gặp người|hỗ trợ trực tiếp/u.test(text)) {
    return "contact_agent";
  }
  if (/đơn hàng|mã đơn|tra cứu đơn|tình trạng đơn|trạng thái đơn|giao tới đâu|kiểm tra đơn/u.test(text) || /\b[a-f0-9]{24}\b/i.test(text)) {
    return "track_order";
  }
  if (/mã giảm giá|voucher|coupon|khuyến mãi|giảm giá|mã ưu đãi/u.test(text)) {
    return "coupons";
  }
  if (/đổi trả|hoàn tiền|trả hàng|bảo hành|sách lỗi|rách|hư hỏng|hoàn hàng/u.test(text)) {
    return "return_policy";
  }
  if (/vận chuyển|phí ship|giao hàng|ship|thanh toán|cod|vnpay|momo|chuyển khoản/u.test(text)) {
    return "shipping_payment";
  }
  if (/bán chạy|nổi bật|hot nhất|top sách/u.test(text)) {
    return "bestsellers";
  }
  return "";
}

async function handleTrackOrder(question, userId) {
  if (!userId) {
    return {
      answer:
        "Để bảo mật thông tin, bạn vui lòng đăng nhập tài khoản để mình tra cứu đơn hàng của bạn nhé.",
      requireLogin: true,
      quickReplies: [
        { label: "🎟️ Mã giảm giá", action: "coupons", text: "Có mã giảm giá nào không?" },
        { label: "🔄 Chính sách đổi trả", action: "return_policy", text: "Chính sách đổi trả như thế nào?" },
        { label: "🧑‍💼 Gặp nhân viên", action: "contact_agent", text: "Tôi muốn gặp nhân viên hỗ trợ" },
      ],
    };
  }

  const orderIdMatch = (question || "").match(/\b([a-f0-9]{24})\b/i);
  const query = { userId };
  if (orderIdMatch && mongoose.Types.ObjectId.isValid(orderIdMatch[1])) {
    query._id = orderIdMatch[1];
  }

  const docs = await paymentModel
    .find(query)
    .sort({ createdAt: -1 })
    .limit(orderIdMatch ? 1 : 3)
    .lean();

  if (!docs.length) {
    return {
      answer: orderIdMatch
        ? `Mình chưa tìm thấy đơn hàng #${orderIdMatch[1].slice(-6).toUpperCase()} trong tài khoản của bạn. Bạn kiểm tra lại mã đơn giúp mình nhé.`
        : "Tài khoản của bạn hiện chưa có đơn hàng nào. Mình có thể gợi ý vài cuốn sách bán chạy cho bạn nhé!",
      orders: [],
      quickReplies: [
        { label: "📚 Sách bán chạy", action: "bestsellers", text: "Gợi ý sách bán chạy" },
        { label: "🎟️ Mã giảm giá", action: "coupons", text: "Có mã giảm giá nào không?" },
        { label: "🧑‍💼 Gặp nhân viên", action: "contact_agent", text: "Tôi muốn gặp nhân viên hỗ trợ" },
      ],
    };
  }

  const orders = docs.map((d) => ({
    _id: String(d._id),
    shortId: String(d._id).slice(-6).toUpperCase(),
    status: d.status,
    statusLabel: ORDER_STATUS_LABEL[d.status] || d.status,
    paymentMethodLabel: PAYMENT_METHOD_LABEL[d.paymentMethod] || d.paymentMethod,
    finalPrice: d.finalPrice || d.totalPrice || 0,
    createdAt: d.createdAt,
  }));

  const answer = orderIdMatch
    ? `Đây là thông tin đơn hàng #${orders[0].shortId} của bạn:`
    : `Mình tìm thấy ${orders.length} đơn hàng gần nhất của bạn. Bạn bấm vào từng đơn để xem chi tiết nhé:`;

  return {
    answer,
    orders,
    quickReplies: [
      { label: "🔄 Chính sách đổi trả", action: "return_policy", text: "Chính sách đổi trả như thế nào?" },
      { label: "🧑‍💼 Gặp nhân viên hỗ trợ", action: "contact_agent", text: "Tôi muốn gặp nhân viên hỗ trợ" },
    ],
  };
}

async function handleCoupons() {
  const now = new Date();
  const docs = await couponModel
    .find({
      quantity: { $gt: 0 },
      startDate: { $lte: now },
      endDate: { $gte: now },
    })
    .sort({ discount: -1 })
    .limit(5)
    .lean();

  if (!docs.length) {
    return {
      answer: "Hiện cửa hàng chưa có mã giảm giá nào đang hoạt động. Bạn quay lại sau hoặc xem các sách bán chạy nhé!",
      coupons: [],
      quickReplies: [
        { label: "📚 Sách bán chạy", action: "bestsellers", text: "Gợi ý sách bán chạy" },
        { label: "🧑‍💼 Gặp nhân viên", action: "contact_agent", text: "Tôi muốn gặp nhân viên hỗ trợ" },
      ],
    };
  }

  const coupons = docs.map((c) => ({
    _id: String(c._id),
    nameCoupon: c.nameCoupon,
    discount: c.discount,
    minPrice: c.minPrice || 0,
    quantity: c.quantity,
    endDate: c.endDate,
  }));

  return {
    answer: `Hiện có ${coupons.length} mã giảm giá đang áp dụng. Bạn có thể dùng khi thanh toán:`,
    coupons,
    quickReplies: [
      { label: "📚 Sách bán chạy", action: "bestsellers", text: "Gợi ý sách bán chạy" },
      { label: "📦 Tra cứu đơn hàng", action: "track_order", text: "Tra cứu đơn hàng của tôi" },
    ],
  };
}

function handleReturnPolicy() {
  return {
    answer:
      "Chính sách đổi trả tại BookStore:\n" +
      "- Hỗ trợ đổi trả khi sách bị rách, in lỗi, giao sai hoặc thiếu sản phẩm.\n" +
      "- Bạn vui lòng giữ hóa đơn/mã đơn và chụp ảnh tình trạng sách để cửa hàng xử lý nhanh nhất.\n" +
      "- Để gửi yêu cầu đổi trả cụ thể, bạn có thể chuyển sang trò chuyện trực tiếp với nhân viên hỗ trợ nhé.",
    quickReplies: [
      { label: "📦 Tra cứu đơn hàng", action: "track_order", text: "Tra cứu đơn hàng của tôi" },
      { label: "🧑‍💼 Gặp nhân viên hỗ trợ", action: "contact_agent", text: "Tôi muốn gặp nhân viên hỗ trợ" },
    ],
  };
}

function handleShippingPayment() {
  return {
    answer:
      "Thông tin vận chuyển & thanh toán:\n" +
      "- Phương thức thanh toán hỗ trợ: Thanh toán khi nhận hàng (COD), VNPay và MoMo.\n" +
      "- Sau khi đặt hàng, bạn có thể theo dõi trạng thái xử lý & giao hàng trực tiếp trong mục Đơn hàng hoặc hỏi mình ngay tại đây.",
    quickReplies: [
      { label: "📦 Tra cứu đơn hàng", action: "track_order", text: "Tra cứu đơn hàng của tôi" },
      { label: "🎟️ Mã giảm giá", action: "coupons", text: "Có mã giảm giá nào không?" },
      { label: "🧑‍💼 Gặp nhân viên", action: "contact_agent", text: "Tôi muốn gặp nhân viên hỗ trợ" },
    ],
  };
}

function handleContactAgent() {
  return {
    answer:
      "Mình đang chuyển bạn sang kênh trò chuyện trực tiếp với nhân viên hỗ trợ BookStore nhé. Nhân viên sẽ phản hồi bạn sớm nhất!",
    handoff: true,
    quickReplies: FOLLOW_UP_QUICK_REPLIES,
  };
}

async function search(params) {
  try {
    return await productSearch.searchProducts(params);
  } catch (err) {
    console.error("[Chatbot] Meili lỗi, dùng fallback:", err.message);
    return productSearch.fallbackSearch(params);
  }
}

// Cache danh mục 60s để đối chiếu thể loại nhanh khi khách hỏi (vd: "sách kinh tế")
let categoryCache = { items: [], expiresAt: 0 };
async function getCategories() {
  if (Date.now() < categoryCache.expiresAt && categoryCache.items.length) {
    return categoryCache.items;
  }
  const docs = await categoryModel.find().select("_id nameCategory").lean();
  const items = docs
    .map((c) => ({
      _id: String(c._id),
      name: c.nameCategory,
      norm: c.nameCategory.normalize("NFC").toLowerCase().trim(),
    }))
    .filter((c) => c.norm.length >= 2)
    .sort((a, b) => b.norm.length - a.norm.length);
  categoryCache = { items, expiresAt: Date.now() + 60_000 };
  return items;
}

async function matchCategoryFromQuestion(question) {
  const text = (question || "").normalize("NFC").toLowerCase();
  const categories = await getCategories();
  // Khớp theo tên danh mục dài nhất trước (tránh khớp nhầm tên ngắn)
  return categories.find((c) => text.includes(c.norm)) || null;
}

async function findProducts(question) {
  const constraints = parsePriceConstraints(question);
  const withoutPrice = removePriceConstraints(question);
  const matchedCategory = await matchCategoryFromQuestion(withoutPrice);

  const filterByPrice = (hits) =>
    hits
      .map(normalize)
      .filter(
        (p) =>
          (constraints.minPrice === undefined || p.finalPrice >= constraints.minPrice) &&
          (constraints.maxPrice === undefined || p.finalPrice <= constraints.maxPrice),
      );

  // 1. Nếu câu hỏi khớp đúng tên danh mục trong DB -> lọc chặt theo categoryId
  if (matchedCategory) {
    const cleanedWithoutCat = withoutPrice
      .normalize("NFC")
      .toLowerCase()
      .replace(matchedCategory.norm, " ");
    const remainingQ = toKeywords(cleanedWithoutCat);

    const res = await search({
      q: remainingQ,
      page: 1,
      limit: 5,
      categoryId: matchedCategory._id,
      ...(remainingQ ? {} : { sort: "bestseller" }),
      ...constraints,
    });
    const products = filterByPrice(res.hits);
    return {
      products,
      matched: products.length > 0,
      constraints,
      category: matchedCategory,
    };
  }

  // 2. Không khớp danh mục -> tìm theo từ khóa như cũ
  const q = toKeywords(withoutPrice);
  if (q) {
    const res = await search({ q, page: 1, limit: 5, ...constraints });
    const products = filterByPrice(res.hits);
    if (products.length) return { products, matched: true, constraints, category: null };
  }

  const res = await search({ q: "", page: 1, limit: 5, sort: "bestseller", ...constraints });
  const products = filterByPrice(res.hits);
  if (!q && (constraints.minPrice !== undefined || constraints.maxPrice !== undefined) && products.length) {
    return { products, matched: true, constraints, category: null };
  }
  return { products, matched: false, constraints, category: null };
}

const clean = (s) => s.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();

// Chỉ giữ những cuốn mà câu trả lời thật sự nhắc tên
function mentionedProducts(answer, products) {
  const text = clean(answer);
  return products.filter((p) => {
    const full = clean(p.name);
    const main = full.split(/ - | – |:|\(/)[0].trim();
    return text.includes(full) || (main.length >= 6 && text.includes(main));
  });
}

function toMessages(history) {
  const past = history
    .slice(-6)
    .filter((m) => m && typeof m.text === "string" && m.text.trim())
    .map((m) => ({
      role: m.sender === "user" ? "user" : "assistant",
      content: m.text.slice(0, 500),
    }));
  while (past.length && past[0].role === "assistant") past.shift();
  return past;
}

async function callOllama(messages) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(`${OLLAMA_HOST}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: ctrl.signal,
      body: JSON.stringify({
        model: MODEL,
        messages,
        stream: false,
        keep_alive: "30m",
        options: { temperature: 0.3, num_ctx: 4096 },
      }),
    });
    if (!r.ok) throw new Error(`Ollama ${r.status}: ${(await r.text()).slice(0, 200)}`);
    const data = await r.json();
    return (data.message?.content || "").replace(/<think>[\s\S]*?<\/think>/g, "").trim();
  } finally {
    clearTimeout(timer);
  }
}

async function askChatbot({ question = "", history = [], action = "", userId = null }) {
  // 1. Luồng Rule-based / Quick Action (nhanh, chính xác, kiểu Tiki)
  const intent = detectIntent(question, action);
  if (intent === "contact_agent") return handleContactAgent();
  if (intent === "track_order") return handleTrackOrder(question, userId);
  if (intent === "coupons") return handleCoupons();
  if (intent === "return_policy") return handleReturnPolicy();
  if (intent === "shipping_payment") return handleShippingPayment();
  if (intent === "bestsellers") {
    const res = await search({ q: "", page: 1, limit: 5, sort: "bestseller" });
    const products = res.hits.map(normalize).slice(0, 3);
    if (!products.length) {
      return {
        answer: "Hiện chưa có dữ liệu sách bán chạy. Bạn thử nhập tên sách muốn tìm nhé.",
        products: [],
        quickReplies: FOLLOW_UP_QUICK_REPLIES,
      };
    }
    return {
      answer: `Gợi ý ${products.length} cuốn sách bán chạy tại BookStore:`,
      products,
      quickReplies: FOLLOW_UP_QUICK_REPLIES,
    };
  }

  // 2. Luồng tìm kiếm sách trực tiếp
  if (isProductQuestion(question)) {
    const { products, matched, constraints, category } = await findProducts(question);
    if (!matched || !products.length) {
      const range =
        constraints.maxPrice !== undefined
          ? ` dưới ${vnd(constraints.maxPrice)}`
          : constraints.minPrice !== undefined
            ? ` từ ${vnd(constraints.minPrice)}`
            : "";
      const catText = category ? ` thuộc thể loại "${category.name}"` : "";
      return {
        answer: `Mình chưa tìm thấy sách phù hợp${catText}${range}. Bạn thử đổi từ khóa hoặc chọn chủ đề bên dưới nhé.`,
        products: [],
        quickReplies: DEFAULT_QUICK_REPLIES,
      };
    }

    const displayed = products.slice(0, 5);
    const catText = category ? ` thuộc thể loại "${category.name}"` : "";
    const answer = `Mình tìm thấy ${displayed.length} cuốn${catText} phù hợp:\n${displayed
      .map((p, i) => `${i + 1}. ${p.name}${p.author ? ` - ${p.author}` : ""} - ${vnd(p.finalPrice)}`)
      .join("\n")}`;
    return {
      answer,
      products: displayed,
      quickReplies: FOLLOW_UP_QUICK_REPLIES,
    };
  }

  // 3. Fallback AI (Ollama local) cho các câu hỏi hội thoại tự do
  const { products } = await findProducts(question);
  const context = products
    .map(
      (p, i) =>
        `${i + 1}. "${p.name}"${p.author ? ` - ${p.author}` : ""} - giá ${vnd(p.finalPrice)}` +
        (p.discount ? ` (đang giảm ${p.discount}%)` : ""),
    )
    .join("\n");

  const label = "Sách bán chạy (chỉ giới thiệu nếu khách muốn gợi ý)";
  const messages = [
    { role: "system", content: SYSTEM },
    ...toMessages(history),
    { role: "user", content: `${label}:\n${context}\n\nCâu hỏi của khách: ${question}` },
  ];

  let answer = "";
  try {
    answer = await callOllama(messages);
  } catch (err) {
    console.error("[Chatbot] Ollama lỗi:", err.message);
    return {
      answer:
        "Hiện trợ lý AI đang bận. Bạn có thể chọn nhanh chủ đề bên dưới hoặc chuyển sang chat trực tiếp với nhân viên hỗ trợ nhé!",
      products: [],
      quickReplies: DEFAULT_QUICK_REPLIES,
    };
  }

  return {
    answer: answer || "Xin lỗi, mình chưa trả lời được câu này. Bạn chọn chủ đề bên dưới hoặc hỏi nhân viên hỗ trợ nhé.",
    products: mentionedProducts(answer, products).slice(0, 3),
    quickReplies: FOLLOW_UP_QUICK_REPLIES,
  };
}

module.exports = { askChatbot, DEFAULT_QUICK_REPLIES };
