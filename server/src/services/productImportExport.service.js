const fs = require("fs");
const path = require("path");
const { Readable } = require("stream");
const ExcelJS = require("exceljs");
const { XMLParser, XMLBuilder } = require("fast-xml-parser");
const cloudinary = require("../config/Cloudinary");

const MAX_IMAGES_PER_ROW = 10;

// ---------- ẢNH TỪ THƯ MỤC TRÊN MÁY ----------
// Chỉ dùng được khi server chạy trên CHÍNH máy chứa ảnh.
// Nếu đặt IMPORT_IMAGE_DIR trong .env thì chỉ cho đọc ảnh nằm trong thư mục đó
// (đường dẫn tương đối sẽ tính từ thư mục này).
const LOCAL_IMAGE_EXT = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);
const MAX_LOCAL_IMAGE_BYTES = 10 * 1024 * 1024; // 10MB

const isUrl = (u) => /^https?:\/\//i.test(u);

// Bỏ dấu nháy (Windows "Copy as path" tự thêm) và tiền tố file://
const cleanPath = (u) =>
  u.replace(/^["']|["']$/g, "").replace(/^file:\/\/\/?/i, "").trim();

function resolveLocalImage(input) {
  const raw = cleanPath(input);
  const baseDir = process.env.IMPORT_IMAGE_DIR
    ? path.resolve(process.env.IMPORT_IMAGE_DIR)
    : null;

  if (!baseDir && !path.isAbsolute(raw)) {
    throw new Error(`"${input}" không phải URL hoặc đường dẫn tuyệt đối`);
  }
  const full = baseDir ? path.resolve(baseDir, raw) : path.resolve(raw);

  if (baseDir) {
    const rel = path.relative(baseDir, full);
    if (rel.startsWith("..") || path.isAbsolute(rel)) {
      throw new Error(`Ảnh phải nằm trong thư mục ${baseDir}`);
    }
  }
  if (!LOCAL_IMAGE_EXT.has(path.extname(full).toLowerCase())) {
    throw new Error(`"${input}" không phải file ảnh (jpg, png, webp, gif)`);
  }
  let st;
  try { st = fs.statSync(full); }
  catch { throw new Error(`Không tìm thấy file ảnh "${input}" trên máy chạy server`); }
  if (!st.isFile()) throw new Error(`"${input}" không phải file`);
  if (st.size > MAX_LOCAL_IMAGE_BYTES) throw new Error(`Ảnh "${input}" lớn hơn 10MB`);
  return full;
}

const KEYS = [
  "nameProduct", "priceProduct", "discountProduct", "stockProduct",
  "descriptionProduct", "category", "images", "metadata",
];

// Cột dùng cho file nhập mẫu: không có tồn kho (tồn kho chỉ đổi qua mục Kho Hàng)
const IMPORT_KEYS = KEYS.filter((k) => k !== "stockProduct");

const FORMATS = {
  xlsx: { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  csv: { mime: "text/csv; charset=utf-8" },
  json: { mime: "application/json" },
  xml: { mime: "application/xml" },
};

// Sản phẩm trong DB -> 1 dòng phẳng
const toRow = (p) => ({
  nameProduct: p.nameProduct,
  priceProduct: p.priceProduct,
  discountProduct: p.discountProduct ?? 0,
  stockProduct: p.stockProduct ?? 0,
  descriptionProduct: p.descriptionProduct,
  category: p.categoryProduct?.nameCategory || "",
  images: (p.imagesProduct || []).join("|"),
  metadata: p.metadata ?? {},
});

// ---------- XUẤT ----------
async function buildFile(rows, format, keys = KEYS) {
  if (format === "json") {
    return Buffer.from(JSON.stringify(rows, null, 2), "utf8");
  }

  // xlsx / csv / xml: metadata là object nên đổi thành chuỗi JSON
  const flat = rows.map((r) => ({ ...r, metadata: JSON.stringify(r.metadata ?? {}) }));

  if (format === "xml") {
    const builder = new XMLBuilder({ format: true, ignoreAttributes: true });
    const xml = builder.build({ products: { product: flat } });
    return Buffer.from('<?xml version="1.0" encoding="UTF-8"?>\n' + xml, "utf8");
  }

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Products");
  ws.columns = keys.map((key) => ({
    header: key,
    key,
    width: key === "descriptionProduct" || key === "images" ? 50 : 20,
  }));
  flat.forEach((r) => ws.addRow(r));
  ws.getRow(1).font = { bold: true };

  if (format === "csv") {
    const csv = await wb.csv.writeBuffer();
    return Buffer.concat([Buffer.from("\uFEFF"), Buffer.from(csv)]); // BOM để Excel đọc đúng tiếng Việt
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}

// ---------- ĐỌC FILE NHẬP ----------
const cellValue = (v) => {
  if (v && typeof v === "object") {
    if (v.richText) return v.richText.map((t) => t.text).join("");
    if (v.text !== undefined) return v.text;     // ô có hyperlink
    if (v.result !== undefined) return v.result; // ô có công thức
  }
  return v;
};

function sheetToRows(ws) {
  const headers = [];
  ws.getRow(1).eachCell((cell, col) => {
    headers[col] = String(cellValue(cell.value) ?? "").replace(/^\uFEFF/, "").trim();
  });

  const rows = [];
  ws.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const obj = {};
    headers.forEach((h, col) => {
      if (h) obj[h] = cellValue(row.getCell(col).value);
    });
    const empty = Object.values(obj).every((v) => v === null || v === undefined || v === "");
    if (!empty) rows.push(obj);
  });
  return rows;
}

async function parseFile(file) {
  const ext = path.extname(file.originalname).toLowerCase();

  if (ext === ".json") {
    const data = JSON.parse(file.buffer.toString("utf8"));
    return Array.isArray(data) ? data : data.products || [];
  }

  if (ext === ".xml") {
    // parseTagValue: false -> giữ mọi giá trị là chuỗi, tự ép kiểu ở bước kiểm tra
    const obj = new XMLParser({ parseTagValue: false }).parse(file.buffer.toString("utf8"));
    const list = obj?.products?.product;
    return list ? [].concat(list) : [];
  }

  const wb = new ExcelJS.Workbook();
  if (ext === ".xlsx") {
    await wb.xlsx.load(file.buffer);
    return sheetToRows(wb.worksheets[0]);
  }
  if (ext === ".csv") {
    const ws = await wb.csv.read(Readable.from(file.buffer));
    return sheetToRows(ws);
  }
  throw new Error("Chỉ hỗ trợ .xlsx, .csv, .json, .xml");
}

// ---------- KIỂM TRA 1 DÒNG ----------
const str = (v) => (v === undefined || v === null ? "" : String(v).trim());

function toNumber(v, label, { required = false, integer = false, def = 0 } = {}) {
  if (str(v) === "") {
    if (required) throw new Error(`Thiếu ${label}`);
    return def;
  }
  const n = Number(str(v));
  if (!Number.isFinite(n) || n < 0 || (integer && !Number.isInteger(n))) {
    throw new Error(`${label} không hợp lệ`);
  }
  return n;
}

// Trả về object đúng schema product, hoặc throw Error có thông báo tiếng Việt
function normalizeRow(raw, categoryMap) {
  const nameProduct = str(raw.nameProduct);
  if (!nameProduct) throw new Error("Thiếu tên sản phẩm");

  const descriptionProduct = str(raw.descriptionProduct);
  if (!descriptionProduct) throw new Error("Thiếu mô tả");

  const categoryName = str(raw.category);
  const categoryProduct = categoryMap.get(categoryName.toLowerCase());
  if (!categoryProduct) throw new Error(`Không tìm thấy danh mục "${categoryName}"`);

  const imagesProduct = (Array.isArray(raw.images) ? raw.images : str(raw.images).split(/[|\n]/))
    .map(str)
    .filter(Boolean);
  if (!imagesProduct.length) {
    throw new Error("Cần ít nhất 1 ảnh (URL http/https hoặc đường dẫn file trên máy)");
  }
  if (imagesProduct.length > MAX_IMAGES_PER_ROW) {
    throw new Error(`Mỗi sản phẩm tối đa ${MAX_IMAGES_PER_ROW} ảnh`);
  }
  // Kiểm tra sớm: đường dẫn nào sai thì báo lỗi dòng đó, chưa upload gì cả
  imagesProduct.forEach((u) => { if (!isUrl(u)) resolveLocalImage(u); });

  let metadata = raw.metadata;
  if (typeof metadata === "string") {
    if (metadata.trim() === "") metadata = {};
    else {
      try { metadata = JSON.parse(metadata); }
      catch { throw new Error("metadata không phải JSON hợp lệ"); }
    }
  }

  return {
    nameProduct,
    descriptionProduct,
    categoryProduct,
    imagesProduct,
    metadata: metadata ?? {},
    priceProduct: toNumber(raw.priceProduct, "giá", { required: true }),
    discountProduct: toNumber(raw.discountProduct, "giảm giá"),
    stockProduct: 0, // bỏ qua cột tồn kho trong file; muốn có hàng thì nhập kho ở mục Kho Hàng
  };
}

// ---------- ĐƯA ẢNH LÊN CLOUDINARY ----------
// URL đã nằm trong Cloudinary của chính mình (vd: file xuất ra rồi nhập lại) -> giữ nguyên.
const isOwnCloudinary = (u) => {
  try {
    const { hostname, pathname } = new URL(u);
    return (
      hostname === "res.cloudinary.com" &&
      pathname.startsWith(`/${process.env.CLOUDINARY_CLOUD_NAME}/`)
    );
  } catch {
    return false;
  }
};

// Với mỗi URL ngoài: nhờ Cloudinary tự tải về (server không tự fetch URL -> tránh SSRF).
// Với đường dẫn file trên máy: đọc từ đĩa rồi upload.
// Nếu 1 ảnh lỗi: xóa các ảnh vừa đẩy của dòng này rồi báo lỗi, không để ảnh mồ côi.
async function uploadImagesFromUrls(urls) {
  const result = [];
  const uploadedPublicIds = [];
  try {
    for (const u of urls) {
      if (isUrl(u) && isOwnCloudinary(u)) {
        result.push(u);
        continue;
      }
      // URL ngoài -> Cloudinary tự tải; file trên máy -> upload từ đường dẫn đã kiểm tra
      const source = isUrl(u) ? u : resolveLocalImage(u);
      const r = await cloudinary.uploader.upload(source, {
        folder: "products",
        resource_type: "image",
      });
      uploadedPublicIds.push(r.public_id);
      result.push(r.url);
    }
    return result;
  } catch (e) {
    await Promise.all(
      uploadedPublicIds.map((id) => cloudinary.uploader.destroy(id).catch(() => {})),
    );
    throw new Error(`không tải được ảnh (${e?.error?.message || e?.message || "lỗi không rõ"})`);
  }
}

module.exports = {
  KEYS, IMPORT_KEYS, FORMATS, toRow, buildFile, parseFile, normalizeRow, uploadImagesFromUrls,
};