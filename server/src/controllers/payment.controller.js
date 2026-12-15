//import model
const mongoose = require("mongoose");
const paymentModel = require("../models/payment.model");
const cartModel = require("../models/cart.model");
const couponModel = require("../models/coupon.model");
const productModel = require("../models/product.model");
const { NotFoundError, BadRequestError } = require("../core/error.response");
const { Created, OK } = require("../core/success.response");
const { ProductCode, VnpLocale, dateFormat } = require("vnpay");
const {
  createVnpay,
  getMomoKeys,
  verifyMomoSignature,
} = require("../config/paymentGateway");
const crypto = require("crypto");
const https = require("https");
function generatePayID() {
  // Tạo ID thanh toán bao gồm cả giây để tránh trùng lặp
  const now = new Date();
  const timestamp = now.getTime();
  const seconds = now.getSeconds().toString().padStart(2, "0");
  const milliseconds = now.getMilliseconds().toString().padStart(3, "0");
  return `PAY${timestamp}${seconds}${milliseconds}`;
}
// Cập nhật số lượng sản phẩm đã bán
async function updateCountBuy(products, multiplier = 1) {
  if (!Array.isArray(products) || products.length === 0) {
    return;
  }

  const operations = products
    .filter((item) => item.productId && Number(item.quantity) > 0)
    .map((item) => ({
      updateOne: {
        filter: {
          _id: item.productId,
        },
        update: {
          $inc: {
            countBuy: Number(item.quantity) * multiplier,
          },
        },
      },
    }));

  if (operations.length > 0) {
    await productModel.bulkWrite(operations);
  }
}
// Hoàn lại tồn kho khi đơn bị hủy (tồn kho đã bị trừ lúc thêm vào giỏ hàng)
async function restoreStock(products) {
  if (!Array.isArray(products) || products.length === 0) {
    return;
  }

  const operations = products
    .filter((item) => item.productId && Number(item.quantity) > 0)
    .map((item) => ({
      updateOne: {
        filter: { _id: item.productId },
        update: { $inc: { stockProduct: Number(item.quantity) } },
      },
    }));

  if (operations.length > 0) {
    await productModel.bulkWrite(operations);
  }
}
// Tạo đơn sau khi cổng thanh toán xác nhận. Chỉ gọi khi ĐÃ kiểm tra chữ ký.
async function createPaidOrder({ userId, paymentMethod, transactionId, paidAmount }) {
  // Cùng một giao dịch gọi lại (F5, gửi lại URL) -> trả về đơn cũ
  const existing = await paymentModel.findOne({ transactionId });
  if (existing) return existing;

  const cart = await cartModel.findOne({ userId });
  if (!cart || cart.products.length === 0) {
    console.error(`[payment] ${transactionId}: đã thu tiền nhưng giỏ hàng trống`);
    throw new NotFoundError("Giỏ hàng không tồn tại, vui lòng liên hệ cửa hàng");
  }

  // Cùng công thức với lúc tạo link thanh toán
  const amount = Number(cart.couponId ? cart.finalPrice : cart.totalPrice);
  if (amount !== paidAmount) {
    console.error(
      `[payment] ${transactionId}: đã trả ${paidAmount}, giỏ hàng ${amount}`,
    );
    throw new BadRequestError(
      "Số tiền thanh toán không khớp giỏ hàng, vui lòng liên hệ cửa hàng",
    );
  }

  let newPayment;
  try {
    newPayment = await paymentModel.create({
      userId,
      products: cart.products,
      totalPrice: cart.totalPrice,
      fullName: cart.fullName,
      phoneNumber: cart.phoneNumber,
      address: cart.address,
      email: cart.email,
      finalPrice: paidAmount,
      couponId: cart.couponId,
      paymentMethod,
      transactionId,
      status: "pending",
    });
  } catch (error) {
    // Hai callback chạy cùng lúc: index unique chặn đơn thứ hai
    if (error.code === 11000) {
      return paymentModel.findOne({ transactionId });
    }
    throw error;
  }

  await cart.deleteOne();
  await cartModel.create({ userId, products: [] });
  await couponModel.findByIdAndUpdate(cart.couponId, {
    $inc: { quantity: -1 },
  });

  return newPayment;
}
class PaymentController {
  async createPayment(req, res) {
    //lấy ra trạng thái thanh toán từ body
    const { typePayment } = req.body;
    //lấy ra id của user từ token
    const id = req.user;
    // trong trường hợp thiếu thông tin thì throw ra lỗi
    if (!typePayment || !id) {
      throw new BadRequestError("Thiếu thông tin thanh toán");
    }
    // tìm giỏ hàng của người dùng
    const findCartUser = await cartModel.findOne({ userId: id });
    if (!findCartUser) {
      throw new NotFoundError("Giỏ hàng không tồn tại");
    }
    if (typePayment === "cod") {
      const newPayment = await paymentModel.create({
        userId: id,
        products: findCartUser.products,

        totalPrice: findCartUser.totalPrice,
        fullName: findCartUser.fullName,
        phoneNumber: findCartUser.phoneNumber,
        address: findCartUser.address,
        email: findCartUser.email,
       finalPrice: findCartUser.finalPrice || findCartUser.totalPrice,
        couponId: findCartUser.couponId,
        status: "pending",
        paymentMethod: "cod",
      });
     

      await findCartUser.deleteOne();
      await cartModel.create({
        userId: id,
        products: [],
      });

      await couponModel.findByIdAndUpdate(findCartUser.couponId, {
        $inc: { quantity: -1 },
      });

      return new Created({
        message: "Tạo đơn hàng thành công",
        metadata: newPayment,
      }).send(res);
    }
    // THANH TOÁN VNPAY
    else if (typePayment === "vnpay") {
      const vnpay = createVnpay();
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const vnpayResponse = vnpay.buildPaymentUrl({
        vnp_Amount: Number(
          findCartUser.couponId
            ? findCartUser.finalPrice
            : findCartUser.totalPrice,
        ),
        vnp_IpAddr: "127.0.0.1", //
        vnp_TxnRef: `${findCartUser.userId} + ${generatePayID()}`,
        vnp_OrderInfo: `Thanh toan don hang ${findCartUser.userId}`,
        vnp_OrderType: ProductCode.Other,
        vnp_ReturnUrl: `${process.env.SERVER_URL}/api/payment/vnpay-callback`,
        vnp_Locale: VnpLocale.VN,
        vnp_CreateDate: dateFormat(new Date()),
        vnp_ExpireDate: dateFormat(tomorrow),
      });
      return new Created({
        message: "Thanh toán thành công",
        metadata: vnpayResponse,
      }).send(res);
    } else if (typePayment === "momo") {
      const { accessKey, secretKey } = getMomoKeys();
      const partnerCode = "MOMO";
      const orderId = partnerCode + new Date().getTime();
      const requestId = orderId;
      const orderInfo = `Thanh toan don hang ${findCartUser.userId}`;
      const redirectUrl = `${process.env.SERVER_URL}/api/payment/momo-callback`;
      const ipnUrl = `${process.env.SERVER_URL}/api/payment/momo-callback`;
      const requestType = "payWithMethod";
      const amount = Number(
        findCartUser.couponId
          ? findCartUser.finalPrice
          : findCartUser.totalPrice,
      );
      const extraData = "";

      const rawSignature =
        "accessKey=" +
        accessKey +
        "&amount=" +
        amount +
        "&extraData=" +
        extraData +
        "&ipnUrl=" +
        ipnUrl +
        "&orderId=" +
        orderId +
        "&orderInfo=" +
        orderInfo +
        "&partnerCode=" +
        partnerCode +
        "&redirectUrl=" +
        redirectUrl +
        "&requestId=" +
        requestId +
        "&requestType=" +
        requestType;

      const signature = crypto
        .createHmac("sha256", secretKey)
        .update(rawSignature)
        .digest("hex");

      const requestBody = JSON.stringify({
        partnerCode,
        partnerName: "Test",
        storeId: "MomoTestStore",
        requestId,
        amount,
        orderId,
        orderInfo,
        redirectUrl,
        ipnUrl,
        lang: "vi",
        requestType,
        autoCapture: true,
        extraData,
        orderGroupId: "",
        signature,
      });

      const options = {
        hostname: "test-payment.momo.vn",
        port: 443,
        path: "/v2/gateway/api/create",
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(requestBody),
        },
      };

      const req1 = https.request(options, (res1) => {
        let data = "";
        res1.on("data", (chunk) => {
          data += chunk;
        });
        res1.on("end", () => {
          try {
            return new Created({
              message: "Tạo đơn hàng thành công",
              metadata: JSON.parse(data),
            }).send(res);
          } catch (err) {
            console.log(err);
          }
        });
      });

      req1.on("error", (e) => console.log(e));
      req1.write(requestBody);
      req1.end();
    }
  }
  //lấy ra dữ liệu từ vnpay trả về
  async vnpayCallback(req, res) {
    let result;
    try {
      result = createVnpay().verifyReturnUrl({ ...req.query });
    } catch (error) {
      console.error("[payment] VNPay verify:", error.message);
    }

    if (!result?.isVerified) {
      throw new BadRequestError("Chữ ký thanh toán không hợp lệ");
    }
    if (!result.isSuccess) {
      throw new BadRequestError("Thanh toán thất bại");
    }

    const { vnp_OrderInfo, vnp_TxnRef, vnp_Amount } = req.query;
    const newPayment = await createPaidOrder({
      userId: vnp_OrderInfo.split(" ")[4],
      paymentMethod: "vnpay",
      transactionId: `vnpay:${vnp_TxnRef}`,
      paidAmount: Number(vnp_Amount) / 100, // VNPay gửi số tiền x100
    });

    return res.redirect(`${process.env.CLIENT_URL}/payment-success/${newPayment._id}`);
  }
  async momoCallback(req, res) {
    if (!verifyMomoSignature(req.query)) {
      throw new BadRequestError("Chữ ký thanh toán không hợp lệ");
    }

    const { resultCode, orderInfo, orderId, amount } = req.query;
    if (resultCode !== "0") {
      throw new BadRequestError("Thanh toán thất bại");
    }

    const newPayment = await createPaidOrder({
      userId: orderInfo.split(" ")[4],
      paymentMethod: "momo",
      transactionId: `momo:${orderId}`,
      paidAmount: Number(amount),
    });

    return res.redirect(`${process.env.CLIENT_URL}/payment-success/${newPayment._id}`);
  }
  //CHỨC NĂNG LẤY DANH SÁCH ĐƠN HÀNG CỦA ADMIN
  // async getPaymentsAdmin(req, res) {
  //   const dataPayment = await paymentModel
  //     .find({})
  //     .populate("userId", "fullName email")
  //     .populate("products.productId", "")
  //     .populate("couponId");
  //   return new OK({
  //     message: "Lấy danh sách đơn hàng thành công",
  //     metadata: dataPayment,
  //   }).send(res);
  // }
  //cập nhật trạng thái đơn hàng
  // ADMIN: CẬP NHẬT TRẠNG THÁI ĐƠN HÀNG
