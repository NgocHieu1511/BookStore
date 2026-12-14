
import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';

import { listProductsAdmin } from '../../../../config/productRequest';
import ProductFilter from './ProductFilter';

import Checkbox from '@mui/material/Checkbox';

import AddProduct from './AddProduct/AddProduct';
import ModalDeleteProduct from './ModalDelete/ModalDelete';
import ModalDeleteManyProduct from './ModalDeleteMany/ModalDeleteMany';
import PaginationPage from '../../../../components/Pagination/Pagination';
import ImportExport from './ImportExport';

import {
    BookOpen,
    CheckCircle2,
    AlertTriangle,
    Tag,
    Plus,
    Edit,
    Trash2,
    Package,
    Search,
    ChevronLeft,
    ChevronRight,
    X,
} from 'lucide-react';

function HomeProducts() {
    const [dataProducts, setDataProducts] = useState([]);
    const [pageProduct, setPageProduct] = useState(1);
    const [open, setOpen] = useState(false);
    const [dataOneProduct, setDataOneProduct] = useState({});
    const [searchParams] = useSearchParams();
    const [type, setType] = useState(0);
    const [selectedIds, setSelectedIds] = useState([]);
    const [openMany, setOpenMany] = useState(false);

    // Lấy danh sách sản phẩm từ API
    const fetchData = async () => {
        try {
            const params = Object.fromEntries(
                [...searchParams.entries()].filter(
                    ([, value]) => value !== '',
                ),
            );

            const res = await listProductsAdmin({
                ...params,
                limit: 10,
            });

            setDataProducts(res?.metadata?.products || []);
            setPageProduct(
                res?.metadata?.pagination?.totalPages || 1,
            );
        } catch (error) {
            console.error('Lỗi lấy danh sách sản phẩm:', error);
            setDataProducts([]);
            setPageProduct(1);
        }
    };

    useEffect(() => {
        document.title = 'Quản lý sản phẩm';
        fetchData();
    }, [open, type, searchParams]);

    // Reset checkbox khi thay đổi bộ lọc hoặc trang
    useEffect(() => {
        setSelectedIds([]);
    }, [searchParams]);

    // Định dạng tiền Việt Nam
    const formatPrice = (price) => {
        return `${(Number(price) || 0).toLocaleString('vi-VN')} VNĐ`;
    };

    // Chuyển dữ liệu API thành dữ liệu hiển thị
    const rows = dataProducts.map((product) => ({
        id: product._id,
        img: product.imagesProduct?.[0] || '',
        name: product.nameProduct || '',
        price: Number(product.priceProduct) || 0,
        discount: Number(product.discountProduct) || 0,
        stock: Number(product.stockProduct) || 0,
        countBuy: Number(product.countBuy) || 0,

        category:
            product.categoryProduct?.nameCategory ||
            product.categoryProduct?.name ||
            product.nameCategory ||
            'Chưa phân loại',

        originalProduct: product,
    }));

    // Thống kê theo dữ liệu đang được tải
    const totalProducts = rows.length;

    const activeProducts = rows.filter(
        (product) => product.stock > 0,
    ).length;

    // Sắp hết hàng: tồn kho từ 1 đến 5
    // Hết hàng: tồn kho bằng 0
    const lowStockProducts = rows.filter(
        (product) => product.stock <= 5,
    ).length;

    const discountedProducts = rows.filter(
        (product) => product.discount > 0,
    ).length;

    // Chọn sản phẩm
    const allChecked =
        rows.length > 0 && rows.every(
            (row) => selectedIds.includes(row.id),
        );

    const someChecked =
        selectedIds.length > 0 && !allChecked;

    const handleToggleOne = (id) => {
        setSelectedIds((prev) =>
            prev.includes(id)
                ? prev.filter((item) => item !== id)
                : [...prev, id],
        );
    };

    const handleToggleAll = (checked) => {
        setSelectedIds(
            checked ? rows.map((row) => row.id) : [],
        );
    };

    const selectedProducts = rows
        .filter((row) => selectedIds.includes(row.id))
        .map((row) => ({
            id: row.id,
            name: row.name,
        }));

    // Mở form thêm sản phẩm
    const handleAddProduct = () => {
        setDataOneProduct({});
        setType(1);
    };

    // Mở form sửa sản phẩm
    const handleEditProduct = (product) => {
        setDataOneProduct(product);
        setType(1);
    };

    // Mở modal xóa sản phẩm
    const handleDeleteProduct = (product) => {
        setDataOneProduct(product);
        setOpen(true);
    };

    // Component thẻ thống kê
    const StatCard = ({
        title,
        value,
        icon: Icon,
        iconBg,
        iconColor,
        valueColor = 'text-gray-900',
    }) => (
        <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <div>
                <p className="text-xs font-medium uppercase tracking-wider text-gray-500">
                    {title}
                </p>

                <p className={`mt-1 text-2xl font-bold ${valueColor}`}>
                    {value}
                </p>
            </div>

            <div
                className={`flex h-11 w-11 items-center justify-center rounded-xl ${iconBg} ${iconColor}`}
            >
                <Icon size={21} />
            </div>
        </div>
    );

    return (
        <div className="min-h-screen w-full bg-[#f8fafb] p-4 text-gray-800 md:p-6 lg:p-8">

            {type === 0 ? (
                <>
                    {/* HEADER */}
                    <header className="mb-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight text-gray-900">
                                Quản lý sản phẩm
                            </h1>

                            <p className="mt-1 text-sm text-gray-500">
                                Quản lý kho sách, giá bán và chương trình khuyến mãi.
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                            <ImportExport onImported={fetchData} />

                            <button
                                type="button"
                                onClick={handleAddProduct}
                                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#c92127] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#a81b20]"
                            >
                                <Plus size={17} strokeWidth={2.5} />
                                Thêm sản phẩm
                            </button>
                        </div>
                    </header>

                    {/* THỐNG KÊ */}
                    <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <StatCard
                            title="Tổng sản phẩm"
                            value={totalProducts}
                            icon={BookOpen}
                            iconBg="bg-gray-100"
                            iconColor="text-gray-600"
                        />

                        <StatCard
                            title="Đang kinh doanh"
                            value={activeProducts}
                            icon={CheckCircle2}
                            iconBg="bg-emerald-50"
                            iconColor="text-emerald-600"
                            valueColor="text-emerald-600"
                        />

                        <StatCard
                            title="Sắp hết / Hết hàng"
                            value={lowStockProducts}
                            icon={AlertTriangle}
                            iconBg="bg-red-50"
                            iconColor="text-[#c92127]"
                            valueColor="text-[#c92127]"
                        />

                        <StatCard
                            title="Đang giảm giá"
                            value={discountedProducts}
                            icon={Tag}
                            iconBg="bg-amber-50"
                            iconColor="text-amber-600"
                            valueColor="text-amber-600"
                        />
                    </section>

                    {/* BỘ LỌC */}
                    <section className="mb-6 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                        <div className="mb-3 flex items-center gap-2">
                            <Search size={18} className="text-gray-500" />

                            <h2 className="text-sm font-semibold text-gray-800">
                                Tìm kiếm và lọc sản phẩm
                            </h2>
                        </div>

                        <ProductFilter />
                    </section>

                    {/* BẢNG SẢN PHẨM */}
                    <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">

                        {/* THANH CHỌN NHIỀU */}
                        {selectedIds.length > 0 && (
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-red-100 bg-red-50 px-5 py-3">
                                <div className="flex items-center gap-2 text-sm text-gray-700">
                                    <CheckCircle2
                                        size={18}
                                        className="text-[#c92127]"
                                    />

                                    Đã chọn
                                    <span className="font-bold text-[#c92127]">
                                        {selectedIds.length}
                                    </span>
                                    sản phẩm
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setSelectedIds([])}
                                        className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-600 transition hover:bg-gray-100"
                                    >
                                        <X size={14} />
                                        Bỏ chọn
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setOpenMany(true)}
                                        className="inline-flex items-center gap-1 rounded-lg bg-[#c92127] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#a81b20]"
                                    >
                                        <Trash2 size={14} />
                                        Xóa đã chọn ({selectedIds.length})
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* TIÊU ĐỀ BẢNG */}
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 px-5 py-4">
                            <div>
                                <h2 className="font-semibold text-gray-900">
                                    Danh sách sản phẩm
                                </h2>

                                <p className="mt-1 text-xs text-gray-500">
                                    Danh sách sản phẩm trong trang hiện tại
                                </p>
                            </div>

                            <div className="flex items-center gap-2 text-xs text-gray-500">
                                <Package size={16} />

                                {totalProducts} sản phẩm
                            </div>
                        </div>

                        {/* TABLE */}
                        <div className="w-full overflow-x-auto">
                            <table className="w-full min-w-[1050px] border-collapse text-left">

                                <thead>
                                    <tr className="border-b border-gray-200 bg-gray-50/80 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:bg-surface-container-high">

                                        <th className="w-12 py-4 pl-5 pr-2">
                                            <Checkbox
                                                checked={allChecked}
                                                indeterminate={someChecked}
                                                onChange={(e) =>
                                                    handleToggleAll(
                                                        e.target.checked,
                                                    )
                                                }
                                                disabled={rows.length === 0}
                                                size="small"
                                                sx={{
                                                    color: '#9ca3af',
                                                    '&.Mui-checked': {
                                                        color: '#c92127',
                                                    },
                                                    '&.MuiCheckbox-indeterminate': {
                                                        color: '#c92127',
                                                    },
                                                }}
                                                inputProps={{
                                                    'aria-label': 'Chọn tất cả sản phẩm',
                                                }}
                                            />
                                        </th>

                                        <th className="px-3 py-4">
                                            Ảnh
                                        </th>

                                        <th className="px-3 py-4">
                                            Tên sản phẩm
                                        </th>

                                        <th className="px-3 py-4">
                                            Danh mục
                                        </th>

                                        <th className="whitespace-nowrap px-3 py-4">
                                            Giá
                                        </th>

                                        <th className="whitespace-nowrap px-3 py-4 text-center">
                                            Giảm giá (%)
                                        </th>

                                        <th className="whitespace-nowrap px-3 py-4 text-center">
                                            Tồn kho
                                        </th>

                                        <th className="whitespace-nowrap px-3 py-4 text-center">
                                            Đã bán
                                        </th>

                                        <th className="px-5 py-4 text-right">
                                            Hành động
                                        </th>
                                    </tr>
                                </thead>

                                <tbody className="divide-y divide-gray-100 text-sm dark:divide-outline-variant">

                                    {rows.length > 0 ? (
                                        rows.map((row) => {
                                            const isSelected =
                                                selectedIds.includes(row.id);

                                            return (
                                                <tr
                                                    key={row.id}
                                                    className={`transition hover:bg-gray-50/80 dark:hover:bg-surface-container-high ${
                                                        isSelected
                                                            ? 'bg-red-50/40 dark:bg-primary-container'
                                                            : 'bg-white'
                                                    }`}
                                                >
                                                    {/* CHECKBOX */}
                                                    <td className="py-4 pl-5 pr-2">
                                                        <Checkbox
                                                            checked={isSelected}
                                                            onChange={() =>
                                                                handleToggleOne(
                                                                    row.id,
                                                                )
                                                            }
                                                            size="small"
                                                            sx={{
                                                                color: '#9ca3af',
                                                                '&.Mui-checked': {
                                                                    color: '#c92127',
                                                                },
                                                            }}
                                                            inputProps={{
                                                                'aria-label': `Chọn ${row.name}`,
                                                            }}
                                                        />
                                                    </td>

                                                    {/* ẢNH */}
                                                    <td className="px-3 py-4">
                                                        {row.img ? (
                                                            <img
                                                                src={row.img}
                                                                alt={row.name}
                                                                className="h-16 w-12 rounded-md border border-gray-200 object-cover shadow-sm"
                                                            />
                                                        ) : (
                                                            <div className="flex h-16 w-12 items-center justify-center rounded-md border border-gray-200 bg-gray-100 text-center text-[9px] text-gray-400">
                                                                Không có ảnh
                                                            </div>
                                                        )}
                                                    </td>

                                                    {/* TÊN */}
                                                    <td className="max-w-[280px] px-3 py-4">
                                                        <p
                                                            className="line-clamp-2 font-medium leading-5 text-gray-900"
                                                            title={row.name}
                                                        >
                                                            {row.name}
                                                        </p>

                                                        <p className="mt-1 text-xs text-gray-400">
                                                            ID: {row.id}
                                                        </p>
                                                    </td>

                                                    {/* DANH MỤC */}
                                                    <td className="px-3 py-4">
                                                        <span className="inline-flex whitespace-nowrap rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700">
                                                            {row.category}
                                                        </span>
                                                    </td>

                                                    {/* GIÁ */}
                                                    <td className="whitespace-nowrap px-3 py-4">
                                                        <span className="font-bold text-[#c92127]">
                                                            {formatPrice(row.price)}
                                                        </span>
                                                    </td>

                                                    {/* GIẢM GIÁ */}
                                                    <td className="px-3 py-4 text-center">
                                                        <span
                                                            className={`inline-flex rounded-md px-2 py-1 text-xs font-medium ${
                                                                row.discount > 0
                                                                    ? 'border border-amber-200 bg-amber-50 text-amber-700'
                                                                    : 'bg-gray-100 text-gray-600'
                                                            }`}
                                                        >
                                                            {row.discount}%
                                                        </span>
                                                    </td>

                                                    {/* TỒN KHO */}
                                                    <td className="px-3 py-4 text-center">
                                                        <span
                                                            className={`inline-flex min-w-10 items-center justify-center rounded-full border px-2.5 py-1 text-xs font-semibold ${
                                                                row.stock === 0
                                                                    ? 'border-red-200 bg-red-50 text-red-700'
                                                                    : row.stock <= 5
                                                                        ? 'border-amber-200 bg-amber-50 text-amber-700'
                                                                        : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                                            }`}
                                                        >
                                                            {row.stock}
                                                        </span>
                                                    </td>

                                                    {/* ĐÃ BÁN */}
                                                    <td className="px-3 py-4 text-center font-medium text-gray-600">
                                                        {row.countBuy}
                                                    </td>

                                                    {/* HÀNH ĐỘNG */}
                                                    <td className="px-5 py-4">
                                                        <div className="flex items-center justify-end gap-1.5">

                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    handleEditProduct(
                                                                        row.originalProduct,
                                                                    )
                                                                }
                                                                className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700 transition hover:bg-blue-100"
                                                            >
                                                                <Edit size={13} />
                                                                Sửa
                                                            </button>

                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    handleDeleteProduct(
                                                                        row.originalProduct,
                                                                    )
                                                                }
                                                                className="inline-flex items-center gap-1 rounded-md bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-100"
                                                            >
                                                                <Trash2 size={13} />
                                                                Xóa
                                                            </button>

                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    ) : (
                                        <tr>
                                            <td
                                                colSpan={9}
                                                className="px-5 py-16 text-center"
                                            >
                                                <div className="flex flex-col items-center">
                                                    <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-gray-100">
                                                        <Package
                                                            size={26}
                                                            className="text-gray-400"
                                                        />
                                                    </div>

                                                    <p className="font-semibold text-gray-700">
                                                        Không có sản phẩm
                                                    </p>

                                                    <p className="mt-1 text-xs text-gray-400">
                                                        Không tìm thấy sản phẩm phù hợp.
                                                    </p>
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* FOOTER BẢNG */}
                        <div className="flex flex-col items-center justify-between gap-3 border-t border-gray-200 bg-gray-50/50 px-5 py-4 sm:flex-row dark:bg-surface-container">
                            <p className="text-xs text-gray-500">
                                Đang hiển thị{' '}
                                <span className="font-semibold text-gray-700">
                                    {totalProducts}
                                </span>{' '}
                                sản phẩm trên trang hiện tại
                            </p>

                            <div className="text-xs text-gray-400">
                                Tổng số trang: {pageProduct}
                            </div>
                        </div>
                    </section>

                    {/* PHÂN TRANG */}
                    <div className="mt-6 flex justify-center">
                        <PaginationPage totalPages={pageProduct} />
                    </div>
                </>
            ) : (
                /* FORM THÊM / SỬA */
                <>
                    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h1 className="text-2xl font-bold text-gray-900">
                                {dataOneProduct?._id
                                    ? 'Chỉnh sửa sản phẩm'
                                    : 'Thêm sản phẩm mới'}
                            </h1>

                            <p className="mt-1 text-sm text-gray-500">
                                Quản lý thông tin và dữ liệu sản phẩm.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                setDataOneProduct({});
                                setType(0);
                            }}
                            className="inline-flex h-10 items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
                        >
                            <ChevronLeft size={17} />
                            Quay lại danh sách
                        </button>
                    </div>

                    <AddProduct
                        dataOneProduct={dataOneProduct}
                        setTypeBack={setType}
                        setDataOneProduct={setDataOneProduct}
                    />
                </>
            )}

            {/* MODAL XÓA MỘT SẢN PHẨM */}
            <ModalDeleteProduct
                open={open}
                setOpen={setOpen}
                dataOneProduct={dataOneProduct}
            />

            {/* MODAL XÓA NHIỀU SẢN PHẨM */}
            <ModalDeleteManyProduct
                open={openMany}
                setOpen={setOpenMany}
                selectedProducts={selectedProducts}
                onSuccess={() => {
                    setSelectedIds([]);
                    fetchData();
                }}
            />
        </div>
    );
}

export default HomeProducts;
