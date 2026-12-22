
import request from "./request";

const apiCategory = "/api/category";

// Lấy danh sách danh mục
export const listCategory = async (params) => {
  const res = await request.get(`${apiCategory}/list`, params ? { params } : undefined);
  return res.data;
};

// Thêm danh mục
export const createCategory = async (formData) => {
  const res = await request.post(
    `${apiCategory}/create`,
    formData
  );
  return res.data;
};

// Cập nhật danh mục
export const updateCategory = async (id, formData) => {
  const res = await request.put(
    `${apiCategory}/update/${id}`,
    formData
  );
  return res.data;
};

// Xóa danh mục
export const deleteCategory = async (id) => {
  const res = await request.delete(
    `${apiCategory}/delete/${id}`
  );
  return res.data;
};

export const deleteManyCategories = async (ids) => {
  const res = await request.post(`${apiCategory}/delete-many`, { ids });
  return res.data;
};

export const exportCategories = async (format) => {
  const res = await request.get(`${apiCategory}/export`, {
    params: { format },
    responseType: "blob",
  });
  return res.data;
};

export const downloadCategoryImportTemplate = async (format) => {
  const res = await request.get(`${apiCategory}/import-template`, {
    params: { format },
    responseType: "blob",
  });
  return res.data;
};

export const importCategories = async (file) => {
  const formData = new FormData();
  formData.append("file", file);
  const res = await request.post(`${apiCategory}/import`, formData, { timeout: 120000 });
  return res.data;
};