async updatePayment(req, res) {
  const { orderId } = req.params;
  const { status, note } = req.body;

  const allowedStatuses = [
    "pending",
    "confirmed",
    "shipping",
    "delivered",
    "completed",
    "cancelled",
  ];

  // Các trạng thái được tính vào số lượng đã bán
  const countedStatuses = ["delivered", "completed"];

  if (!orderId || !status) {
    throw new BadRequestError("Vui lòng cung cấp mã đơn hàng và trạng thái");
  }

  if (!allowedStatuses.includes(status)) {
    throw new BadRequestError("Trạng thái đơn hàng không hợp lệ");
  }

  const findPayment = await paymentModel.findById(orderId);

  if (!findPayment) {
    throw new NotFoundError("Đơn hàng không tồn tại");
  }

  if (findPayment.status !== status) {
    const oldStatus = findPayment.status;

    // Không cho đổi đơn đã hoàn thành hoặc đã hủy
    if (["completed", "cancelled"].includes(oldStatus)) {
      throw new BadRequestError(
        "Đơn hàng đã hoàn thành hoặc đã hủy, không thể đổi trạng thái"
      );
    }

    const wasCounted = countedStatuses.includes(oldStatus);
    const willCount = countedStatuses.includes(status);

    // Chưa tính -> được tính (giao hàng): cộng countBuy
    if (!wasCounted && willCount) {
      await updateCountBuy(findPayment.products, 1);
    }

    // Đã tính -> không còn được tính (hủy sau khi giao): trừ lại countBuy
    if (wasCounted && !willCount) {
      await updateCountBuy(findPayment.products, -1);
    }

    // Chuyển sang "đã hủy": hoàn lại tồn kho
    // (đơn đã hủy bị chặn đổi trạng thái ở trên nên không thể hoàn kho 2 lần)
    if (status === "cancelled") {
      await restoreStock(findPayment.products);
    }

    findPayment.status = status;
    findPayment.statusHistory.push({
      status,
      changedAt: new Date(),
      note: note || "",
    });
  }

  await findPayment.save();

  return new OK({
    message: "Cập nhật trạng thái đơn hàng thành công",
    metadata: findPayment,
  }).send(res);
}
  // ADMIN: LẤY DANH SÁCH ĐƠN HÀNG
