import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ToastContainer, toast } from 'react-toastify';
import { ArrowLeft, Clock, FileText, Pencil, Plus, Search, Trash2 } from 'lucide-react';

import AddBlog from './components/AddBlog/AddBlog';
import PaginationPage from '../../../../components/Pagination/Pagination';
import { requestDeleteBlog, requestGetBlogs } from '../../../../config/blogRequest.jsx';
import TimeAgo from '../../../../utils/TimeAgo.jsx';

const getImageSrc = (image) =>
    image?.startsWith('http')
        ? image
        : `${import.meta.env.VITE_URL_IMAGE}/uploads/blogs/${image}`;

const SORT_OPTIONS = [
    { value: 'newest', label: 'Mới nhất' },
    { value: 'oldest', label: 'Cũ nhất' },
    { value: 'title-asc', label: 'Tên A - Z' },
];

function Blog() {
    const [searchParams, setSearchParams] = useSearchParams();
    // 0: Danh sách, 1: Thêm, 2: Sửa
    const [type, setType] = useState(0);

    const [dataBlog, setDataBlog] = useState([]);
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    const [reloadKey, setReloadKey] = useState(0);
    const [editingBlog, setEditingBlog] = useState(null);
    const [deletingId, setDeletingId] = useState(null);

    const [search, setSearch] = useState('');
    const sort = searchParams.get('sort') || 'newest';

    // Lấy danh sách bài viết mỗi khi quay về danh sách hoặc sau khi xóa
    useEffect(() => {
        if (type !== 0) return;

        let ignore = false;
        const fetchData = async () => {
            setLoading(true);
            try {
                const page = parseInt(searchParams.get('page'), 10) || 1;
                const searchKeyword = searchParams.get('search') || '';
                const sortValue = searchParams.get('sort') || 'newest';
                const res = await requestGetBlogs({
                    page,
                    limit: 10,
                    search: searchKeyword,
                    sort: sortValue,
                });
                if (ignore) return;
                setDataBlog(res?.metadata?.blogs || []);
                setTotalPages(res?.metadata?.pagination?.totalPages || 1);
                setTotal(res?.metadata?.pagination?.total || 0);
            } catch (error) {
                if (!ignore) {
                    toast.error(
                        error?.response?.data?.message || 'Không thể lấy danh sách bài viết!',
                    );
                    setDataBlog([]);
                    setTotalPages(1);
                    setTotal(0);
                }
            } finally {
                if (!ignore) setLoading(false);
            }
        };

        fetchData();
        return () => {
            ignore = true;
        };
    }, [type, reloadKey, searchParams]);

    useEffect(() => {
        setSearch(searchParams.get('search') || '');
    }, [searchParams]);

    const visibleBlogs = dataBlog;

    const applySearch = () => {
        const next = new URLSearchParams(searchParams);
        if (search.trim()) next.set('search', search.trim());
        else next.delete('search');
        next.delete('page');
        setSearchParams(next);
    };

    const updateSort = (value) => {
        const next = new URLSearchParams(searchParams);
        next.set('sort', value);
        next.delete('page');
        setSearchParams(next);
    };

    const handleAddBlog = () => {
        setEditingBlog(null);
        setType(1);
    };

    const handleBack = () => {
        setEditingBlog(null);
        setType(0);
    };

    const handleEditBlog = (blog) => {
        setEditingBlog(blog);
        setType(2);
    };

    // Thêm hoặc sửa thành công
    const handleSuccess = () => {
        setEditingBlog(null);
        setType(0);
    };

    const handleDeleteBlog = async (idBlog) => {
        if (!window.confirm('Bạn có chắc chắn muốn xóa bài viết này không?')) return;

        setDeletingId(idBlog);
        try {
            const res = await requestDeleteBlog(idBlog);
            toast.success(res.message || 'Xóa bài viết thành công!');
            setReloadKey((k) => k + 1);
        } catch (error) {
            toast.error(error?.response?.data?.message || 'Xóa bài viết thất bại!');
        } finally {
            setDeletingId(null);
        }
    };

    const isFiltering = (searchParams.get('search') || '').trim() !== '';

    return (
        <div className="min-h-screen bg-gray-50 p-4 md:p-6">
            <ToastContainer position="top-right" autoClose={3000} />

            <div className="mx-auto max-w-7xl space-y-6">
                {/* HEADER */}
                <header className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-gray-900">
                            Quản lý bài viết
                        </h1>
                        <p className="mt-1 text-sm text-gray-500">
                            Quản lý và cập nhật các bài viết trên Bookstore.com
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={type === 0 ? handleAddBlog : handleBack}
                        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#c92127] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#a81b20] focus:outline-none focus:ring-2 focus:ring-[#c92127] focus:ring-offset-2"
                    >
                        {type === 0 ? (
                            <>
                                <Plus size={16} strokeWidth={2.5} />
                                <span>Thêm bài viết</span>
                            </>
                        ) : (
                            <>
                                <ArrowLeft size={16} strokeWidth={2.5} />
                                <span>Quay lại</span>
                            </>
                        )}
                    </button>
                </header>

                {type === 0 ? (
                    <>
                        {/* TÌM KIẾM VÀ SẮP XẾP */}
                        <section
                            aria-label="Tìm kiếm và sắp xếp bài viết"
                            className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center"
                        >
                            <div className="relative max-w-md flex-1">
                                <label htmlFor="article-search" className="sr-only">
                                    Tìm kiếm bài viết
                                </label>
                                <Search
                                    size={16}
                                    aria-hidden="true"
                                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                                />
                                <input
                                    id="article-search"
                                    type="search"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') applySearch();
                                    }}
                                    placeholder="Tìm kiếm bài viết..."
                                    className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-10 pr-4 text-sm text-gray-900 placeholder:text-gray-400 transition-colors focus:border-[#c92127] focus:outline-none focus:ring-2 focus:ring-[#c92127]/20"
                                />
                            </div>

                            <div className="flex items-center gap-2">
                                <label
                                    htmlFor="article-sort"
                                    className="whitespace-nowrap text-sm font-medium text-gray-500"
                                >
                                    Sắp xếp:
                                </label>
                                <select
                                    id="article-sort"
                                    value={sort}
                                    onChange={(e) => updateSort(e.target.value)}
                                    className="rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-medium text-gray-700 transition-colors focus:border-[#c92127] focus:outline-none focus:ring-2 focus:ring-[#c92127]/20"
                                >
                                    {SORT_OPTIONS.map((opt) => (
                                        <option key={opt.value} value={opt.value}>
                                            {opt.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </section>

                        {/* BẢNG DANH SÁCH */}
                        <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
                            <div className="flex flex-wrap items-center gap-3 border-b border-gray-100 px-6 py-5">
                                <h2 className="text-base font-semibold text-gray-900">
                                    Danh sách bài viết
                                </h2>
                                <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600">
                                    {isFiltering
                                        ? `Tìm thấy ${visibleBlogs.length}/${total} bài viết`
                                        : `Tổng cộng ${total} bài viết`}
                                </span>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[680px] border-collapse text-left">
                                    <thead>
                                        <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold uppercase tracking-wider text-gray-500">
                                            <th scope="col" className="px-6 py-3.5">
                                                Tên bài viết
                                            </th>
                                            <th scope="col" className="w-28 px-4 py-3.5 text-center">
                                                Ảnh
                                            </th>
                                            <th scope="col" className="w-40 px-4 py-3.5">
                                                Ngày đăng
                                            </th>
                                            <th scope="col" className="w-48 px-6 py-3.5 text-right">
                                                Hành động
                                            </th>
                                        </tr>
                                    </thead>

                                    <tbody className="text-sm">
                                        {loading ? (
                                            [0, 1, 2].map((i) => (
                                                <tr key={i} className="border-b border-gray-100" aria-hidden="true">
                                                    <td className="px-6 py-4">
                                                        <div className="h-4 w-3/4 animate-pulse rounded bg-gray-100" />
                                                    </td>
                                                    <td className="px-4 py-4">
                                                        <div className="mx-auto h-16 w-16 animate-pulse rounded-lg bg-gray-100" />
                                                    </td>
                                                    <td className="px-4 py-4">
                                                        <div className="h-4 w-24 animate-pulse rounded bg-gray-100" />
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <div className="ml-auto h-8 w-32 animate-pulse rounded-lg bg-gray-100" />
                                                    </td>
                                                </tr>
                                            ))
                                        ) : visibleBlogs.length === 0 ? (
                                            <tr>
                                                <td colSpan={4} className="px-6 py-14 text-center">
                                                    <FileText
                                                        size={36}
                                                        className="mx-auto text-gray-300"
                                                        aria-hidden="true"
                                                    />
                                                    <p className="mt-3 text-gray-500">
                                                        {isFiltering
                                                            ? 'Không tìm thấy bài viết phù hợp'
                                                            : 'Chưa có bài viết nào'}
                                                    </p>
                                                </td>
                                            </tr>
                                        ) : (
                                            visibleBlogs.map((blog) => (
                                                <tr
                                                    key={blog._id}
                                                    className="border-b border-gray-100 transition-colors last:border-0 hover:bg-gray-50"
                                                >
                                                    {/* TÊN BÀI VIẾT */}
                                                    <td className="px-6 py-4 font-medium text-gray-900">
                                                        <Link
                                                            to={`/blog/${blog._id}`}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="line-clamp-2 transition-colors hover:text-[#c92127]"
                                                        >
                                                            {blog.nameBlog}
                                                        </Link>
                                                    </td>

                                                    {/* ẢNH */}
                                                    <td className="px-4 py-4">
                                                        <div className="flex justify-center">
                                                            <img
                                                                src={getImageSrc(blog.image)}
                                                                alt={blog.nameBlog || 'Ảnh bài viết'}
                                                                loading="lazy"
                                                                className="h-16 w-16 rounded-lg border border-gray-200 object-cover"
                                                            />
                                                        </div>
                                                    </td>

                                                    {/* NGÀY ĐĂNG */}
                                                    <td className="whitespace-nowrap px-4 py-4 text-gray-500">
                                                        <span
                                                            className="inline-flex items-center gap-1.5"
                                                            title={new Date(blog.createdAt).toLocaleString('vi-VN')}
                                                        >
                                                            <Clock size={16} className="text-gray-400" aria-hidden="true" />
                                                            <TimeAgo createdAt={blog.createdAt} />
                                                        </span>
                                                    </td>

                                                    {/* HÀNH ĐỘNG */}
                                                    <td className="whitespace-nowrap px-6 py-4 text-right">
                                                        <div className="inline-flex items-center justify-end gap-2">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleEditBlog(blog)}
                                                                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50"
                                                            >
                                                                <Pencil size={14} className="text-gray-500" aria-hidden="true" />
                                                                <span>Sửa</span>
                                                            </button>

                                                            <button
                                                                type="button"
                                                                onClick={() => handleDeleteBlog(blog._id)}
                                                                disabled={deletingId === blog._id}
                                                                className="inline-flex items-center gap-1.5 rounded-lg border border-[#FFDAD6] bg-[#FFF0EE] px-3 py-1.5 text-xs font-medium text-[#c92127] transition-colors hover:bg-[#c92127] hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
                                                            >
                                                                <Trash2 size={14} aria-hidden="true" />
                                                                <span>{deletingId === blog._id ? 'Đang xóa...' : 'Xóa'}</span>
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                            <PaginationPage totalPages={totalPages} />
                        </section>
                    </>
                ) : type === 1 ? (
                    /* THÊM BÀI VIẾT */
                    <AddBlog key="add-blog" onSuccess={handleSuccess} />
                ) : (
                    /* SỬA BÀI VIẾT */
                    <AddBlog
                        key={editingBlog?._id || 'edit-blog'}
                        blog={editingBlog}
                        onSuccess={handleSuccess}
                    />
                )}
            </div>
        </div>
    );
}

export default Blog;