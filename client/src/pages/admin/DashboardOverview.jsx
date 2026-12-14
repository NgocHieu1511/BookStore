
import { useCallback, useEffect, useState } from "react";
import {
  Wallet,
  ShoppingCart,
  BookOpen,
  UserPlus,
  TrendingUp,
  TrendingDown,
  Clock,
  AlertTriangle,
  RefreshCw,
  ChevronRight,
  ArrowRight,
  Package,
} from "lucide-react";

import { Bar } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from "chart.js";

import { requestGetOverview } from "../../config/statisticalRequest";
import { useStore } from "../../hooks/useStore";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend
);

// ==================== FORMAT ====================

const formatMoney = (value) =>
  Number(value || 0).toLocaleString("vi-VN") + " ₫";

const formatNumber = (value) =>
  Number(value || 0).toLocaleString("vi-VN");

const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString("vi-VN") : "—";

const DAY_NAMES = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

const formatDayLabel = (dateKey) => {
  const [, month, day] = dateKey.split("-");
  const dayOfWeek = new Date(
    `${dateKey}T12:00:00+07:00`
  ).getDay();

  return `${DAY_NAMES[dayOfWeek]} ${day}/${month}`;
};

// ==================== STATUS ====================

const statusLabels = {
  pending: "Chờ xác nhận",
  confirmed: "Đã xác nhận",
  shipping: "Đang giao hàng",
  delivered: "Đã giao hàng",
  completed: "Hoàn thành",
  cancelled: "Đã hủy",
};

const statusColors = {
  pending: "bg-[#FFF0D8] text-[#904D00]",
  confirmed: "bg-[#DFF4FF] text-[#005D76]",
  shipping: "bg-purple-100 text-purple-800",
  delivered: "bg-[#FE932C]/20 text-[#904D00]",
  completed: "bg-[#DFF4FF] text-[#005D76]",
  cancelled: "bg-[#FFDAD6] text-[#93000A]",
};

// ==================== CHANGE BADGE ====================

function ChangeBadge({ value }) {
  if (value === null || value === undefined) {
    return (
      <span className="text-xs font-medium text-[#8C716C]">
        Hôm qua chưa có dữ liệu
      </span>
    );
  }

  const isUp = Number(value) >= 0;
  const Icon = isUp ? TrendingUp : TrendingDown;

  return (
    <span
      className={`inline-flex items-center gap-1 text-xs font-semibold ${
        isUp ? "text-[#005D76]" : "text-[#BA1A1A]"
      }`}
    >
      <Icon size={14} />
      {isUp ? "+" : ""}
      {value}% so với hôm qua
    </span>
  );
}

// ==================== STAT CARD ====================

function StatCard({
  title,
  value,
  change,
  description,
  icon: Icon,
  loading,
}) {
  return (
    <article className="flex h-full flex-col justify-between gap-4 rounded-xl border border-[#E0BFB9] bg-white p-5 transition-all duration-200 hover:-translate-y-1 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm font-semibold text-[#59413D]">
          {title}
        </span>

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#FFF0EE] text-[#A02918]">
          <Icon size={21} strokeWidth={2} />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <h2 className="truncate text-2xl font-bold tabular-nums text-[#251816]">
          {loading ? "..." : value}
        </h2>

        {!loading && <ChangeBadge value={change} />}

        <p className="text-xs text-[#806762]">
          {loading ? "Đang tải dữ liệu..." : description}
        </p>
      </div>
    </article>
  );
}

// ==================== SECTION HEADER ====================

function SectionHeader({
  icon: Icon,
  title,
  description,
  iconColor = "text-[#A02918]",
}) {
  return (
    <div className="flex items-center gap-3">
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#FFF0EE] ${iconColor}`}
      >
        <Icon size={21} />
      </div>

      <div className="min-w-0">
        <h2 className="text-lg font-bold text-[#251816]">
          {title}
        </h2>

        {description && (
          <p className="mt-0.5 text-xs text-[#806762]">
            {description}
          </p>
        )}
      </div>
    </div>
  );
}

// ==================== DASHBOARD ====================