async getPaymentsAdmin(req, res) {
  const {
    status,
    keyword,
    page = 1,
    limit = 10,
  } = req.query;

  const currentPage = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(limit) || 10));

  // Xây dựng điều kiện tìm kiếm
  const filter = {};

  if (
    status &&
    [
      "pending",
      "confirmed",
      "shipping",
      "delivered",
      "completed",
      "cancelled",
    ].includes(status)
  ) {
    filter.status = status;
  }

  // Lấy danh sách đơn hàng và tổng số đơn
  let query = paymentModel.find(filter);

  query = query
    .populate("userId", "fullName email")
    .populate(
      "products.productId",
      "nameProduct priceProduct imagesProduct"
    )
    .populate("couponId")
    .sort({ createdAt: -1 });

  const allOrders = await query.lean();

  // Tìm kiếm theo mã đơn, tên khách hàng,
  // email, số điện thoại
  const searchText = String(keyword || "")
    .trim()
    .toLowerCase();

  const filteredOrders = searchText
    ? allOrders.filter((order) => {
        const values = [
          order._id,
          order.fullName,
          order.email,
          order.phoneNumber,
        ];

        return values.some((value) =>
          String(value || "")
            .toLowerCase()
            .includes(searchText)
        );
      })
    : allOrders;

  const totalOrders = filteredOrders.length;

  const orders = filteredOrders.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  return new OK({
    message: "Lấy danh sách đơn hàng thành công",
    metadata: {
      orders,
      pagination: {
        currentPage,
        pageSize,
        totalOrders,
        totalPages: Math.ceil(totalOrders / pageSize),
      },
    },
  }).send(res);
}
// ADMIN: LẤY CHI TIẾT MỘT ĐƠN HÀNG
async getPaymentDetailAdmin(req, res) {
  const { orderId } = req.params;

  // 1. Kiểm tra mã đơn hàng hợp lệ
  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    throw new BadRequestError("Mã đơn hàng không hợp lệ");
  }

  // 2. Tìm đơn hàng và lấy thông tin liên quan
  const order = await paymentModel
    .findById(orderId)
    .populate("userId", "fullName email")
    .populate(
      "products.productId",
      "nameProduct priceProduct discountProduct imagesProduct"
    )
    .populate("couponId", "nameCoupon discount minPrice")
    .lean();

  // 3. Nếu không tìm thấy đơn hàng
  if (!order) {
    throw new NotFoundError("Không tìm thấy đơn hàng");
  }

  // 4. Trả dữ liệu cho frontend
  return new OK({
    message: "Lấy chi tiết đơn hàng thành công",
    metadata: order,
  }).send(res);
}
// KHÁCH HÀNG: LẤY DANH SÁCH ĐƠN HÀNG CỦA MÌNH
async getMyPayments(req, res) {
  const userId = req.user;
  const { status } = req.query;

  const allowedStatuses = [
    "pending",
    "confirmed",
    "shipping",
    "delivered",
    "completed",
    "cancelled",
  ];

  const filter = { userId };

  // Chỉ lọc khi status hợp lệ (tab "all" thì không lọc)
  if (status && allowedStatuses.includes(status)) {
    filter.status = status;
  }

  const orders = await paymentModel
    .find(filter)
    .populate(
      "products.productId",
      "nameProduct priceProduct discountProduct imagesProduct"
    )
    .populate("couponId", "nameCoupon discount minPrice")
    .sort({ createdAt: -1 })
    .lean();

  return new OK({
    message: "Lấy danh sách đơn hàng thành công",
    metadata: orders,
  }).send(res);
}
 async getPaymentById(req, res) {
        const { orderId } = req.params;
        const findPayment = await paymentModel
            .findById(orderId)
            .populate('userId', 'fullName email')
            .populate('products.productId', '')
            .populate('couponId');
        if (!findPayment) {
            throw new NotFoundError('Đơn hàng không tồn tại');
        }
        return new OK({
            message: 'Lấy đơn hàng thành công',
            metadata: findPayment,
        }).send(res);
    }
    // KHÁCH HÀNG: TỰ HỦY ĐƠN HÀNG
