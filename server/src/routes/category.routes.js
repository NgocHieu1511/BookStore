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
const { BadRequestError } = require("../core/error.response");
const importUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    /\.(xlsx|csv|json|xml)$/i.test(file.originalname)
      ? cb(null, true)
      : cb(new BadRequestError("Chỉ hỗ trợ file .xlsx, .csv, .json, .xml")),
});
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
router.get("/export", authAdmin, AsyncHandler(categoryController.exportCategories));
router.get("/import-template", authAdmin, AsyncHandler(categoryController.importTemplate));
router.post(
  "/import",
  authAdmin,
  importUpload.single("file"),
  AsyncHandler(categoryController.importCategories),
);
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
router.post(
  "/delete-many",
  authAdmin,
  AsyncHandler(categoryController.deleteManyCategory),
);

module.exports = router;
