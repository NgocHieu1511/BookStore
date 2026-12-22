const fs = require("fs");
const path = require("path");
const { Readable } = require("stream");
const ExcelJS = require("exceljs");
const { XMLParser, XMLBuilder } = require("fast-xml-parser");
const cloudinary = require("../config/Cloudinary");

const KEYS = ["nameCategory", "imageCategory"];

const FORMATS = {
  xlsx: { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  csv: { mime: "text/csv; charset=utf-8" },
  json: { mime: "application/json" },
  xml: { mime: "application/xml" },
};

const toRow = (category) => ({
  nameCategory: category.nameCategory,
  imageCategory: category.imageCategory,
});

async function buildFile(rows, format) {
  if (format === "json") {
    return Buffer.from(JSON.stringify(rows, null, 2), "utf8");
  }

  if (format === "xml") {
    const builder = new XMLBuilder({ format: true, ignoreAttributes: true });
    return Buffer.from(
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
        builder.build({ categories: { category: rows } }),
      "utf8",
    );
  }

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Categories");
  ws.columns = KEYS.map((key) => ({
    header: key,
    key,
    width: key === "imageCategory" ? 50 : 24,
  }));
  rows.forEach((row) => ws.addRow(row));
  ws.getRow(1).font = { bold: true };

  if (format === "csv") {
    const csv = await wb.csv.writeBuffer();
    return Buffer.concat([Buffer.from("\uFEFF"), Buffer.from(csv)]);
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}

const cellValue = (value) => {
  if (value && typeof value === "object") {
    if (value.richText) return value.richText.map((item) => item.text).join("");
    if (value.text !== undefined) return value.text;
    if (value.result !== undefined) return value.result;
  }
  return value;
};

function sheetToRows(sheet) {
  const headers = [];
  sheet.getRow(1).eachCell((cell, col) => {
    headers[col] = String(cellValue(cell.value) ?? "").replace(/^\uFEFF/, "").trim();
  });

  const rows = [];
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const obj = {};
    headers.forEach((header, col) => {
      if (header) obj[header] = cellValue(row.getCell(col).value);
    });
    if (Object.values(obj).some((value) => value !== null && value !== undefined && value !== "")) {
      rows.push(obj);
    }
  });
  return rows;
}

async function parseFile(file) {
  const ext = path.extname(file.originalname).toLowerCase();

  if (ext === ".json") {
    const data = JSON.parse(file.buffer.toString("utf8"));
    return Array.isArray(data) ? data : data.categories || [];
  }
  if (ext === ".xml") {
    const data = new XMLParser({ parseTagValue: false }).parse(file.buffer.toString("utf8"));
    const list = data?.categories?.category;
    return list ? [].concat(list) : [];
  }

  const wb = new ExcelJS.Workbook();
  if (ext === ".xlsx") {
    await wb.xlsx.load(file.buffer);
    return sheetToRows(wb.worksheets[0]);
  }
  if (ext === ".csv") {
    const sheet = await wb.csv.read(Readable.from(file.buffer));
    return sheetToRows(sheet);
  }
  throw new Error("Chỉ hỗ trợ .xlsx, .csv, .json, .xml");
}

const str = (value) => (value === undefined || value === null ? "" : String(value).trim());

function normalizeRow(raw) {
  const nameCategory = str(raw.nameCategory);
  const imageCategory = str(raw.imageCategory);
  if (!nameCategory) throw new Error("Thiếu tên danh mục");
  if (!imageCategory) throw new Error("Thiếu ảnh danh mục");
  return { nameCategory, imageCategory };
}

const isOwnCloudinary = (url) => {
  try {
    const parsed = new URL(url);
    return (
      parsed.hostname === "res.cloudinary.com" &&
      parsed.pathname.startsWith(`/${process.env.CLOUDINARY_CLOUD_NAME}/`)
    );
  } catch {
    return false;
  }
};

async function uploadImage(source) {
  if (/^https?:\/\//i.test(source) && isOwnCloudinary(source)) return source;
  if (/^https?:\/\//i.test(source) || path.isAbsolute(source)) {
    if (path.isAbsolute(source) && !fs.existsSync(source)) {
      throw new Error(`Không tìm thấy file ảnh "${source}" trên máy chạy server`);
    }
    const uploaded = await cloudinary.uploader.upload(source, {
      folder: "categorys",
      resource_type: "image",
    });
    return uploaded.secure_url || uploaded.url;
  }
  throw new Error("Ảnh phải là URL http/https hoặc đường dẫn tuyệt đối trên máy chạy server");
}

module.exports = {
  KEYS,
  FORMATS,
  toRow,
  buildFile,
  parseFile,
  normalizeRow,
  uploadImage,
};
