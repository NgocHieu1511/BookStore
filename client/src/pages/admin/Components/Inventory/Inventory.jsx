import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";

import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Paper from "@mui/material/Paper";
import Button from "@mui/material/Button";
import Pagination from "@mui/material/Pagination";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";

import {
  getInventorySummary, listInventory, moveStock, listStockHistory,
} from "../../../../config/inventoryRequest";

const LIMIT = 10;
const money = (n) => `${(Number(n) || 0).toLocaleString("vi-VN")} VNĐ`;
const num = (n) => (Number(n) || 0).toLocaleString("vi-VN");
const dateTime = (d) => new Date(d).toLocaleString("vi-VN");

const MOVE_LABEL = { import: "Nhập kho", export: "Xuất kho", adjust: "Kiểm kê" };
const MOVE_STYLE = {
  import: "bg-emerald-50 text-emerald-700",
  export: "bg-orange-50 text-orange-700",
  adjust: "bg-blue-50 text-blue-700",
};

function StockBadge({ stock, low }) {
  if (stock <= 0) return <span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-medium text-red-600">Hết hàng</span>;
  if (stock <= low) return <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">Sắp hết</span>;
  return <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">Còn hàng</span>;
}

function StatCard({ label, value, tone = "text-gray-800" }) {
  return (
    <div className="rounded-xl bg-white p-4 shadow-sm">
      <p className="text-sm text-gray-500">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${tone}`}>{value}</p>
    </div>
  );
}

// ===== Hộp thoại nhập / xuất / kiểm kê =====
function MoveDialog({ target, onClose, onDone }) {
  const [type, setType] = useState(target.type);
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const { product } = target;
  const current = Number(product.stockProduct) || 0;
  const q = Number(quantity);
  const valid = quantity !== "" && Number.isInteger(q) && (type === "adjust" ? q >= 0 : q > 0)
    && (type !== "export" || q <= current);
  const after = !valid ? null : type === "import" ? current + q : type === "export" ? current - q : q;

  const submit = async () => {
    try {
      setSaving(true);
      await moveStock({ productId: product._id, type, quantity: q, note });
      toast.success("Cập nhật kho thành công");
      onDone();
    } catch (err) {
      toast.error(err.response?.data?.message || "Cập nhật kho thất bại");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="xs">
      <DialogTitle>{product.nameProduct}</DialogTitle>
      <DialogContent>
        <p className="mb-3 text-sm text-gray-500">Tồn hiện tại: <b className="text-gray-800">{num(current)}</b></p>
        <div className="flex flex-col gap-4 pt-1">
          <TextField select size="small" label="Thao tác" value={type} onChange={(e) => setType(e.target.value)}>
            <MenuItem value="import">Nhập kho (cộng thêm)</MenuItem>
            <MenuItem value="export">Xuất kho (trừ đi)</MenuItem>
            <MenuItem value="adjust">Kiểm kê (đặt lại số tồn)</MenuItem>
          </TextField>
          <TextField
            size="small" type="number" autoFocus
            label={type === "adjust" ? "Số tồn thực tế" : "Số lượng"}
            value={quantity} onChange={(e) => setQuantity(e.target.value)}
            slotProps={{ htmlInput: { min: type === "adjust" ? 0 : 1, step: 1 } }}
            error={type === "export" && q > current}
            helperText={type === "export" && q > current ? "Vượt quá tồn kho hiện có" : ""}
          />
          <TextField
            size="small" label="Ghi chú (không bắt buộc)" value={note}
            onChange={(e) => setNote(e.target.value)} slotProps={{ htmlInput: { maxLength: 300 } }}
          />
          {after !== null && (
            <p className="text-sm text-gray-600">Tồn sau khi lưu: <b className="text-indigo-600">{num(after)}</b></p>
          )}
        </div>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={saving}>Hủy</Button>
        <Button variant="contained" onClick={submit} disabled={!valid || saving}>Lưu</Button>
      </DialogActions>
    </Dialog>
  );
}

// ===== Tab tồn kho =====
function StockTab({ summary, onChanged, onShowHistory }) {
  const [items, setItems] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [target, setTarget] = useState(null);
  const low = summary?.lowStockLimit ?? 10;

  useEffect(() => {
    const t = setTimeout(() => { setQuery(search.trim()); setPage(1); }, 400);
    return () => clearTimeout(t);
  }, [search]);

  const fetchData = useCallback(async () => {
    try {
      const res = await listInventory({ page, limit: LIMIT, search: query, status, sort: status === "all" ? undefined : "stock_asc" });
      setItems(res.metadata.items);
      setTotalPages(res.metadata.pagination.totalPages);
    } catch {
      toast.error("Không tải được tồn kho");
    }
  }, [page, query, status]);

  useEffect(() => { fetchData(); }, [fetchData]);

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-3 rounded-xl bg-white p-4 shadow-sm">
        <TextField size="small" label="Tìm theo tên sản phẩm" value={search} onChange={(e) => setSearch(e.target.value)} sx={{ minWidth: 260 }} />
        <TextField select size="small" label="Trạng thái" value={status} sx={{ minWidth: 160 }}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <MenuItem value="all">Tất cả</MenuItem>
          <MenuItem value="in">Còn hàng</MenuItem>
          <MenuItem value="low">Sắp hết</MenuItem>
          <MenuItem value="out">Hết hàng</MenuItem>
        </TextField>
      </div>

      <TableContainer component={Paper} className="rounded-xl">
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Sản phẩm</TableCell>
              <TableCell>Danh mục</TableCell>
              <TableCell align="right">Giá bán</TableCell>
              <TableCell align="right">Tồn kho</TableCell>
              <TableCell>Trạng thái</TableCell>
              <TableCell align="right">Thao tác</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.length === 0 && (
              <TableRow><TableCell colSpan={6} align="center" className="py-8 text-gray-500">Không có sản phẩm nào</TableCell></TableRow>
            )}
            {items.map((p) => {
              const stock = Number(p.stockProduct) || 0;
              return (
                <TableRow key={p._id} hover>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <img src={p.imagesProduct?.[0]} alt="" className="h-12 w-10 rounded object-cover" />
                      <span className="max-w-xs font-medium text-gray-800">{p.nameProduct}</span>
                    </div>
                  </TableCell>
                  <TableCell>{p.categoryProduct?.nameCategory || "Chưa phân loại"}</TableCell>
                  <TableCell align="right">{money(p.priceProduct)}</TableCell>
                  <TableCell align="right"><b>{num(stock)}</b></TableCell>
                  <TableCell><StockBadge stock={stock} low={low} /></TableCell>
                  <TableCell align="right">
                    <div className="flex justify-end gap-1">
                      <Button size="small" onClick={() => setTarget({ product: p, type: "import" })}>Nhập</Button>
                      <Button size="small" color="warning" onClick={() => setTarget({ product: p, type: "export" })}>Xuất</Button>
                      <Button size="small" color="info" onClick={() => setTarget({ product: p, type: "adjust" })}>Kiểm kê</Button>
                      <Button size="small" color="inherit" onClick={() => onShowHistory(p)}>Lịch sử</Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>

      <div className="flex justify-center py-4">
        <Pagination count={totalPages} page={page} onChange={(_, v) => setPage(v)} variant="outlined" shape="rounded" />
      </div>

      {target && (
        <MoveDialog
          key={`${target.product._id}-${target.type}`}
          target={target}
          onClose={() => setTarget(null)}
          onDone={() => { setTarget(null); fetchData(); onChanged(); }}
        />
      )}
    </>
  );
}

// ===== Tab lịch sử =====
function HistoryTab({ product, onClearProduct }) {
  const [items, setItems] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [type, setType] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await listStockHistory({ page, limit: LIMIT, type: type || undefined, product: product?._id });
        setItems(res.metadata.items);
        setTotalPages(res.metadata.pagination.totalPages);
      } catch {
        toast.error("Không tải được lịch sử kho");
      }
    })();
  }, [page, type, product]);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl bg-white p-4 shadow-sm">
        <TextField select size="small" label="Loại" value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} sx={{ minWidth: 160 }}>
          <MenuItem value="">Tất cả</MenuItem>
          <MenuItem value="import">Nhập kho</MenuItem>
          <MenuItem value="export">Xuất kho</MenuItem>
          <MenuItem value="adjust">Kiểm kê</MenuItem>
        </TextField>
        {product && (
          <span className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-sm text-indigo-700">
            {product.nameProduct}
            <button type="button" onClick={onClearProduct} className="cursor-pointer font-bold">×</button>
          </span>
        )}
      </div>

      <TableContainer component={Paper} className="rounded-xl">
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Thời gian</TableCell>
              <TableCell>Sản phẩm</TableCell>
              <TableCell>Loại</TableCell>
              <TableCell align="right">Thay đổi</TableCell>
              <TableCell align="right">Tồn trước → sau</TableCell>
              <TableCell>Ghi chú</TableCell>
              <TableCell>Người thao tác</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.length === 0 && (
              <TableRow><TableCell colSpan={7} align="center" className="py-8 text-gray-500">Chưa có lịch sử</TableCell></TableRow>
            )}
            {items.map((m) => (
              <TableRow key={m._id} hover>
                <TableCell>{dateTime(m.createdAt)}</TableCell>
                <TableCell>{m.product?.nameProduct || "(sản phẩm đã xóa)"}</TableCell>
                <TableCell>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${MOVE_STYLE[m.type]}`}>{MOVE_LABEL[m.type]}</span>
                </TableCell>
                <TableCell align="right">
                  <b className={m.quantity > 0 ? "text-emerald-600" : m.quantity < 0 ? "text-red-600" : "text-gray-500"}>
                    {m.quantity > 0 ? "+" : ""}{num(m.quantity)}
                  </b>
                </TableCell>
                <TableCell align="right">{num(m.stockBefore)} → {num(m.stockAfter)}</TableCell>
                <TableCell>{m.note || "—"}</TableCell>
                <TableCell>{m.createdBy?.fullName || m.createdBy?.email || "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <div className="flex justify-center py-4">
        <Pagination count={totalPages} page={page} onChange={(_, v) => setPage(v)} variant="outlined" shape="rounded" />
      </div>
    </>
  );
}

