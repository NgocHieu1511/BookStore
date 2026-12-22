import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import {
    CircleCheck,
    FolderOpen,
    ImageOff,
    Inbox,
    Pencil,
    Plus,
    Search,
    Trash2,
    X,
} from 'lucide-react';
import Checkbox from '@mui/material/Checkbox';

import ModalDeleteCategory from './Components/ModalDeleteCategory/ModalDeleteCategory';
import ModalAddCategory from './Components/ModalAddCategory/ModalAddCategory';
import ModalEditCategory from './Components/ModalEditCategory/ModalEditCategory';
import ModalDeleteManyCategory from './Components/ModalDeleteManyCategory/ModalDeleteManyCategory';
import ImportExport from './ImportExport';
import PaginationPage from '../../../../components/Pagination/Pagination';

import { listCategory } from '../../../../config/categoryRequest';

const SORT_OPTIONS = [
    { value: 'default', label: 'Mặc định' },
    { value: 'name-asc', label: 'Tên (A - Z)' },
    { value: 'count-desc', label: 'Số lượng sản phẩm (Cao - Thấp)' },
];

// Ảnh danh mục, lỗi hoặc không có ảnh thì hiện ô xám có icon
function CategoryThumb({ src, alt }) {
    const [failed, setFailed] = useState(false);

    if (!src || failed) {
        return (
            <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-gray-200 bg-gray-50 text-gray-400">
                <ImageOff size={20} aria-hidden="true" />
            </div>
        );
    }

    return (
        <img
            src={src}
            alt={alt}
            loading="lazy"
            onError={() => setFailed(true)}
            className="h-12 w-12 rounded-lg border border-gray-200 bg-gray-50 object-cover"
        />
    );
}

