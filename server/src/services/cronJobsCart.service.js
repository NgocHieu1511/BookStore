const cron = require("node-cron");
const cartModel = require("../models/cart.model");
const productModel = require("../models/product.model");

// Giỏ không có thay đổi trong bao nhiêu phút thì bị hoàn kho (mặc định 24h)
const CART_EXPIRE_MINUTES = Number(process.env.CART_EXPIRE_MINUTES) || 24 * 60;

let isRunning = false; // tránh 2 lần chạy chồng nhau

const releaseExpiredCarts = async () => {
  if (isRunning) return;
  isRunning = true;

  try {
    const expiredBefore = new Date(Date.now() - CART_EXPIRE_MINUTES * 60 * 1000);

    // Chỉ lấy giỏ CÓ sản phẩm và đã quá hạn
    const expiredCarts = await cartModel
      .find({
        "products.0": { $exists: true },
        updatedAt: { $lt: expiredBefore },
      })
      .select("_id updatedAt")
      .lean();

    let released = 0;

    for (const cart of expiredCarts) {
      // "Chiếm" giỏ: chỉ thành công nếu giỏ chưa bị user sửa/thanh toán
      // trong lúc cron đang chạy (updatedAt vẫn y nguyên).
      // Trả về document CŨ để biết cần hoàn những sách nào.
      const oldCart = await cartModel.findOneAndUpdate(
        { _id: cart._id, updatedAt: cart.updatedAt },
        {
          $set: {
            products: [],
            totalPrice: 0,
            finalPrice: 0,
            couponId: null,
          },
        },
        { returnDocument: "before", timestamps: false },
      );

      if (!oldCart || oldCart.products.length === 0) continue;

      // Trả số lượng về kho
      const bulkOps = oldCart.products.map((p) => ({
        updateOne: {
          filter: { _id: p.productId },
          update: { $inc: { stockProduct: p.quantity } },
        },
      }));

      await productModel.bulkWrite(bulkOps);
      released++;
    }

    if (released > 0) {
      console.log(`[CronCart] Đã hoàn kho cho ${released} giỏ hàng quá hạn`);
    }
  } catch (error) {
    console.error("[CronCart] Lỗi khi chạy cron job giỏ hàng:", error);
  } finally {
    isRunning = false;
  }
};

// Chạy mỗi 10 phút
const startCartCron = () => {
  cron.schedule("*/10 * * * *", releaseExpiredCarts);
  console.log(
    `[CronCart] Đã bật cron hoàn kho (hết hạn sau ${CART_EXPIRE_MINUTES} phút)`,
  );
};

module.exports = { startCartCron, releaseExpiredCarts };