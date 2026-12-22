
import { useNavigate } from "react-router-dom";
import { Star } from "lucide-react";
import { getEffectiveDiscount } from "../../../utils/price";

function RelatedProducts({ products = [] }) {
  const navigate = useNavigate();

  const productList = Array.isArray(products) ? products : [];

  if (productList.length === 0) {
    return null;
  }

  return (
    <section className="mb-6 rounded-lg bg-white p-6 shadow-sm dark:bg-surface-container-low">

      {/* Tiêu đề */}
      <div className="mb-5 flex items-center
        justify-between border-b border-gray-100 pb-3 dark:border-outline-variant">

        <h2 className="text-xl font-bold text-gray-900 dark:text-on-surface">
          Sản phẩm liên quan
        </h2>

        <span className="text-sm text-gray-400 dark:text-on-surface-variant">
          {productList.length} sản phẩm
        </span>
      </div>

      {/* Danh sách sản phẩm */}
      <div className="grid grid-cols-2 gap-4
        sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">

        {productList.slice(0, 5).map((item) => {
          const images = Array.isArray(item.imagesProduct)
            ? item.imagesProduct
            : [];

          const image = images[0];

          const originalPrice = Number(item.priceProduct || 0);
          const discount = getEffectiveDiscount(item);
          const price =
            discount > 0
              ? Math.round(originalPrice * (1 - discount / 100))
              : originalPrice;
          const oldPrice = discount > 0 ? originalPrice : null;

          return (
            <div
              key={item._id}
              onClick={() => navigate(`/product/${item._id}`)}
              className="group cursor-pointer overflow-hidden
                rounded-lg border border-gray-100
                transition hover:border-red-200 dark:border-outline-variant
                hover:shadow-md dark:border-outline-variant"
            >

              {/* Ảnh sản phẩm */}
              <div className="relative flex h-44
                items-center justify-center
                overflow-hidden bg-white p-3 dark:bg-surface-container-high">

                {image ? (
                  <img
                    src={image}
                    alt={item.nameProduct}
                    className="h-full w-full object-contain
                      transition duration-300
                      group-hover:scale-105"
                  />
                ) : (
                  <div className="text-sm text-gray-400 dark:text-on-surface-variant">
                    Không có hình ảnh
                  </div>
                )}

                {/* Nhãn giảm giá */}
                {discount > 0 && (
                  <span className="absolute left-2 top-2
                    rounded bg-[#c92127] px-2 py-1
                    text-xs font-bold text-white">
                    -{discount}%
                  </span>
                )}
              </div>

              {/* Thông tin sản phẩm */}
              <div className="p-3">

                <h3 className="mb-2 line-clamp-2
                  min-h-10 text-sm font-medium
                  text-gray-800 group-hover:text-[#c92127] dark:text-on-surface">
                  {item.nameProduct}
                </h3>

                {/* Giá */}
                <div className="flex flex-wrap items-center gap-2">

                  <span className="text-base font-bold
                    text-[#c92127]">
                    {price.toLocaleString("vi-VN")} đ
                  </span>

                  {oldPrice && (
                    <span className="text-xs text-gray-400
                      line-through dark:text-on-surface-variant">
                      {oldPrice.toLocaleString("vi-VN")} đ
                    </span>
                  )}
                </div>

                {/* Đánh giá */}
                <div className="mt-2 flex items-center gap-1">

                  <Star
                    size={14}
                    fill="#facc15"
                    className="text-yellow-400"
                  />

                  <span className="text-xs text-gray-500 dark:text-on-surface-variant">
                    {item.rating || 0}
                  </span>

                  <span className="ml-auto text-xs text-gray-400 dark:text-on-surface-variant">
                    Đã bán {item.countBuy || 0}
                  </span>
                </div>

              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default RelatedProducts;
