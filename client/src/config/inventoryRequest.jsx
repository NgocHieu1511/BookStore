import request from "./request";
const apiInventory = "/api/inventory";

export const getInventorySummary = async () =>
  (await request.get(`${apiInventory}/summary`)).data;

export const listInventory = async (params) =>
  (await request.get(`${apiInventory}/list`, { params })).data;

export const moveStock = async (data) =>
  (await request.post(`${apiInventory}/move`, data)).data;

export const listStockHistory = async (params) =>
  (await request.get(`${apiInventory}/history`, { params })).data;