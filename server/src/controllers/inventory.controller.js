const mongoose = require("mongoose");
const productModel = require("../models/product.model");
const stockMovementModel = require("../models/stockMovement.model");
const productSearch = require("../services/productSearch.service");
const { OK, Created } = require("../core/success.response");
const { BadRequestError, NotFoundError } = require("../core/error.response");

const LOW_STOCK = 10; // <= số này là "sắp hết hàng" (giống trang quản lý sản phẩm)
const MAX_QTY = 1_000_000;
const TYPES = ["import", "export", "adjust"];

const safe = (promise) => promise.catch((e) => console.error("[Meili]", e.message));
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const isId = (id) => mongoose.Types.ObjectId.isValid(id);
const pageParams = (q, defLimit = 10) => ({
  page: Math.max(parseInt(q.page) || 1, 1),
  limit: Math.min(Math.max(parseInt(q.limit) || defLimit, 1), 50),
});

class InventoryController {
  // GET /api/inventory/summary
  async summary(req, res) {
    const [agg] = await productModel.aggregate([
      {
        $group: {
          _id: null,
          totalProducts: { $sum: 1 },
          totalUnits: { $sum: { $max: [{ $ifNull: ["$stockProduct", 0] }, 0] } },
          outOfStock: { $sum: { $cond: [{ $lte: [{ $ifNull: ["$stockProduct", 0] }, 0] }, 1, 0] } },
          lowStock: {
            $sum: {
              $cond: [
                { $and: [
                  { $gt: [{ $ifNull: ["$stockProduct", 0] }, 0] },
                  { $lte: [{ $ifNull: ["$stockProduct", 0] }, LOW_STOCK] },
                ] }, 1, 0,
              ],
            },
          },
          // Giá trị tồn tính theo giá bán (chưa có giá vốn)
          stockValue: {
            $sum: { $multiply: [{ $max: [{ $ifNull: ["$stockProduct", 0] }, 0] }, "$priceProduct"] },
          },
        },
      },
    ]);
    return new OK({
      message: "Lấy thống kê kho thành công",
      metadata: { lowStockLimit: LOW_STOCK, ...(agg || { totalProducts: 0, totalUnits: 0, outOfStock: 0, lowStock: 0, stockValue: 0 }) },
    }).send(res);
  }

  // GET /api/inventory/list?search=&status=all|out|low|in&category=&sort=&page=&limit=
  async list(req, res) {
    const { page, limit } = pageParams(req.query);
    const { search, status, category, sort } = req.query;
    const filter = {};

    if (search?.trim()) filter.nameProduct = { $regex: escapeRegex(search.trim()), $options: "i" };
    if (category) {
      if (!isId(category)) throw new BadRequestError("Danh mục không hợp lệ");
      filter.categoryProduct = category;
    }
    if (status === "out") filter.stockProduct = { $lte: 0 };
    if (status === "in") filter.stockProduct = { $gt: 0 };
    if (status === "low") filter.stockProduct = { $gt: 0, $lte: LOW_STOCK };

    const sortBy = { stock_asc: { stockProduct: 1 }, stock_desc: { stockProduct: -1 } }[sort] || { updatedAt: -1 };

    const [items, total] = await Promise.all([
      productModel
        .find(filter)
        .select("nameProduct imagesProduct priceProduct stockProduct categoryProduct updatedAt")
        .populate("categoryProduct", "nameCategory")
        .sort({ ...sortBy, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      productModel.countDocuments(filter),
    ]);

    return new OK({
      message: "Lấy tồn kho thành công",
      metadata: { items, pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) } },
    }).send(res);
  }

  // POST /api/inventory/move  { productId, type, quantity, note }
  //  import: +quantity | export: -quantity (không cho âm kho) | adjust: đặt tồn = quantity
  async move(req, res) {
    const { productId, type, note } = req.body;
    const quantity = Number(req.body.quantity);

    if (!isId(productId)) throw new BadRequestError("Sản phẩm không hợp lệ");
    if (!TYPES.includes(type)) throw new BadRequestError("Loại thao tác không hợp lệ");
    if (!Number.isInteger(quantity) || quantity > MAX_QTY) throw new BadRequestError("Số lượng phải là số nguyên hợp lệ");
    if (type === "adjust" ? quantity < 0 : quantity <= 0) {
      throw new BadRequestError(type === "adjust" ? "Tồn kho mới không được âm" : "Số lượng phải lớn hơn 0");
    }
    const cleanNote = String(note ?? "").trim().slice(0, 300);

    // Cập nhật nguyên tử, lấy lại bản ghi TRƯỚC khi đổi để biết tồn trước đó
    // -> hai người thao tác cùng lúc cũng không làm sai số, và xuất kho không thể âm.
    let before;
    if (type === "import") {
      before = await productModel.findByIdAndUpdate(productId, { $inc: { stockProduct: quantity } }, { new: false });
    } else if (type === "export") {
      before = await productModel.findOneAndUpdate(
        { _id: productId, stockProduct: { $gte: quantity } },
        { $inc: { stockProduct: -quantity } },
        { new: false },
      );
      if (!before) {
        const exists = await productModel.exists({ _id: productId });
        if (!exists) throw new NotFoundError("Không tìm thấy sản phẩm");
        throw new BadRequestError("Số lượng xuất vượt quá tồn kho hiện có");
      }
    } else {
      before = await productModel.findByIdAndUpdate(productId, { $set: { stockProduct: quantity } }, { new: false });
    }
    if (!before) throw new NotFoundError("Không tìm thấy sản phẩm");

    const stockBefore = before.stockProduct ?? 0;
    const stockAfter = type === "import" ? stockBefore + quantity : type === "export" ? stockBefore - quantity : quantity;

    const movement = await stockMovementModel.create({
      product: productId,
      type,
      quantity: stockAfter - stockBefore,
      stockBefore,
      stockAfter,
      note: cleanNote,
      createdBy: req.user,
    });
    safe(productSearch.indexProduct(productId));

    return new Created({
      message: "Cập nhật kho thành công",
      metadata: { movement, stockAfter },
    }).send(res);
  }

  // GET /api/inventory/history?product=&type=&from=&to=&page=&limit=
  async history(req, res) {
    const { page, limit } = pageParams(req.query);
    const { product, type, from, to } = req.query;
    const filter = {};

    if (product) {
      if (!isId(product)) throw new BadRequestError("Sản phẩm không hợp lệ");
      filter.product = product;
    }
    if (type) {
      if (!TYPES.includes(type)) throw new BadRequestError("Loại thao tác không hợp lệ");
      filter.type = type;
    }
    const fromDate = from ? new Date(from) : null;
    const toDate = to ? new Date(to) : null;
    if ((fromDate && isNaN(fromDate)) || (toDate && isNaN(toDate))) throw new BadRequestError("Ngày không hợp lệ");
    if (fromDate || toDate) {
      filter.createdAt = {};
      if (fromDate) filter.createdAt.$gte = fromDate;
      if (toDate) filter.createdAt.$lte = toDate;
    }

    const [items, total] = await Promise.all([
      stockMovementModel
        .find(filter)
        .populate("product", "nameProduct imagesProduct")
        .populate("createdBy", "fullName email")
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      stockMovementModel.countDocuments(filter),
    ]);

    return new OK({
      message: "Lấy lịch sử kho thành công",
      metadata: { items, pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) } },
    }).send(res);
  }
}

module.exports = new InventoryController();