function Inventory() {
  const [tab, setTab] = useState("stock");
  const [summary, setSummary] = useState(null);
  const [historyProduct, setHistoryProduct] = useState(null);

  const fetchSummary = useCallback(async () => {
    try {
      const res = await getInventorySummary();
      setSummary(res.metadata);
    } catch {
      toast.error("Không tải được thống kê kho");
    }
  }, []);

  useEffect(() => {
    document.title = "Quản lý kho hàng";
    fetchSummary();
  }, [fetchSummary]);

  const TAB = (id) =>
    `cursor-pointer rounded-lg px-4 py-2 text-sm font-medium transition ${
      tab === id ? "bg-indigo-600 text-white" : "bg-white text-gray-700 hover:bg-gray-100"
    }`;

  return (
    <div className="min-h-screen w-full bg-gray-50 p-4 md:p-6">
      <div className="mb-6 rounded-xl bg-white p-4 shadow-sm">
        <h1 className="text-xl font-semibold text-gray-800">Quản lý kho hàng</h1>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Số sản phẩm" value={num(summary?.totalProducts)} />
        <StatCard label="Tổng số lượng tồn" value={num(summary?.totalUnits)} />
        <StatCard label="Sắp hết hàng" value={num(summary?.lowStock)} tone="text-amber-600" />
        <StatCard label="Hết hàng" value={num(summary?.outOfStock)} tone="text-red-600" />
        <StatCard label="Giá trị tồn (theo giá bán)" value={money(summary?.stockValue)} tone="text-indigo-600" />
      </div>

      <div className="mb-4 flex gap-2">
        <button type="button" className={TAB("stock")} onClick={() => setTab("stock")}>Tồn kho</button>
        <button type="button" className={TAB("history")} onClick={() => setTab("history")}>Lịch sử nhập xuất</button>
      </div>

      {tab === "stock" ? (
        <StockTab
          summary={summary}
          onChanged={fetchSummary}
          onShowHistory={(p) => { setHistoryProduct(p); setTab("history"); }}
        />
      ) : (
        <HistoryTab key={historyProduct?._id || "all"} product={historyProduct} onClearProduct={() => setHistoryProduct(null)} />
      )}
    </div>
  );
}

export default Inventory;