// Thẻ thống kê nhỏ
function StatCard({ icon, label, value, tone }) {
    return (
        <div className="flex items-center gap-4 rounded-lg border border-gray-200 bg-white p-4">
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${tone}`}>
                {icon}
            </div>
            <div>
                <p className="text-xs font-medium text-gray-500">{label}</p>
                <p className="mt-0.5 text-2xl font-bold text-gray-900">{value}</p>
            </div>
        </div>
    );
}

function Category() {
    const [searchParams, setSearchParams] = useSearchParams();

    // Trạng thái mở/đóng modal
    const [open, setOpen] = useState(false);
    const [openAddCategory, setOpenAddCategory] = useState(false);
    const [openEditCategory, setOpenEditCategory] = useState(false);
    const [openMany, setOpenMany] = useState(false);
    const [selectedIds, setSelectedIds] = useState([]);

    // Danh sách danh mục
    const [dataCategory, setDataCategory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState({ total: 0, withProducts: 0, empty: 0 });
    const [totalPages, setTotalPages] = useState(1);

    // Danh mục được chọn để sửa hoặc xóa
    const [dataOneCategory, setDataOneCategory] = useState({});

    // Tìm kiếm và sắp xếp
    const [search, setSearch] = useState('');
    const sort = searchParams.get('sort') || 'default';
    const [refreshKey, setRefreshKey] = useState(0);

    useEffect(() => {
        document.title = 'Quản lý danh mục';
    }, []);

    useEffect(() => {
        setSearch(searchParams.get('search') || '');
    }, [searchParams]);

    useEffect(() => {
        setSelectedIds([]);
    }, [searchParams]);

    // Lấy danh sách từ API, tải lại mỗi khi một modal đóng/mở (sau khi thêm, sửa, xóa)
    useEffect(() => {
        let ignore = false;

        const fetchData = async () => {
            setLoading(true);
            try {
                const page = parseInt(searchParams.get('page'), 10) || 1;
                const searchKeyword = searchParams.get('search') || '';
                const sortValue = searchParams.get('sort') || 'default';
                const res = await listCategory({
                    page,
                    limit: 10,
                    search: searchKeyword,
                    sort: sortValue,
                });

                const paginatedMetadata =
                    res?.metadata && !Array.isArray(res.metadata)
                        ? res.metadata
                        : null;
                const categoriesArray = paginatedMetadata
                    ? paginatedMetadata.categories || []
                    : Array.isArray(res)
                    ? res
                    : Array.isArray(res?.metadata)
                        ? res.metadata
                        : Array.isArray(res?.data)
                            ? res.data
                            : Array.isArray(res?.categories)
                                ? res.categories
                                : [];

                if (!ignore) {
                    setDataCategory(categoriesArray);
                    setTotalPages(paginatedMetadata?.pagination?.totalPages || 1);
                    setStats(
                                paginatedMetadata?.stats || {
                                    total: categoriesArray.length,
                                    withProducts: categoriesArray.filter((c) => (c.lengthProduct ?? 0) > 0).length,
                                    empty: categoriesArray.filter((c) => (c.lengthProduct ?? 0) === 0).length,
                                },
                    );
                }
            } catch (error) {
                console.error('Lỗi lấy danh sách danh mục:', error);
                if (!ignore) {
                    setDataCategory([]);
                    setTotalPages(1);
                    setStats({ total: 0, withProducts: 0, empty: 0 });
                }
            } finally {
                if (!ignore) setLoading(false);
            }
        };

        fetchData();
        return () => {
            ignore = true;
        };
    }, [open, openAddCategory, openEditCategory, refreshKey, searchParams]);

    // Số liệu thống kê
    const total = stats.total;
    const withProducts = stats.withProducts;
    const empty = stats.empty;
    const rows = dataCategory;
    const isFiltering = (searchParams.get('search') || '').trim() !== '';

    const applySearch = () => {
        const next = new URLSearchParams(searchParams);
        if (search.trim()) next.set('search', search.trim());
        else next.delete('search');
        next.delete('page');
        setSearchParams(next);
    };

    const updateSort = (value) => {
        const next = new URLSearchParams(searchParams);
        if (value === 'default') next.delete('sort');
        else next.set('sort', value);
        next.delete('page');
        setSearchParams(next);
    };

    const allChecked = rows.length > 0 && rows.every((category) => selectedIds.includes(category._id));
    const someChecked = selectedIds.length > 0 && !allChecked;
    const handleToggleOne = (id) => {
        setSelectedIds((current) =>
            current.includes(id)
                ? current.filter((selectedId) => selectedId !== id)
                : [...current, id],
        );
    };
    const handleToggleAll = (checked) => {
        setSelectedIds(checked ? rows.map((category) => category._id) : []);
    };
    const selectedCategories = rows
        .filter((category) => selectedIds.includes(category._id))
        .map((category) => ({ id: category._id, name: category.nameCategory }));

    return (
        <div className="min-h-screen w-full bg-gray-50 p-4 md:p-6 lg:p-8">
            <ToastContainer position="top-right" autoClose={3000} />

            <div className="mx-auto max-w-7xl space-y-6">
                {/* HEADER */}
                <header className="flex flex-col gap-4 rounded-lg border border-gray-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-6">
                    <div>
                        <h1 className="text-xl font-bold tracking-tight text-gray-900 sm:text-2xl">
                            Quản lý danh mục
                        </h1>
                        <p className="mt-1 text-sm text-gray-500">
                            Quản lý danh sách danh mục sản phẩm của cửa hàng.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                        <ImportExport onImported={() => setRefreshKey((key) => key + 1)} />
                        <button
                            type="button"
                            onClick={() => setOpenAddCategory(true)}
                            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#c92127] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#a81b20] focus:outline-none focus:ring-2 focus:ring-[#c92127] focus:ring-offset-2"
                        >
                            <Plus size={16} strokeWidth={2.5} />
                            <span>Thêm danh mục</span>
                        </button>
                    </div>
                </header>

                {/* THỐNG KÊ + TÌM KIẾM */}
                <section aria-label="Thống kê và tìm kiếm danh mục" className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <StatCard
                            label="Tổng số danh mục"
                            value={total}
                            tone="bg-[#c92127]/10 text-[#c92127]"
                            icon={<FolderOpen size={20} aria-hidden="true" />}
                        />
                        <StatCard
                            label="Đang có sản phẩm"
                            value={withProducts}
                            tone="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400"
                            icon={<CircleCheck size={20} aria-hidden="true" />}
                        />
                        <StatCard
                            label="Chưa có sản phẩm"
                            value={empty}
                            tone="bg-gray-100 text-gray-500"
                            icon={<Inbox size={20} aria-hidden="true" />}
                        />
                    </div>

                    <div className="flex flex-col justify-between gap-3 rounded-lg border border-gray-200 bg-white p-4 sm:flex-row sm:items-center">
                        <div className="relative max-w-md flex-1">
                            <label htmlFor="category-search" className="sr-only">
                                Tìm kiếm danh mục
                            </label>
                            <Search
                                size={16}
                                aria-hidden="true"
                                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                            />
                            <input
                                id="category-search"
                                type="search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') applySearch();
                                }}
                                placeholder="Tìm kiếm danh mục..."
                                className="w-full rounded-lg border border-gray-200 bg-gray-50 py-2 pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-400 outline-none transition-colors focus:border-[#c92127] focus:ring-1 focus:ring-[#c92127]"
                            />
                        </div>

                        <div className="flex items-center gap-2">
                            <label
                                htmlFor="category-sort"
                                className="whitespace-nowrap text-xs font-medium text-gray-500"
                            >
                                Sắp xếp:
                            </label>
                            <select
                                id="category-sort"
                                value={sort}
                                onChange={(e) => updateSort(e.target.value)}
                                className="rounded-lg border border-gray-200 bg-gray-50 py-2 pl-3 pr-8 text-sm text-gray-700 outline-none focus:border-[#c92127] focus:ring-1 focus:ring-[#c92127]"
                            >
                                {SORT_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>
                </section>

                {/* BẢNG DANH MỤC */}
                <section className="overflow-hidden rounded-lg border border-gray-200 bg-white">
                    {selectedIds.length > 0 && (
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-red-100 bg-red-50 px-5 py-3">
                            <div className="text-sm text-gray-700">
                                Đã chọn <span className="font-bold text-[#c92127]">{selectedIds.length}</span> danh mục
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setSelectedIds([])}
                                    className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-600"
                                >
                                    <X size={14} />
                                    Bỏ chọn
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setOpenMany(true)}
                                    className="inline-flex items-center gap-1 rounded-lg bg-[#c92127] px-3 py-2 text-xs font-semibold text-white"
                                >
                                    <Trash2 size={14} />
                                    Xóa đã chọn ({selectedIds.length})
                                </button>
                            </div>
                        </div>
                    )}
                    <div className="flex items-center gap-2.5 border-b border-gray-100 px-5 py-4">
                        <h2 className="text-base font-semibold text-gray-900">Danh sách danh mục</h2>
                        <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-semibold text-gray-700">
                            {isFiltering ? `${rows.length}/${total} danh mục` : `${total} danh mục`}
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[640px] border-collapse text-left">
                            <thead>
                                <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold uppercase tracking-wider text-gray-500">
                                    <th scope="col" className="w-12 px-3 py-3.5">
                                        <Checkbox
                                            checked={allChecked}
                                            indeterminate={someChecked}
                                            onChange={(event) => handleToggleAll(event.target.checked)}
                                            disabled={rows.length === 0}
                                            size="small"
                                            inputProps={{ 'aria-label': 'Chọn tất cả danh mục' }}
                                        />
                                    </th>
                                    <th scope="col" className="w-32 px-5 py-3.5">
                                        Ảnh danh mục
                                    </th>
                                    <th scope="col" className="px-5 py-3.5">
                                        Tên danh mục
                                    </th>
                                    <th scope="col" className="w-48 px-5 py-3.5 text-center">
                                        Số lượng sản phẩm
                                    </th>
                                    <th scope="col" className="w-48 px-5 py-3.5 text-right">
                                        Hành động
                                    </th>
                                </tr>
                            </thead>

                            <tbody className="text-sm">
                                {loading ? (
                                    [0, 1, 2, 3].map((i) => (
                                        <tr key={i} className="border-b border-gray-100" aria-hidden="true">
                                            <td className="px-3 py-3.5">
                                                <div className="h-5 w-5 animate-pulse rounded bg-gray-100" />
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <div className="h-12 w-12 animate-pulse rounded-lg bg-gray-100" />
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <div className="h-4 w-40 animate-pulse rounded bg-gray-100" />
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <div className="mx-auto h-6 w-10 animate-pulse rounded-full bg-gray-100" />
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <div className="ml-auto h-8 w-32 animate-pulse rounded-lg bg-gray-100" />
                                            </td>
                                        </tr>
                                    ))
                                ) : rows.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="px-5 py-14 text-center">
                                            <FolderOpen
                                                size={36}
                                                className="mx-auto text-gray-300"
                                                aria-hidden="true"
                                            />
                                            <p className="mt-3 text-gray-500">
                                                {isFiltering
                                                    ? 'Không tìm thấy danh mục phù hợp'
                                                    : 'Chưa có danh mục nào'}
                                            </p>
                                        </td>
                                    </tr>
                                ) : (
                                    rows.map((category) => {
                                        const count = category.lengthProduct ?? 0;
                                        return (
                                            <tr
                                                key={category._id}
                                                className="border-b border-gray-100 transition-colors last:border-0 hover:bg-gray-50"
                                            >
                                                <td className="px-3 py-3.5">
                                                    <Checkbox
                                                        checked={selectedIds.includes(category._id)}
                                                        onChange={() => handleToggleOne(category._id)}
                                                        size="small"
                                                        inputProps={{ 'aria-label': `Chọn ${category.nameCategory}` }}
                                                    />
                                                </td>
                                                {/* Ảnh */}
                                                <td className="px-5 py-3.5">
                                                    <CategoryThumb
                                                        src={category.imageCategory}
                                                        alt={category.nameCategory || 'Ảnh danh mục'}
                                                    />
                                                </td>

                                                {/* Tên */}
                                                <td className="px-5 py-3.5 font-medium text-gray-900">
                                                    {category.nameCategory || 'Chưa có tên'}
                                                </td>

                                                {/* Số lượng sản phẩm */}
                                                <td className="px-5 py-3.5 text-center">
                                                    <span
                                                        className={`inline-flex min-w-8 items-center justify-center rounded-full border px-2.5 py-1 text-xs font-semibold ${
                                                            count > 0
                                                                ? 'border-blue-100 bg-blue-50 text-blue-700 dark:border-blue-400/20 dark:bg-blue-500/15 dark:text-blue-300'
                                                                : 'border-gray-200 bg-gray-100 text-gray-500'
                                                        }`}
                                                    >
                                                        {count}
                                                    </span>
                                                </td>

                                                {/* Hành động */}
                                                <td className="px-5 py-3.5 text-right">
                                                    <div className="inline-flex items-center justify-end gap-2">
                                                        <button
                                                            type="button"
                                                            title="Sửa danh mục"
                                                            onClick={() => {
                                                                setDataOneCategory(category);
                                                                setOpenEditCategory(true);
                                                            }}
                                                            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-700 transition-colors hover:bg-amber-100 dark:border-amber-400/20 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25"
                                                        >
                                                            <Pencil size={14} aria-hidden="true" />
                                                            <span>Sửa</span>
                                                        </button>

                                                        <button
                                                            type="button"
                                                            title="Xóa danh mục"
                                                            onClick={() => {
                                                                setDataOneCategory(category);
                                                                setOpen(true);
                                                            }}
                                                            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-[#c92127] transition-colors hover:bg-red-100 dark:border-red-400/20 dark:bg-red-500/15 dark:hover:bg-red-500/25"
                                                        >
                                                            <Trash2 size={14} aria-hidden="true" />
                                                            <span>Xóa</span>
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                    <PaginationPage totalPages={totalPages} />
                </section>
            </div>

            {/* Modal xóa danh mục */}
            <ModalDeleteCategory
                open={open}
                setOpen={setOpen}
                dataOneCategory={dataOneCategory}
            />

            {/* Modal thêm danh mục */}
            <ModalAddCategory
                open={openAddCategory}
                setOpen={setOpenAddCategory}
            />

            {/* Modal sửa danh mục */}
            <ModalEditCategory
                open={openEditCategory}
                setOpen={setOpenEditCategory}
                dataOneCategory={dataOneCategory}
            />

            <ModalDeleteManyCategory
                open={openMany}
                setOpen={setOpenMany}
                selectedCategories={selectedCategories}
                onSuccess={() => {
                    setSelectedIds([]);
                    setRefreshKey((key) => key + 1);
                }}
            />
        </div>
    );
}

export default Category;