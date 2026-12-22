import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Modal from '@mui/material/Modal';
import Typography from '@mui/material/Typography';
import { toast } from 'react-toastify';

import { deleteManyCategories } from '../../../../../../config/categoryRequest';

const style = {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    width: 'calc(100% - 32px)',
    maxWidth: 440,
    bgcolor: 'background.paper',
    borderRadius: '12px',
    boxShadow: 24,
    p: 4,
};

export default function ModalDeleteManyCategory({
    open,
    setOpen,
    selectedCategories = [],
    onSuccess,
}) {
    const [loading, setLoading] = useState(false);

    const handleClose = () => {
        if (!loading) setOpen(false);
    };

    const handleDeleteMany = async () => {
        const ids = selectedCategories.map((item) => item.id);
        if (ids.length === 0) {
            toast.error('Chưa chọn danh mục nào.');
            return;
        }

        try {
            setLoading(true);
            const res = await deleteManyCategories(ids);
            toast.success(res?.message || 'Xóa danh mục thành công.');
            setOpen(false);
            onSuccess?.();
        } catch (error) {
            toast.error(
                error?.response?.data?.message ||
                    'Xóa danh mục thất bại. Vui lòng thử lại.',
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal open={open} onClose={handleClose}>
            <Box sx={style}>
                <Typography variant="h6" component="h2" className="font-semibold text-gray-800">
                    Xóa {selectedCategories.length} danh mục đã chọn
                </Typography>
                <Typography sx={{ mt: 2 }} className="text-gray-600" component="div">
                    Các danh mục sau sẽ bị xóa cùng toàn bộ sản phẩm thuộc danh mục đó:
                    <ul className="mt-2 list-disc pl-5 text-gray-900">
                        {selectedCategories.slice(0, 5).map((item) => (
                            <li key={item.id} className="font-medium">{item.name}</li>
                        ))}
                        {selectedCategories.length > 5 && (
                            <li className="text-gray-500">
                                ... và {selectedCategories.length - 5} danh mục khác
                            </li>
                        )}
                    </ul>
                </Typography>
                <Typography variant="body2" className="mt-2 text-red-600">
                    Hành động này không thể khôi phục.
                </Typography>
                <div className="mt-6 flex justify-end gap-3">
                    <Button variant="outlined" color="inherit" onClick={handleClose} disabled={loading}>
                        Hủy
                    </Button>
                    <Button variant="contained" color="error" onClick={handleDeleteMany} disabled={loading}>
                        {loading ? 'Đang xóa...' : `Xóa ${selectedCategories.length} danh mục`}
                    </Button>
                </div>
            </Box>
        </Modal>
    );
}
