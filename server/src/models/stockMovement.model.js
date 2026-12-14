const mongoose = require("mongoose");

const stockMovementSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "products", required: true, index: true },
    type: { type: String, enum: ["import", "export", "adjust"], required: true },
    quantity: { type: Number, required: true },   // thay đổi có dấu: +nhập / -xuất
    stockBefore: { type: Number, required: true },
    stockAfter: { type: Number, required: true },
    note: { type: String, default: "", trim: true, maxlength: 300 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "users" },
  },
  { timestamps: true },
);

module.exports = mongoose.model("stockMovement", stockMovementSchema);