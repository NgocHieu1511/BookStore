const mongoose = require("mongoose");
const categoryModel = require("../models/category.model");
const cloudinary = require("../config/Cloudinary");
const { Created, OK } = require("../core/success.response");
const { BadRequestError, NotFoundError } = require("../core/error.response");
const productModel = require("../models/product.model");

const fs = require("fs/promises");

const getPublicId = require("../utils/getPublicId");
const io = require("../services/categoryImportExport.service");

const MAX_IMPORT_ROWS = 500;

class CategoryController {
  async createCategory(req, res) {
    const { path, filename } = req.file;
    const { nameCategory } = req.body;
    if (!nameCategory || !path || !filename) {
      await fs.unlink(path);
      throw new BadRequestError("Thiếu thông tin danh mục");
    }
    const { url } = await cloudinary.uploader.upload(path, {
      folder: "categorys",
      resource_type: "image",
    });

    const newCategory = await categoryModel.create({
      nameCategory,
      imageCategory: url || filename,
    });

    await fs.unlink(path);

    return new Created({
      message: "Tạo danh mục thành công",
      metadata: newCategory,
    }).send(res);
  }
 async getAllCategory(req, res) {
    const isPaginatedRequest =
      req.query.page !== undefined ||
      req.query.limit !== undefined ||
      req.query.search !== undefined ||
      req.query.sort !== undefined;

    // Giữ response danh sách cũ cho các nơi dùng API không truyền tham số phân trang.
    if (!isPaginatedRequest) {
    const categories = await categoryModel.find();

    const categoriesWithProductCount = await Promise.all(
        categories.map(async (category) => {
            const lengthProduct = await productModel.countDocuments({
                categoryProduct: category._id,
            });
            return {
                ...category.toObject(),
                lengthProduct,
            };
        })
    );

    // Trả dữ liệu về frontend
    return new OK({
        message: "Lấy danh mục thành công",
        metadata: categoriesWithProductCount,
    }).send(res);
    }

    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 50);
    const search = String(req.query.search || "").trim();
    const sort = String(req.query.sort || "default");

    const categories = await categoryModel.find();
    const categoriesWithProductCount = await Promise.all(
      categories.map(async (category) => ({
        ...category.toObject(),
        lengthProduct: await productModel.countDocuments({
          categoryProduct: category._id,
        }),
      })),
    );

