// Chatbot dùng model chạy LOCAL qua Ollama (không cần API key).
// Thay thế hoàn toàn file server/src/services/chatbot.service.js
const productSearch = require("./productSearch.service");

const OLLAMA_HOST = process.env.OLLAMA_HOST || "http://127.0.0.1:11434";
const MODEL = process.env.OLLAMA_MODEL || "bookstore-bot";
const TIMEOUT_MS = Number(process.env.OLLAMA_TIMEOUT_MS) || 60000;

const SYSTEM = `Bạn là trợ lý bán sách của cửa hàng BookStore.
- Chỉ tư vấn dựa trên danh sách sách được cung cấp. Không bịa tên sách, tác giả, giá.
- Khi giới thiệu sách, ghi đúng nguyên tên sách như trong danh sách.
- Nếu khách chỉ chào hỏi hoặc không hỏi về sách, trả lời bình thường, không giới thiệu sách.
- Nếu danh sách không có sách phù hợp, nói thẳng và gợi ý khách thử từ khóa khác.
- Không khẳng định về tồn kho, thời gian giao hàng hay khuyến mãi nếu không có trong dữ liệu.
- Trả lời bằng tiếng Việt, thân thiện, ngắn gọn (tối đa khoảng 5 câu). Không dùng markdown.`;

const vnd = (n) => Number(n).toLocaleString("vi-VN") + "đ";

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
    .replace(/(?:dưới|<=|bé hơn|ít hơn|trên|>=|lớn hơn|nhiều hơn|từ)\s*(?:\d+(?:[.,]\d+)?)\s*(?:nghìn|ngàn|k|triệu|tr)?/giu, " ")
    .replace(/\b(?:rẻ|đắt)\b/giu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const isProductQuestion = (question) =>
  /sách|cuốn|quyển|tác giả|giá|tìm|gợi ý|mua|kinh tế|văn học|tiểu thuyết|truyện/u.test(
    question.normalize("NFC").toLowerCase(),
  );

async function search(params) {
  try {
    return await productSearch.searchProducts(params);
  } catch (err) {
    console.error("[Chatbot] Meili lỗi, dùng fallback:", err.message);
    return productSearch.fallbackSearch(params);
  }
}

async function findProducts(question) {
  const constraints = parsePriceConstraints(question);
  const q = toKeywords(removePriceConstraints(question));
  if (q) {
    const res = await search({ q, page: 1, limit: 5, ...constraints });
    const products = res.hits
      .map(normalize)
      .filter((p) =>
        (constraints.minPrice === undefined || p.finalPrice >= constraints.minPrice) &&
        (constraints.maxPrice === undefined || p.finalPrice <= constraints.maxPrice));
    if (products.length) return { products, matched: true, constraints };
  }
  const res = await search({ q: "", page: 1, limit: 5, sort: "bestseller", ...constraints });
  const products = res.hits
    .map(normalize)
    .filter((p) =>
      (constraints.minPrice === undefined || p.finalPrice >= constraints.minPrice) &&
      (constraints.maxPrice === undefined || p.finalPrice <= constraints.maxPrice));
  if (!q && (constraints.minPrice !== undefined || constraints.maxPrice !== undefined) && products.length) {
    return { products, matched: true, constraints };
  }
  return { products, matched: false, constraints };
}

const clean = (s) => s.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();

// Chỉ giữ những cuốn mà câu trả lời thật sự nhắc tên
function mentionedProducts(answer, products) {
  const text = clean(answer);
  return products.filter((p) => {
    const full = clean(p.name);
    // Phần tên chính, trước " - ", ":" hoặc "("
    const main = full.split(/ - | – |:|\(/)[0].trim();
    return text.includes(full) || (main.length >= 6 && text.includes(main));
  });
}

// Ollama dùng role: system | user | assistant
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
        keep_alive: "30m", // giữ model trong RAM, các câu sau trả lời nhanh hơn
        options: { temperature: 0.3, num_ctx: 4096 },
      }),
    });
    if (!r.ok) throw new Error(`Ollama ${r.status}: ${(await r.text()).slice(0, 200)}`);
    const data = await r.json();
    // Một số model (qwen3...) in phần suy nghĩ trong <think>...</think> -> loại bỏ
    return (data.message?.content || "").replace(/<think>[\s\S]*?<\/think>/g, "").trim();
  } finally {
    clearTimeout(timer);
  }
}

async function askChatbot({ question, history = [] }) {
  if (isProductQuestion(question)) {
    const { products, matched, constraints } = await findProducts(question);
    if (!matched || !products.length) {
      const range = constraints.maxPrice !== undefined
        ? ` dưới ${vnd(constraints.maxPrice)}`
        : constraints.minPrice !== undefined
          ? ` từ ${vnd(constraints.minPrice)}`
          : "";
      return {
        answer: `Mình chưa tìm thấy sách phù hợp${range}. Bạn thử đổi từ khóa hoặc điều kiện giá nhé.`,
        products: [],
      };
    }

    const answer = `Mình tìm thấy ${products.length} cuốn phù hợp:\n${products.slice(0, 3).map((p, i) =>
      `${i + 1}. ${p.name}${p.author ? ` - ${p.author}` : ""} - ${vnd(p.finalPrice)}`
    ).join("\n")}`;
    return { answer, products: products.slice(0, 3) };
  }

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
    // Ollama chưa bật / model chưa tải / quá thời gian -> không làm sập chatbot
    console.error("[Chatbot] Ollama lỗi:", err.message);
    return {
      answer: "Hiện trợ lý AI đang bận, mình gợi ý nhanh vài cuốn có thể phù hợp với bạn bên dưới nhé.",
      products: products.slice(0, 3),
    };
  }

  return {
    answer: answer || "Xin lỗi, mình chưa trả lời được câu này. Bạn hỏi lại giúp mình nhé.",
    products: mentionedProducts(answer, products).slice(0, 3),
  };
}

module.exports = { askChatbot };