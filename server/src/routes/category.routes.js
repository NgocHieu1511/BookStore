const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");

// Git không lưu thư mục rỗng và multer không tự tạo, nên tạo sẵn ở đây
const UPLOAD_DIR = path.join(__dirname, "../uploads/categorys");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, UPLOAD_DIR);
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + path.extname(file.originalname));
  },
});

const upload = multer({ storage: storage });
const { AsyncHandler } = require("../auth/checkAuth");

const { authAdmin } = require("../middleware/authUser");
const categoryController = require("../controllers/category.controller");

router.post(
  "/create",
  authAdmin,
  upload.single("imageCategory"),
  AsyncHandler(categoryController.createCategory),
);
router.get("/list", AsyncHandler(categoryController.getAllCategory));
router.put(
  "/update/:id",
  authAdmin,
  upload.single("imageCategory"),
  AsyncHandler(categoryController.updateCategory),
);
router.delete(
  "/delete/:id",
  authAdmin,
  AsyncHandler(categoryController.deleteCategory),
);

module.exports = router;
