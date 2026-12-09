import { useNavigate } from "react-router-dom";
import { message } from "antd";
import { requestAddToCart } from "../config/cartRequest";
import { useStore } from "./useStore";

export default function useAddToCart() {
  const navigate = useNavigate();
  const { dataUser, getCart } = useStore();
  return async (product, { redirectToCart = false } = {}) => {
    if (!dataUser?.user?._id) { navigate("/login"); return; }
    try {
      const res = await requestAddToCart({ productId: product._id, quantity: 1 });
      await getCart();
      if (redirectToCart) navigate("/cart"); else message.success(res.message);
    } catch (e) {
      message.error(e?.response?.data?.message || "Thêm thất bại");
    }
  };
}