function DashboardOverview() {
  const { dataUser } = useStore();
  const admin = dataUser?.user;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // ==================== FETCH DATA ====================

  const fetchData = useCallback(async () => {
    try {
      const res = await requestGetOverview();

      setData(res.metadata);
      setError("");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Không thể tải dữ liệu Dashboard. Hãy kiểm tra backend và quyền Admin."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = "Dashboard | BookStore Admin";
    void fetchData();
  }, [fetchData]);

  // ==================== DATA ====================

  const last7Days = data?.last7Days ?? [];
  const recentOrders = data?.recentOrders ?? [];
  const lowStockProducts = data?.lowStock?.products ?? [];

  const weekRevenue = last7Days.reduce(
    (sum, day) => sum + Number(day.revenue || 0),
    0
  );

  // ==================== CHART ====================

  const chartData = {
    labels: last7Days.map((day) =>
      formatDayLabel(day.date)
    ),

    datasets: [
      {
        label: "Doanh thu",
        data: last7Days.map((day) => day.revenue),

        backgroundColor: "#E0BFB9",
        hoverBackgroundColor: "#A02918",

        borderColor: "#A02918",
        borderWidth: 1,

        borderRadius: 5,
        borderSkipped: false,

        maxBarThickness: 42,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,

    plugins: {
      legend: {
        display: false,
      },

      tooltip: {
        backgroundColor: "#251816",
        titleColor: "#FFFFFF",
        bodyColor: "#FFFFFF",
        padding: 12,
        cornerRadius: 8,

        callbacks: {
          label: (ctx) =>
            `Doanh thu: ${formatMoney(ctx.parsed.y)}`,
        },
      },
    },

    scales: {
      x: {
        grid: {
          display: false,
        },

        border: {
          display: false,
        },

        ticks: {
          color: "#806762",
          font: {
            size: 11,
          },
        },
      },

      y: {
        beginAtZero: true,

        grid: {
          color: "#F6DDD9",
          drawBorder: false,
        },

        border: {
          display: false,
        },

        ticks: {
          color: "#806762",
          padding: 10,

          callback: (value) =>
            new Intl.NumberFormat("vi-VN", {
              notation: "compact",
            }).format(value),
        },
      },
    },
  };

  // ==================== REFRESH ====================

  const handleRefresh = () => {
    setLoading(true);
    setError("");
    fetchData();
  };

  // ==================== RENDER ====================

  return (
    <main className="min-h-screen bg-[#FFF8F6] p-4 sm:p-6 lg:p-8">

      {/* ==================== HEADER ==================== */}

      <header className="mb-8 flex flex-wrap items-center justify-between gap-5">
        <div className="flex flex-col gap-2">

          {/* Breadcrumb */}
          <nav className="flex flex-wrap items-center gap-2 text-xs text-[#806762] sm:text-sm">
            <span>Trang chủ</span>
            <ChevronRight size={14} />

            <span>Quản trị hệ thống</span>
            <ChevronRight size={14} />

            <span className="font-semibold text-[#251816]">
              Tổng quan
            </span>
          </nav>

          <h1 className="text-3xl font-bold tracking-tight text-[#251816] sm:text-4xl">
            Dashboard
          </h1>

          <p className="text-sm text-[#806762]">
            Xin chào,{" "}
            <span className="font-semibold text-[#A02918]">
              {admin?.fullName || "Quản trị viên"}
            </span>
            {" "}— đây là tình hình kinh doanh hôm nay của BookStore.
          </p>
        </div>

        {/* Refresh */}
        <button
          type="button"
          onClick={handleRefresh}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg bg-[#A02918] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#802316] hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw
            size={17}
            className={loading ? "animate-spin" : ""}
          />

          Làm mới dữ liệu
        </button>
      </header>

      {/* ==================== ERROR ==================== */}

      {error && (
        <div className="mb-6 flex items-start gap-3 rounded-lg border border-[#FFDAD6] bg-[#FFF0EE] p-4 text-sm text-[#93000A]">
          <AlertTriangle size={20} className="shrink-0" />

          <div>
            <p className="font-semibold">
              Có lỗi xảy ra
            </p>

            <p className="mt-1">
              {error}
            </p>

            <button
              type="button"
              onClick={handleRefresh}
              className="mt-2 font-semibold underline"
            >
              Thử tải lại
            </button>
          </div>
        </div>
      )}

      {/* ==================== STATISTICS ==================== */}

      <section
        aria-label="Chỉ số kinh doanh hôm nay"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <StatCard
          title="Doanh thu hôm nay"
          value={formatMoney(data?.today?.revenue)}
          change={data?.change?.revenue}
          description="Không tính đơn đã hủy"
          icon={Wallet}
          loading={loading || !data}
        />

        <StatCard
          title="Đơn hàng hôm nay"
          value={formatNumber(data?.today?.orders)}
          change={data?.change?.orders}
          description={`${formatNumber(data?.pendingOrders)} đơn đang chờ xác nhận`}
          icon={ShoppingCart}
          loading={loading || !data}
        />

        <StatCard
          title="Sách đã bán hôm nay"
          value={formatNumber(data?.today?.soldProducts)}
          change={data?.change?.soldProducts}
          description={`${formatNumber(data?.totals?.products)} đầu sách trong kho`}
          icon={BookOpen}
          loading={loading || !data}
        />

        <StatCard
          title="Người dùng mới"
          value={formatNumber(data?.today?.newUsers)}
          change={data?.change?.newUsers}
          description="Tài khoản đăng ký hôm nay"
          icon={UserPlus}
          loading={loading || !data}
        />
      </section>

      {/* ==================== CHART + LOW STOCK ==================== */}

      <section className="mt-7 grid grid-cols-1 items-stretch gap-5 xl:grid-cols-12">

        {/* Revenue Chart */}
        <article className="flex flex-col gap-6 rounded-xl border border-[#E0BFB9] bg-white p-5 shadow-sm xl:col-span-8 lg:p-6">

          <div className="flex flex-wrap items-center justify-between gap-4">
            <SectionHeader
              icon={TrendingUp}
              title="Doanh thu 7 ngày gần nhất"
              description={`Tổng 7 ngày: ${formatMoney(weekRevenue)}`}
              iconColor="text-[#005D76]"
            />

            <span className="rounded-full bg-[#FFF0EE] px-3 py-1.5 text-xs font-semibold text-[#A02918]">
              7 ngày gần nhất
            </span>
          </div>

          {loading || !data ? (
            <div className="flex h-64 items-center justify-center text-sm text-[#806762]">
              Đang tải biểu đồ...
            </div>
          ) : last7Days.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-sm text-[#806762]">
              Chưa có dữ liệu doanh thu.
            </div>
          ) : (
            <div className="h-64 w-full">
              <Bar
                data={chartData}
                options={chartOptions}
              />
            </div>
          )}
        </article>

        {/* Low Stock */}
        <article className="flex flex-col justify-between gap-5 rounded-xl border border-[#E0BFB9] bg-white p-5 shadow-sm xl:col-span-4 lg:p-6">

          <div className="flex flex-col gap-5">

            <SectionHeader
              icon={AlertTriangle}
              title="Cảnh báo tồn kho"
              description={
                data
                  ? `${data.lowStock?.count ?? 0} sản phẩm còn từ 5 cuốn trở xuống`
                  : "Tồn kho từ 5 cuốn trở xuống"
              }
              iconColor="text-[#904D00]"
            />

            {/* Product List */}
            {loading || !data ? (
              <p className="py-5 text-center text-sm text-[#806762]">
                Đang tải dữ liệu...
              </p>
            ) : lowStockProducts.length === 0 ? (
              <div className="rounded-lg border border-[#B5D8D9] bg-[#EFF9F8] p-4 text-sm text-[#005D76]">
                <div className="flex items-center gap-2 font-semibold">
                  <Package size={18} />
                  Kho hàng ổn định
                </div>

                <p className="mt-1">
                  Không có sản phẩm tồn kho thấp.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {lowStockProducts.map((product) => (
                  <div
                    key={product._id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[#E0BFB9] bg-[#FFF8F6] p-3 transition-colors hover:bg-[#FFF0EE]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#251816]">
                        {product.nameProduct}
                      </p>

                      <p className="mt-1 text-xs text-[#806762]">
                        Sản phẩm trong kho
                      </p>
                    </div>

                    <span className="shrink-0 rounded-full bg-[#FFDAD6] px-3 py-1 text-xs font-bold text-[#93000A]">
                      Còn {product.stockProduct}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Inventory link placeholder */}
          <div className="flex items-center justify-center gap-2 rounded-lg border border-[#E0BFB9] bg-[#FFF0EE] px-4 py-3 text-sm font-semibold text-[#A02918]">
            <Package size={17} />
            <span>Danh sách sản phẩm tồn kho thấp</span>
            <ArrowRight size={16} />
          </div>
        </article>
      </section>

      {/* ==================== RECENT ORDERS ==================== */}

      <section className="mt-7 overflow-hidden rounded-xl border border-[#E0BFB9] bg-white shadow-sm">

        {/* Table Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E0BFB9] p-5 lg:p-6">
          <SectionHeader
            icon={Clock}
            title="Đơn hàng gần đây"
            description="5 đơn hàng mới nhất"
            iconColor="text-[#005D76]"
          />
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[750px] border-collapse text-left">

            <thead>
              <tr className="border-b border-[#E0BFB9] bg-[#FFF8F6] text-xs font-bold uppercase tracking-wide text-[#806762]">
                <th className="px-5 py-4">
                  Mã đơn
                </th>

                <th className="px-5 py-4">
                  Khách hàng
                </th>

                <th className="px-5 py-4">
                  Ngày đặt
                </th>

                <th className="px-5 py-4">
                  Thanh toán
                </th>

                <th className="px-5 py-4 text-right">
                  Trạng thái
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#F6DDD9]">

              {/* Loading */}
              {loading && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-12 text-center text-sm text-[#806762]"
                  >
                    Đang tải danh sách đơn hàng...
                  </td>
                </tr>
              )}

              {/* Empty */}
              {!loading && recentOrders.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-12 text-center text-sm text-[#806762]"
                  >
                    Chưa có đơn hàng nào.
                  </td>
                </tr>
              )}

              {/* Orders */}
              {!loading &&
                recentOrders.map((order) => (
                  <tr
                    key={order._id}
                    className="transition-colors duration-150 hover:bg-[#FFF8F6]"
                  >
                    <td className="px-5 py-4">
                      <span className="font-mono text-sm font-bold text-[#A02918]">
                        #{String(order._id).slice(-8).toUpperCase()}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <span className="text-sm font-semibold text-[#251816]">
                        {order.fullName || "—"}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <span className="text-sm text-[#806762]">
                        {formatDate(order.createdAt)}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <span className="text-sm font-semibold tabular-nums text-[#251816]">
                        {formatMoney(
                          order.finalPrice ?? order.totalPrice
                        )}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-right">
                      <span
                        className={`inline-flex whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ${
                          statusColors[order.status] ||
                          "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {statusLabels[order.status] ||
                          order.status ||
                          "—"}
                      </span>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

export default DashboardOverview;
