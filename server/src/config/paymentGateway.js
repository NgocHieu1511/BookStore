require("dotenv").config();
const crypto = require("crypto");
const { VNPay, ignoreLogger } = require("vnpay");

// Khóa bí mật chỉ đọc từ .env, không có giá trị mặc định:
// ai biết khóa là tự ký được callback giả.
function requireEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Thiếu biến môi trường ${name}`);
  return value;
}

function createVnpay() {
  return new VNPay({
    tmnCode: requireEnv("VNPAY_TMN_CODE"),
    secureSecret: requireEnv("VNPAY_SECURE_SECRET"),
    vnpayHost: "https://sandbox.vnpayment.vn",
    testMode: true,
    hashAlgorithm: "SHA512",
    loggerFn: ignoreLogger,
  });
}

function getMomoKeys() {
  return {
    accessKey: requireEnv("MOMO_ACCESS_KEY"),
    secretKey: requireEnv("MOMO_SECRET_KEY"),
  };
}

// Thứ tự trường (a-z) theo tài liệu "Processing payment result" của MoMo
const MOMO_RESULT_FIELDS = [
  "amount", "extraData", "message", "orderId", "orderInfo", "orderType",
  "partnerCode", "payType", "requestId", "responseTime", "resultCode", "transId",
];

function verifyMomoSignature(query) {
  const { accessKey, secretKey } = getMomoKeys();
  const { signature } = query;
  if (typeof signature !== "string") return false;
  if (MOMO_RESULT_FIELDS.some((field) => typeof query[field] !== "string")) {
    return false;
  }

  const raw = [
    `accessKey=${accessKey}`,
    ...MOMO_RESULT_FIELDS.map((field) => `${field}=${query[field]}`),
  ].join("&");

  const expected = Buffer.from(
    crypto.createHmac("sha256", secretKey).update(raw).digest("hex"),
  );
  const received = Buffer.from(signature);

  return (
    expected.length === received.length &&
    crypto.timingSafeEqual(expected, received)
  );
}

module.exports = { createVnpay, getMomoKeys, verifyMomoSignature };