async cancelMyPayment(req, res) {
  const userId = req.user;
  const { orderId } = req.params;
  const { note } = req.body;

  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    throw new BadRequestError("Mã đơn hàng không hợp lệ");
  }

  // Chỉ tìm đơn thuộc về chính user này
  const findPayment = await paymentModel.findOne({ _id: orderId, userId });

  if (!findPayment) {
    throw new NotFoundError("Đơn hàng không tồn tại");
  }

  // Khách chỉ được hủy khi đơn chưa được xử lý
  if (!["pending", "confirmed"].includes(findPayment.status)) {
    throw new BadRequestError("Đơn hàng đang giao hoặc đã xử lý, không thể hủy");
  }

  // Cập nhật nguyên tử: chỉ hủy được nếu đơn vẫn đang pending/confirmed,
  // tránh 2 request hủy cùng lúc làm hoàn kho hai lần
  const cancelled = await paymentModel.findOneAndUpdate(
    { _id: orderId, userId, status: { $in: ["pending", "confirmed"] } },
    {
      $set: { status: "cancelled" },
      $push: {
        statusHistory: {
          status: "cancelled",
          changedAt: new Date(),
          note: note || "Khách hàng hủy đơn",
        },
      },
    },
    { new: true }
  );

  if (!cancelled) {
    throw new BadRequestError("Đơn hàng đang giao hoặc đã xử lý, không thể hủy");
  }

  // Hoàn lại tồn kho
  await restoreStock(cancelled.products);

  // Hoàn lại lượt dùng coupon (nếu có)
  if (findPayment.couponId) {
    await couponModel.findByIdAndUpdate(findPayment.couponId, {
      $inc: { quantity: 1 },
    });
  }

  return new OK({
    message: "Hủy đơn hàng thành công",
    metadata: cancelled,
  }).send(res);
}
}

module.exports = new PaymentController();