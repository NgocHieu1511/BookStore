import Header from "../../components/Header";
import Footer from "../../components/Footer";
import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState, useRef } from "react";
import { productDetail } from "../../config/productRequest";
import {  requestGetHeartProduct,requestHeartProduct } from '../../config/userRequest';

import {
  ShoppingCart,
  Truck,
  RotateCcw,
  Gift,
  Minus,
  Plus,
  Zap,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { useStore } from "../../hooks/useStore";
import { requestAddToCart } from "../../config/cartRequest";
import { message } from "antd";
import CustomerReviews from "./components/CustomerReviews";
import RelatedProducts from "./components/RelatedProducts";
import { getEffectiveDiscount } from "../../utils/price";
const DESC_MAX_HEIGHT = 300;
function DetailProduct() {
  
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [selectedImage, setSelectedImage] = useState(0);
  const { dataUser , getCart  } = useStore();
  const [dataHeartProducts, setDataHeartProducts] = useState([]);
  const isFavorite = dataHeartProducts.includes(product?._id);
  // Danh sách sản phẩm liên quan
const [relatedProducts, setRelatedProducts] = useState([]);

// Danh sách đánh giá khách hàng
const [feedbackUser, setFeedbackUser] = useState([]);
const [showFullDesc, setShowFullDesc] = useState(false); // false = đang thu gọn
const [isLongDesc, setIsLongDesc] = useState(false);     // mô tả có đủ dài để cần nút không
const descRef = useRef(null);
const reviewCount = feedbackUser.length;

const averageRating =
  reviewCount > 0
    ? feedbackUser.reduce((sum, item) => sum + Number(item?.rating || 0), 0) /
      reviewCount
    : 0;
  


  // ==============================
  // LẤY CHI TIẾT SẢN PHẨM
  // ==============================

 const fetchProductDetail = async () => {
  try {
    const res = await productDetail(id);

    console.log("Product detail:", res);

    // Lấy sản phẩm chính
    const productData =
      res?.metadata?.product ||
      res?.metadata ||
      res?.data ||
      res;

    setProduct(productData);

    // Lấy danh sách sản phẩm liên quan
    const relatedData =
      res?.metadata?.brandProducts ||
      res?.brandProducts ||
      res?.metadata?.relatedProducts ||
      res?.relatedProducts ||
      [];

    setRelatedProducts(
      Array.isArray(relatedData) ? relatedData : []
    );

    // Lấy danh sách đánh giá khách hàng
    const feedbackData =
      res?.metadata?.feedbackUser ||
      res?.feedbackUser ||
      [];

    setFeedbackUser(
      Array.isArray(feedbackData) ? feedbackData : []
    );

  } catch (error) {
    console.error("Lỗi lấy chi tiết sản phẩm:", error);
  } finally {
    setLoading(false);
  }
};
  const getHeartProduct = async () => {
  try {
    const res = await requestGetHeartProduct();
    const list = Array.isArray(res) ? res : res?.data || res?.metadata || [];
    setDataHeartProducts(list);
  } catch (error) {
    console.error("Lỗi lấy sản phẩm yêu thích:", error);
  }
};

  useEffect(() => {
    if (!id) return undefined;
    getHeartProduct();

    Promise.resolve().then(() => fetchProductDetail());

    return undefined;
  }, [id]);
useEffect(() => {
  if (descRef.current) {
    setIsLongDesc(descRef.current.scrollHeight > DESC_MAX_HEIGHT);
  }
  setShowFullDesc(false);
}, [product?.descriptionProduct]);
  // ==============================
  // LOADING
  // ==============================
  if (loading) {
    return (
      <>
        <Header />

        <div className="flex min-h-[500px] items-center justify-center bg-surface text-on-surface">
          <div className="text-lg text-gray-500 dark:text-on-surface-variant">Đang tải sản phẩm...</div>
        </div>

        <Footer />
      </>
    );
  }

  // ==============================
  // KHÔNG TÌM THẤY SẢN PHẨM
  // ==============================
  if (!product) {
    return (
      <>
        <Header />

        <div className="flex min-h-[500px] items-center justify-center bg-surface text-on-surface">
          <p className="text-lg text-gray-500 dark:text-on-surface-variant">Không tìm thấy sản phẩm</p>
        </div>

        <Footer />
      </>
    );
  }

  const images = Array.isArray(product?.imagesProduct)
    ? product.imagesProduct
    : [];

  const name = product?.nameProduct || "Chưa có tên";
  const originalPrice = Number(product?.priceProduct || 0);
  // Dùng chung hàm với các card: bỏ qua giảm giá đã hết hạn
  const discount = getEffectiveDiscount(product || {});
  const price =
    discount > 0
      ? Math.round(originalPrice * (1 - discount / 100))
      : originalPrice;

  const stock = Number(product?.stockProduct || 0);

  const description = product?.descriptionProduct || "";



  const metadata = product?.metadata || {};

  // Giá gốc trước khi giảm
   // Giá gốc chỉ hiện khi đang có giảm giá
  const oldPrice = discount > 0 ? originalPrice : null;

  // ==============================
  // TĂNG GIẢM SỐ LƯỢNG
  // ==============================

  const increaseQuantity = () => {
    setQuantity((prev) => Math.min(prev + 1, stock));
  };

  const decreaseQuantity = () => {
    setQuantity((prev) => Math.max(1, prev - 1));
  };
  const onLogin = () => {
    navigate("/login");
  };
const handleAddToCart = async () => {
  try {
    const data = {
      productId: id,
      quantity,
    };
    const res = await requestAddToCart(data);
    
    // Gọi lại API lấy chi tiết sản phẩm để cập nhật stock mới
    await fetchProductDetail(); 
    await getCart(); // Cập nhật giỏ hàng sau khi thêm sản phẩm
    
    message.success(res.message);
  } catch (error) {
    message.error(error?.response?.data?.message || "Thêm thất bại");
  }
};
 const handleHeartProduct = async () => {
  try {
    const res = await requestHeartProduct(id);
    message.success(res?.message || "Thành công");
    await getHeartProduct(); // cập nhật lại danh sách để đổi nút
  } catch (error) {
    message.error(error?.response?.data?.message || "Có lỗi xảy ra");
  }
};

  return (
    <div className="min-h-screen bg-surface">
      {/* HEADER */}
      <header>
        <Header />
      </header>

      {/* BREADCRUMB */}
      <div className="mx-auto max-w-[1230px] px-4 py-4 text-sm text-gray-500 dark:text-on-surface-variant">
        <span className="cursor-pointer hover:text-[#c92127]">Trang chủ</span>

        <span className="mx-2">&gt;</span>

        <span className="cursor-pointer hover:text-[#c92127]">Sản phẩm</span>

        <span className="mx-2">&gt;</span>

        <span className="text-gray-700 dark:text-on-surface">{name}</span>
      </div>

      {/* MAIN */}
      <main className="mx-auto max-w-[1230px] px-4 pb-10">
        {/* PRODUCT MAIN */}
        <div className="mb-6 flex flex-col gap-8 rounded-lg bg-white p-6 shadow-sm dark:bg-surface-container-low md:flex-row">
          {/* ==============================
              LEFT - IMAGES
          ============================== */}

          <div className="flex w-full flex-col items-center md:w-5/12">
            {/* MAIN IMAGE */}
            <div className="relative mb-4 flex h-[400px] w-full items-center justify-center overflow-hidden rounded-md border border-gray-100 p-4 dark:border-outline-variant">
              {images.length > 0 ? (
                <img
                  src={images[selectedImage]}
                  alt={name}
                  className="h-full max-h-full w-full object-contain"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gray-100 text-gray-400 dark:bg-surface-container-high dark:text-on-surface-variant">
                  Không có hình ảnh
                </div>
              )}

              {/* DISCOUNT */}
              {discount > 0 && (
                <span className="absolute left-4 top-4 rounded bg-red-100 px-2 py-1 text-xs font-bold text-red-600">
                  FLASH SALE
                </span>
              )}
            </div>

            {/* THUMBNAILS */}
            {images.length > 0 && (
              <div className="mb-6 flex w-full flex-wrap justify-center gap-2">
                {images.map((image, index) => (
                  <button
                    key={index}
                    onClick={() => setSelectedImage(index)}
                    className={`h-20 w-16 overflow-hidden rounded border-2 p-1 ${
                      selectedImage === index
                        ? "border-[#c92127]"
                        : "border-gray-200 hover:border-[#c92127] dark:border-outline-variant"
                    }`}
                  >
                    <img
                      src={image}
                      alt={`Thumbnail ${index + 1}`}
                      className="h-full w-full object-contain"
                    />
                  </button>
                ))}
              </div>
            )}

            {/* BUTTONS */}
            {!dataUser && !dataUser?._id ? (
              <div className="w-full px-2">
                <button
                  onClick={onLogin}
                  type="button"
                  className="
        w-full
        rounded-lg
        border-2
        border-gray-300 dark:border-outline-variant
        bg-gray-100 dark:bg-surface-container-high
        px-6
        py-3
        text-sm
        font-semibold
        text-gray-600 dark:text-on-surface-variant
        shadow-sm
        transition-all
        duration-200
        hover:border-[#c92127]
        hover:bg-red-50
        hover:text-[#c92127]
        active:scale-[0.98]
      "
                >
                  Vui lòng đăng nhập để mua hàng
                </button>
              </div>
            ) : (
              <div className="flex w-full gap-4 px-2">
                <button
                  disabled={stock <= 0}
                  className="
                  flex flex-1
                  items-center
                  justify-center
                  gap-2
                  rounded
                  border-2
                  border-[#c92127]
                  py-3
                  font-bold
                  text-[#c92127]
                  transition
                  hover:bg-red-50
                  disabled:cursor-not-allowed
                  disabled:opacity-50
                "
                  onClick={handleAddToCart}
                >
                  <ShoppingCart size={20} />
                  Thêm vào giỏ
                </button>

                
<button
  onClick={handleHeartProduct}
  className="flex-1 rounded border-2 border-[#ff424e] bg-[#ff424e] py-3 font-bold text-white transition hover:bg-[#e63a45]"
>
  {isFavorite ? "Xoá yêu thích" : "Yêu thích sản phẩm"}
</button>
              </div>
            )}

            {/* POLICY */}
            <div className="mt-6 w-full px-2 text-sm text-gray-700 dark:text-on-surface">
              <p className="mb-3 font-bold">
                Chính sách ưu đãi của Bookstore.com
              </p>

              <ul className="space-y-3">
                <li className="flex items-start gap-2">
                  <Truck size={20} className="flex-shrink-0 text-green-600" />

                  <span>
                    <b>Thời gian giao hàng:</b> Giao nhanh và uy tín
                  </span>
                </li>

                <li className="flex items-start gap-2">
                  <RotateCcw
                    size={20}
                    className="flex-shrink-0 text-blue-500"
                  />

                  <span>
                    <b>Chính sách đổi trả:</b> Đổi trả miễn phí toàn quốc
                  </span>
                </li>

                <li className="flex items-start gap-2">
                  <Gift size={20} className="flex-shrink-0 text-orange-500" />

                  <span>
                    <b>Chính sách khách sỉ:</b> Ưu đãi khi mua số lượng lớn
                  </span>
                </li>
              </ul>
            </div>
          </div>

          {/* ==============================
              RIGHT - PRODUCT INFO
          ============================== */}

          <div className="w-full md:w-7/12">
            {/* PRODUCT NAME */}
            <h1 className="mb-3 text-2xl font-normal leading-tight text-[#333] dark:text-on-surface">
              {name}
            </h1>

            {/* BASIC INFO */}
            <div className="mb-4 grid grid-cols-1 gap-y-2 text-sm text-gray-700 dark:text-on-surface sm:grid-cols-2">
              <div>
                Tác giả:{" "}
                <span className="font-bold">
                  {metadata?.author || "Đang cập nhật"}
                </span>
              </div>

              <div>
                Nhà xuất bản:{" "}
                <span className="font-bold">
                  {metadata?.publishingHouse || "Đang cập nhật"}
                </span>
              </div>

              <div>
                Nhà cung cấp:{" "}
                <span className="font-bold text-blue-600">
                  {metadata?.company || "Đang cập nhật"}
                </span>
              </div>

              <div>
                Hình thức bìa:{" "}
                <span className="font-bold">
                  {metadata?.type === 1 || metadata?.type === "1"
    ? "Bìa cứng"
    : metadata?.type === 2 || metadata?.type === "2"
    ? "Bìa mềm"
    : "Đang cập nhật"}
                </span>
              </div>
            </div>

            {/* STOCK */}
            <div className="mb-4 text-sm">
              {stock > 0 ? (
                <span className="font-medium text-green-600">
                  Còn hàng: {stock} sản phẩm
                </span>
              ) : (
                <span className="font-medium text-red-600">Hết hàng</span>
              )}
            </div>

            {/* RATING */}
<div className="mb-4 flex items-center gap-3 text-sm text-gray-500 dark:text-on-surface-variant">
  <div className="flex">
    {[1, 2, 3, 4, 5].map((star) => (
      <span
        key={star}
        className={
          star <= Math.round(averageRating)
            ? "text-yellow-400"
            : "text-gray-300 dark:text-outline"
        }
      >
        ★
      </span>
    ))}
  </div>

  {reviewCount > 0 && (
    <span className="font-medium text-gray-700 dark:text-on-surface">
      {averageRating.toFixed(1)}
    </span>
  )}

  <span>({reviewCount} đánh giá)</span>
</div>

            {/* FLASH SALE */}
            {discount > 0 && (
              <div className="mb-4 overflow-hidden rounded-md border border-red-100 bg-red-50 dark:border-outline-variant dark:bg-surface-container-high">
                <div className="flex items-center justify-between bg-gradient-to-r from-red-600 to-red-400 px-4 py-2 text-white">
                  <div className="flex items-center gap-2 text-xl font-bold italic">
                    <Zap size={22} fill="currentColor" />
                    FLASH SALE
                  </div>

                  <span className="rounded bg-black/30 px-2 py-1 text-xs">
                    ĐANG GIẢM GIÁ
                  </span>
                </div>

                <div className="p-3">
                  <p className="text-sm text-gray-600 dark:text-on-surface-variant">
                    Sản phẩm đang được giảm {discount}%
                  </p>
                </div>
              </div>
            )}

            {/* PRICE */}
            <div className="mb-2 flex items-end gap-3">
              <span className="text-3xl font-bold text-[#c92127]">
                {price.toLocaleString("vi-VN")} đ
              </span>

              {oldPrice && (
                <span className="text-lg text-gray-400 line-through dark:text-on-surface-variant">
                  {oldPrice.toLocaleString("vi-VN")} đ
                </span>
              )}

              {discount > 0 && (
                <span className="rounded bg-[#c92127] px-2 py-1 text-xs font-bold text-white">
                  -{discount}%
                </span>
              )}
            </div>

            <p className="mb-6 cursor-pointer text-sm italic text-blue-600 hover:underline">
              Chính sách khuyến mãi trên chỉ áp dụng tại Bookstore.com &gt;
            </p>

            {/* SHIPPING */}
            <div className="mb-6 rounded-md border border-gray-200 p-4 dark:border-outline-variant">
              <h3 className="mb-3 border-b pb-2 text-base font-bold">
                Thông tin vận chuyển
              </h3>

              <div className="mb-3 text-sm">
                Giao hàng đến <span className="font-bold">Địa chỉ của bạn</span>
                <button className="ml-2 text-blue-500 hover:underline" onClick={() => navigate("/address")}>
                  Thay đổi
                </button>
              </div>

              <div className="flex items-start gap-3">
                <Truck
                  size={24}
                  className="mt-0.5 flex-shrink-0 text-green-600"
                />

                <div>
                  <p className="text-sm font-bold">Giao hàng tiêu chuẩn</p>

                  <p className="text-sm text-gray-500 dark:text-on-surface-variant">
                    Dự kiến giao{" "}
                    <span className="font-bold text-gray-700 dark:text-on-surface">2 - 5 ngày</span>
                  </p>
                </div>
              </div>
            </div>

            {/* PROMOTION
            <div className="mb-6 border-b border-gray-100 pb-6">
              <div className="mb-3 flex items-center gap-2 text-sm">
                <span className="font-bold">Ưu đãi liên quan</span>

                <span className="cursor-pointer text-blue-500 hover:underline">
                  Xem thêm &gt;
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                <span className="rounded border border-blue-200 bg-blue-50 px-2 py-1 text-xs text-blue-700">
                  🎟 Giảm ngay 100k
                </span>

                <span className="rounded border border-blue-200 bg-blue-50 px-2 py-1 text-xs text-blue-700">
                  🎟 Giảm ngay 50k
                </span>

                <span className="rounded border border-pink-200 bg-pink-50 px-2 py-1 text-xs text-pink-700">
                  🎁 Hộp quà tặng
                </span>
              </div>
            </div> */}

            {/* QUANTITY */}
            <div className="flex items-center gap-4">
              <span className="text-sm font-bold">Số lượng:</span>

              <div className="flex h-9 w-28 overflow-hidden rounded border border-gray-300 dark:border-outline-variant">
                <button
                  onClick={decreaseQuantity}
                  disabled={stock <= 0}
                  className="flex flex-1 items-center justify-center bg-gray-100 hover:bg-gray-200 disabled:opacity-50 dark:bg-surface-container-high dark:hover:bg-surface-container-highest"
                >
                  <Minus size={16} />
                </button>

                <input
                  type="text"
                  value={quantity}
                  readOnly
                  className="w-12 border-none bg-transparent p-0 text-center text-sm text-on-surface focus:ring-0"
                />

                <button
                  onClick={increaseQuantity}
                  disabled={stock <= 0 || quantity >= stock}
                  className="flex flex-1 items-center justify-center bg-gray-100 hover:bg-gray-200 disabled:opacity-50 dark:bg-surface-container-high dark:hover:bg-surface-container-highest"
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ==============================
            THÔNG TIN CHI TIẾT
        ============================== */}

        <div className="mb-6 rounded-lg bg-white p-6 shadow-sm dark:bg-surface-container-low">
          <h2 className="mb-4 text-lg font-bold">Thông tin chi tiết</h2>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <tbody>
                <tr className="border-b border-gray-100 dark:border-outline-variant">
                  <th className="w-[200px] py-3 text-left font-normal text-gray-500 dark:text-on-surface-variant">
                    Mã sản phẩm
                  </th>

                  <td className="py-3">{product?._id}</td>
                </tr>

                <tr className="border-b border-gray-100 dark:border-outline-variant">
                  <th className="py-3 text-left font-normal text-gray-500 dark:text-on-surface-variant">
                    Tên sản phẩm
                  </th>

                  <td className="py-3">{name}</td>
                </tr>

                <tr className="border-b border-gray-100 dark:border-outline-variant">
                  <th className="py-3 text-left font-normal text-gray-500 dark:text-on-surface-variant">
                    Nhà xuất bản
                  </th>

                  <td className="py-3">
                    {metadata?.publishingHouse || "Đang cập nhật"}
                  </td>
                </tr>

                <tr className="border-b border-gray-100 dark:border-outline-variant">
                  <th className="py-3 text-left font-normal text-gray-500 dark:text-on-surface-variant">
                    Tác giả
                  </th>

                  <td className="py-3">
                    {metadata?.author || "Đang cập nhật"}
                  </td>
                </tr>

                <tr className="border-b border-gray-100 dark:border-outline-variant">
                  <th className="py-3 text-left font-normal text-gray-500 dark:text-on-surface-variant">
                    Hình thức bìa
                  </th>

                  <td className="py-3">
                   {metadata?.type === 1 || metadata?.type === "1"
    ? "Bìa cứng"
    : metadata?.type === 2 || metadata?.type === "2"
    ? "Bìa mềm"
    : "Đang cập nhật"}
                  </td>
                </tr>

                <tr className="border-b border-gray-100 dark:border-outline-variant">
                  <th className="py-3 text-left font-normal text-gray-500 dark:text-on-surface-variant">
                    Tồn kho
                  </th>

                  <td className="py-3">{stock}</td>
                </tr>

              <tr>
    <th className="py-3 text-left font-normal text-gray-500 dark:text-on-surface-variant">
        Danh mục
    </th>

    <td className="py-3">
        {product?.categoryProduct?.nameCategory || "Đang cập nhật"}
    </td>
</tr>   
              </tbody>
            </table>
          </div>
        </div>

        {/* ==============================
            MÔ TẢ SẢN PHẨM
        ============================== */}

        <div className="mb-6 rounded-lg bg-white p-6 shadow-sm dark:bg-surface-container-low">
  <h2 className="mb-4 text-lg font-bold">Mô tả sản phẩm</h2>

  <div className="text-sm leading-relaxed text-gray-700 dark:text-on-surface">
    <p className="mb-3 font-bold">{name}</p>

    <div className="relative">
      <div
        ref={descRef}
        className="prose max-w-none overflow-hidden transition-all duration-300"
        style={{
          maxHeight: showFullDesc || !isLongDesc ? "none" : `${DESC_MAX_HEIGHT}px`,
        }}
        dangerouslySetInnerHTML={{
          __html: description || "Chưa có mô tả sản phẩm.",
        }}
      />

      {/* Lớp mờ dần ở đáy khi đang thu gọn */}
      {isLongDesc && !showFullDesc && (
        <div className="pointer-events-none absolute bottom-0 left-0 h-20 w-full bg-gradient-to-t from-white to-transparent dark:from-surface-container-low" />
      )}
    </div>

    {isLongDesc && (
      <div className="mt-3 text-center">
        <button
          type="button"
          onClick={() => setShowFullDesc((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded-md border border-gray-300 px-4 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-outline-variant dark:text-on-surface dark:hover:bg-surface-container-high"
        >
          {showFullDesc ? (
            <>Thu gọn <ChevronUp size={16} /></>
          ) : (
            <>Xem thêm <ChevronDown size={16} /></>
          )}
        </button>
      </div>
    )}
  </div>
</div>
        {/* ==============================
    SẢN PHẨM LIÊN QUAN
============================== */}

<RelatedProducts products={relatedProducts} />

{/* ==============================
    ĐÁNH GIÁ KHÁCH HÀNG
============================== */}

<CustomerReviews reviews={feedbackUser} />
      </main>

      {/* FOOTER */}
      <footer>
        <Footer />
      </footer>
    </div>
  );
}

export default DetailProduct;
