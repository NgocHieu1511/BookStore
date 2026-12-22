import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { ToastContainer, toast } from 'react-toastify';

import { listCoupon } from '../../../../config/couponRequest';
import AddDisCount from './AddDiscount/AddDiscount';
import ModalDelete from './ModalDeleteDiscount/Modal';
import PaginationPage from '../../../../components/Pagination/Pagination';

const PAGE_SIZE = 10;
const card = 'rounded-xl border border-gray-200 bg-white shadow-sm';
const field =
    'rounded-lg border border-gray-200 bg-white py-2 text-sm text-gray-700 focus:border-[#c92127] focus:outline-none focus:ring-2 focus:ring-[#c92127]/20';
const button = 'inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium';
const primary =
    'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#c92127] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#a81b20]';
const columns = ['Tên mã giảm giá', 'Phần trăm giảm', 'Số lượng', 'Ngày bắt đầu', 'Ngày kết thúc', 'Đơn tối thiểu', 'Hành động'];

const formatDate = (value) =>
    value ? new Date(value).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '';
const formatMoney = (value) => `${Number(value ?? 0).toLocaleString('vi-VN')} đ`;

function HomeDiscount() {
    const [searchParams, setSearchParams] = useSearchParams();
    const [coupons, setCoupons] = useState([]);
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);
    const [keyword, setKeyword] = useState('');
    const [status, setStatus] = useState('all');
    const [editing, setEditing] = useState(null); // null: danh sách, {}: thêm mới
    const [deleting, setDeleting] = useState(null);

    // Lấy mã giảm giá theo trang và bộ lọc từ API
    const fetchData = async () => {
        try {
            const page = parseInt(searchParams.get('page'), 10) || 1;
            const res = await listCoupon({
                page,
                limit: PAGE_SIZE,
                search: searchParams.get('search') || '',
                status: searchParams.get('status') || 'all',
            });
            setCoupons(res?.metadata?.coupons || []);
            setTotalPages(res?.metadata?.pagination?.totalPages || 1);
            setTotal(res?.metadata?.pagination?.total || 0);
        } catch (error) {
            setCoupons([]);
            setTotalPages(1);
            setTotal(0);
            toast.error(error.response?.data?.message || 'Không thể tải danh sách mã giảm giá!');
        }
    };

    useEffect(() => {
        document.title = 'Quản lý mã giảm giá';
        fetchData();
    }, [searchParams]);

    useEffect(() => {
        setKeyword(searchParams.get('search') || '');
        setStatus(searchParams.get('status') || 'all');
    }, [searchParams]);

    const updateFilters = (changes) => {
        const next = new URLSearchParams(searchParams);
        Object.entries(changes).forEach(([key, value]) => {
            if (!value || value === 'all') next.delete(key);
            else next.set(key, value);
        });
        next.delete('page');
        setSearchParams(next, { replace: true });
    };

    const rows = coupons;
    const filteredCount = total;

    const handleSaved = () => {
        setEditing(null);
        fetchData();
    };

    return (
        <div className="mx-auto min-h-screen w-full max-w-7xl space-y-6 bg-gray-50 p-4 md:p-8">
            <ToastContainer position="top-right" autoClose={3000} />

            <header className={`${card} flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between`}>
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">Quản lý mã giảm giá</h1>
                    <p className="mt-1 text-sm text-gray-500">
                        Quản lý các mã khuyến mãi và chương trình ưu đãi cho khách hàng.
                    </p>
                </div>
                <button type="button" className={primary} onClick={() => setEditing(editing ? null : {})}>
                    {!editing && <Plus size={16} />}
                    {editing ? 'Quay lại' : 'Thêm mã giảm giá'}
                </button>
            </header>

            {editing ? (
                <AddDisCount coupon={editing._id ? editing : null} onSaved={handleSaved} />
            ) : (
                <>
                    <section className={`${card} flex flex-col justify-between gap-3 p-4 sm:flex-row`}>
                        <label className="relative max-w-md flex-1">
                            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input
                                className={`${field} w-full pl-9 pr-4`}
                                aria-label="Tìm kiếm mã giảm giá"
                                placeholder="Tìm kiếm mã giảm giá..."
                                value={keyword}
                                onChange={(e) => {
                                    setKeyword(e.target.value);
                                    updateFilters({ search: e.target.value.trim() });
                                }}
                            />
                        </label>
                        <select
                            className={`${field} px-3`}
                            aria-label="Lọc theo trạng thái"
                            value={status}
                            onChange={(e) => {
                                setStatus(e.target.value);
                                updateFilters({ status: e.target.value });
                            }}
                        >
                            <option value="all">Trạng thái: Tất cả</option>
                            <option value="active">Đang hoạt động</option>
                            <option value="expired">Hết hạn</option>
                        </select>
                    </section>

                    <section className={`${card} overflow-hidden`}>
                        <div className="flex items-center gap-3 border-b border-gray-200 px-6 py-4">
                            <h2 className="text-base font-bold text-gray-900">Danh sách mã giảm giá</h2>
                            <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-semibold text-gray-700">
                                {filteredCount} mã giảm giá
                            </span>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full whitespace-nowrap text-center text-sm text-gray-700">
                                <thead className="border-b border-gray-200 bg-gray-50 text-xs font-semibold uppercase tracking-wider text-gray-500">
                                    <tr>
                                        {columns.map((name) => (
                                            <th key={name} className="px-6 py-3.5 first:text-left">{name}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-200">
                                    {rows.map((item) => (
                                        <tr key={item._id}>
                                            <td className="px-6 py-4 text-left">
                                                <span className="rounded-md border border-gray-200 bg-gray-100 px-2.5 py-1 font-mono text-xs font-bold tracking-wide text-gray-800">
                                                    {item.nameCoupon}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="rounded-full border border-[#f5c2c4] bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-[#c92127] dark:border-red-900 dark:bg-red-950 dark:text-red-200">
                                                    {item.discount}%
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 font-medium">{item.quantity}</td>
                                            <td className="px-6 py-4">{formatDate(item.startDate)}</td>
                                            <td className="px-6 py-4">{formatDate(item.endDate)}</td>
                                            <td className="px-6 py-4 font-medium">{formatMoney(item.minPrice)}</td>
                                            <td className="space-x-2 px-6 py-4">
                                                <button type="button" onClick={() => setEditing(item)} className={`${button} border-gray-200 bg-white text-gray-700`}>
                                                    <Pencil size={14} /> Sửa
                                                </button>
                                                <button type="button" onClick={() => setDeleting(item)} className={`${button} border-[#f5c2c4] bg-red-50 text-[#c92127] dark:border-red-900 dark:bg-red-950 dark:text-red-200`}>
                                                    <Trash2 size={14} /> Xóa
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                    {rows.length === 0 && (
                                        <tr>
                                            <td colSpan={columns.length} className="py-10 text-center text-gray-500">
                                                Không có mã giảm giá phù hợp
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                        {totalPages > 1 && <PaginationPage totalPages={totalPages} />}
                    </section>
                </>
            )}

            <ModalDelete
                open={Boolean(deleting)}
                setOpen={() => setDeleting(null)}
                dataOneDiscount={deleting || {}}
                onDeleted={fetchData}
            />
        </div>
    );
}

export default HomeDiscount;