    const filtered = search
      ? categoriesWithProductCount.filter((category) =>
          category.nameCategory
            ?.normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/đ/g, "d")
            .replace(/Đ/g, "D")
            .toLowerCase()
            .includes(
              search
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .replace(/đ/g, "d")
                .replace(/Đ/g, "D")
                .toLowerCase(),
            ),
        )
      : [...categoriesWithProductCount];

    if (sort === "name-asc") {
      filtered.sort((a, b) =>
        (a.nameCategory || "").localeCompare(b.nameCategory || "", "vi"),
      );
    } else if (sort === "count-desc") {
      filtered.sort(
        (a, b) =>
          (b.lengthProduct || 0) - (a.lengthProduct || 0) ||
          (a.nameCategory || "").localeCompare(b.nameCategory || "", "vi"),
      );
    }

    const total = filtered.length;
    const totalPages = Math.ceil(total / limit);
    const pagedCategories = filtered.slice((page - 1) * limit, page * limit);
    const withProducts = categoriesWithProductCount.filter(
      (category) => category.lengthProduct > 0,
    ).length;

    return new OK({
      message: "Lấy danh mục thành công",
      metadata: {
        categories: pagedCategories,
        pagination: { page, limit, total, totalPages },
        stats: {
          total: categoriesWithProductCount.length,
          withProducts,
          empty: categoriesWithProductCount.length - withProducts,
        },
      },
    }).send(res);
}

  async exportCategories(req, res) {
    const format = String(req.query.format || "xlsx").toLowerCase();
    if (!io.FORMATS[format]) throw new BadRequestError("Định dạng không hỗ trợ");

    const categories = await categoryModel.find().lean();
    const buffer = await io.buildFile(categories.map(io.toRow), format);
    res.setHeader("Content-Type", io.FORMATS[format].mime);
    res.setHeader("Content-Disposition", 'attachment; filename="categories.' + format + '"');
    return res.send(buffer);
  }

  async importTemplate(req, res) {
    const format = String(req.query.format || "xlsx").toLowerCase();
    if (!io.FORMATS[format]) throw new BadRequestError("Định dạng không hỗ trợ");

    const buffer = await io.buildFile([{
      nameCategory: "Tên danh mục ví dụ",
      imageCategory: "https://example.com/danh-muc.jpg",
    }], format);
    res.setHeader("Content-Type", io.FORMATS[format].mime);
    res.setHeader("Content-Disposition", 'attachment; filename="categories-template.' + format + '"');
    return res.send(buffer);
  }

  async importCategories(req, res) {
    if (!req.file) throw new BadRequestError("Vui lòng chọn file");

    let rawRows;
    try {
      rawRows = await io.parseFile(req.file);
    } catch (error) {
      throw new BadRequestError(`Không đọc được file: ${error.message}`);
    }
    if (!rawRows.length) throw new BadRequestError("File không có dòng dữ liệu nào");
    if (rawRows.length > MAX_IMPORT_ROWS) {
      throw new BadRequestError(`Mỗi lần nhập tối đa ${MAX_IMPORT_ROWS} dòng`);
    }

    const existingCategories = await categoryModel.find({}, "nameCategory").lean();
    const existingNames = new Set(
      existingCategories.map((category) => category.nameCategory.trim().toLowerCase()),
    );
    const valid = [];
    const failed = [];

    rawRows.forEach((raw, index) => {
      const line = index + 2;
      try {
        const category = io.normalizeRow(raw);
        const key = category.nameCategory.toLowerCase();
        if (existingNames.has(key)) throw new Error("Đã tồn tại danh mục trùng tên");
        existingNames.add(key);
        valid.push({ category, line });
      } catch (error) {
        failed.push({
          row: line,
          name: String(raw?.nameCategory ?? ""),
          reason: error.message,
        });
      }
    });

    const docs = [];
    for (const item of valid) {
      try {
        const imageCategory = await io.uploadImage(item.category.imageCategory);
        docs.push({ nameCategory: item.category.nameCategory, imageCategory });
      } catch (error) {
        failed.push({ row: item.line, name: item.category.nameCategory, reason: error.message });
      }
    }
    failed.sort((a, b) => a.row - b.row);

    if (docs.length) await categoryModel.insertMany(docs);

    return new OK({
      message: `Đã nhập ${docs.length}/${rawRows.length} danh mục`,
      metadata: { total: rawRows.length, inserted: docs.length, failed },
    }).send(res);
  }

  async updateCategory(req, res) {
    const { id } = req.params;
    const file = req.file; // ảnh mới, không bắt buộc

    try {
      const nameCategory = String(req.body?.nameCategory || "").trim();

      if (!mongoose.isValidObjectId(id)) {
        throw new BadRequestError("Mã danh mục không hợp lệ");
      }
      if (!nameCategory) {
        throw new BadRequestError("Tên danh mục không được để trống");
      }

      const category = await categoryModel.findById(id);
      if (!category) {
        throw new NotFoundError("Danh mục không tồn tại");
      }

      const oldImage = category.imageCategory;
      category.nameCategory = nameCategory;

      if (file) {
        const { secure_url } = await cloudinary.uploader.upload(file.path, {
          folder: "categorys",
          resource_type: "image",
        });
        category.imageCategory = secure_url;
      }

      await category.save();

      // Chỉ xóa ảnh cũ sau khi đã lưu thành công; lỗi dọn ảnh không làm hỏng việc cập nhật
      if (file && oldImage) {
        try {
          await cloudinary.uploader.destroy(getPublicId(oldImage));
        } catch (error) {
          console.error("Không xóa được ảnh danh mục cũ:", error.message);
        }
      }

      return new OK({
        message: "Cập nhật danh mục thành công",
        metadata: category,
      }).send(res);
    } finally {
      if (file) await fs.unlink(file.path).catch(() => {});
    }
  }

  async deleteCategory(req, res) {
    const { id } = req.params;

    if (!id) {
      throw new BadRequestError("Thiếu thông tin danh mục");
    }

    const findCategory = await categoryModel.findById(id);

    if (!findCategory) {
      throw new NotFoundError("Danh mục không tồn tại");
    }

    const products = await productModel.find({ categoryProduct: findCategory._id });
    await productModel.deleteMany({ categoryProduct: findCategory._id });

    await findCategory.deleteOne();

    const publicIds = [];
    try {
      publicIds.push(getPublicId(findCategory.imageCategory));
    } catch {
      // Không phải ảnh Cloudinary thì bỏ qua.
    }
    for (const product of products) {
      for (const image of product.imagesProduct || []) {
        try {
          publicIds.push(getPublicId(image));
        } catch {
          // Không phải ảnh Cloudinary thì bỏ qua.
        }
      }
    }
    if (publicIds.length > 0) {
      try {
        await cloudinary.api.delete_resources(publicIds);
      } catch (error) {
        console.error("Lỗi xóa ảnh Cloudinary:", error.message);
      }
    }

    return new OK({
      message: "Xóa danh mục thành công",
      metadata: findCategory,
    }).send(res);
  }

  async deleteManyCategory(req, res) {
    const { ids } = req.body;

    if (!Array.isArray(ids) || ids.length === 0) {
      throw new BadRequestError("Vui lòng chọn ít nhất một danh mục để xóa");
    }

    const uniqueIds = [...new Set(ids.map(String))];
    if (uniqueIds.length > 100) {
      throw new BadRequestError("Chỉ được xóa tối đa 100 danh mục mỗi lần");
    }
    if (!uniqueIds.every((id) => mongoose.isValidObjectId(id))) {
      throw new BadRequestError("Danh sách danh mục không hợp lệ");
    }

    const categories = await categoryModel.find({ _id: { $in: uniqueIds } });
    if (categories.length === 0) {
      throw new NotFoundError("Không tìm thấy danh mục nào để xóa");
    }

    const products = await productModel.find({
      categoryProduct: { $in: categories.map((category) => category._id) },
    });

    await productModel.deleteMany({
      categoryProduct: { $in: categories.map((category) => category._id) },
    });
    const { deletedCount } = await categoryModel.deleteMany({
      _id: { $in: categories.map((category) => category._id) },
    });

    const publicIds = [];
    for (const category of categories) {
      try {
        publicIds.push(getPublicId(category.imageCategory));
      } catch {
        // Không phải ảnh Cloudinary thì bỏ qua.
      }
    }
    for (const product of products) {
      for (const image of product.imagesProduct || []) {
        try {
          publicIds.push(getPublicId(image));
        } catch {
          // Không phải ảnh Cloudinary thì bỏ qua.
        }
      }
    }
    for (let i = 0; i < publicIds.length; i += 100) {
      try {
        await cloudinary.api.delete_resources(publicIds.slice(i, i + 100));
      } catch (error) {
        console.error("Lỗi xóa ảnh Cloudinary:", error.message);
      }
    }

    return new OK({
      message: `Đã xóa ${deletedCount} danh mục`,
      metadata: {
        deletedCount,
        deletedProducts: products.length,
        requested: uniqueIds.length,
        notFound: uniqueIds.length - categories.length,
      },
    }).send(res);
  }
}
module.exports = new CategoryController();
