import React, { useState, useEffect } from 'react';
import api from '../api/client';
import {
    Tag, Plus, Edit, Trash2, Search, X,
    Save, AlertCircle, CheckCircle2
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const CategoriesView = () => {
    const { user } = useAuth();
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [showModal, setShowModal] = useState(false);
    const [currentCategory, setCurrentCategory] = useState({ name: '', description: '' });
    const [isEditing, setIsEditing] = useState(false);
    const [status, setStatus] = useState({ type: '', message: '' });

    useEffect(() => {
        fetchCategories();
    }, []);

    const fetchCategories = async () => {
        try {
            setLoading(true);
            const response = await api.get('/categories/');
            setCategories(response.data);
        } catch (error) {
            console.error('Failed to fetch categories:', error);
            showStatus('error', 'Không thể tải danh sách lĩnh vực');
        } finally {
            setLoading(false);
        }
    };

    const showStatus = (type, message) => {
        setStatus({ type, message });
        setTimeout(() => setStatus({ type: '', message: '' }), 3000);
    };

    const handleOpenModal = (category = { name: '', description: '' }) => {
        setCurrentCategory(category);
        setIsEditing(!!category.id);
        setShowModal(true);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        try {
            if (isEditing) {
                await api.put(`/categories/${currentCategory.id}`, currentCategory);
                showStatus('success', 'Cập nhật thành công');
            } else {
                await api.post('/categories/', currentCategory);
                showStatus('success', 'Thêm mới thành công');
            }
            setShowModal(false);
            fetchCategories();
        } catch (error) {
            console.error('Save failed:', error);
            showStatus('error', error.response?.data?.detail || 'Lỗi khi lưu dữ liệu');
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Bạn có chắc chắn muốn xóa lĩnh vực này?')) return;
        try {
            await api.delete(`/categories/${id}`);
            showStatus('success', 'Đã xóa lĩnh vực');
            fetchCategories();
        } catch (error) {
            console.error('Delete failed:', error);
            showStatus('error', 'Không thể xóa lĩnh vực đang được sử dụng');
        }
    };

    const filteredCategories = categories.filter(c =>
        c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.description?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className="p-6 max-w-7xl mx-auto pb-24 font-sans">
            {/* Header Section */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
                <div className="space-y-1">
                    <h1 className="text-2xl font-bold text-gray-900 tracking-tight flex items-center gap-2">
                        <Tag className="text-primary" size={24} />
                        Quản lý Lĩnh vực
                    </h1>
                    <p className="text-gray-500 font-medium text-sm">Quản lý các danh mục dịch vụ và phân loại lao động.</p>
                </div>

                {user?.role !== 'user' && (
                    <button
                        onClick={() => handleOpenModal()}
                        className="bg-primary hover:bg-primary-dark text-white px-5 py-2.5 rounded-lg flex items-center justify-center gap-2 transition-all font-bold text-sm shadow-sm"
                    >
                        <Plus size={18} />
                        <span>THÊM LĨNH VỰC</span>
                    </button>
                )}
            </div>

            {/* Status Bar */}
            {status.message && (
                <div className={`p-4 rounded-lg flex items-center gap-3 mb-6 animate-in fade-in slide-in-from-top-4 duration-300 ${status.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-red-50 text-red-700 border border-red-100'}`}>
                    {status.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
                    <span className="text-sm font-bold">{status.message}</span>
                </div>
            )}

            {/* Filters */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 mb-8">
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -track-y-1/2 -translate-y-1/2 text-gray-400" size={18} />
                    <input
                        type="text"
                        placeholder="Tìm kiếm lĩnh vực hoặc mô tả..."
                        className="w-full pl-11 pr-4 py-2.5 bg-white border border-gray-300 focus:border-primary rounded-lg outline-none transition-all text-sm font-medium"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            {/* List */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {loading ? (
                    Array(6).fill(0).map((_, i) => (
                        <div key={i} className="h-44 bg-gray-50 rounded-xl animate-pulse border border-gray-100" />
                    ))
                ) : filteredCategories.length > 0 ? (
                    filteredCategories.map((category) => (
                        <div
                            key={category.id}
                            className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 hover:border-primary/20 transition-all group relative min-h-[180px]"
                        >
                            <div className="flex items-start justify-between mb-4">
                                <div className="w-10 h-10 bg-primary/5 text-primary rounded-lg flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-all">
                                    <Tag size={20} />
                                </div>
                                {user?.role !== 'user' && (
                                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <button
                                            onClick={() => handleOpenModal(category)}
                                            className="p-1.5 text-gray-400 hover:text-primary transition-all"
                                            title="Sửa"
                                        >
                                            <Edit size={16} />
                                        </button>
                                        <button
                                            onClick={() => handleDelete(category.id)}
                                            className="p-1.5 text-gray-400 hover:text-red-500 transition-all"
                                            title="Xóa"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                )}
                            </div>
                            <h3 className="text-lg font-bold text-gray-900 mb-2">{category.name}</h3>
                            <p className="text-gray-500 text-xs font-medium line-clamp-2 leading-relaxed">
                                {category.description || 'Không có mô tả chi tiết cho lĩnh vực này.'}
                            </p>

                            <div className="mt-4 pt-4 border-t border-gray-50 flex items-center gap-2">
                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest bg-gray-50 px-2 py-0.5 rounded">ID: #{category.id}</span>
                            </div>
                        </div>
                    ))
                ) : (
                    <div className="col-span-full py-20 text-center border-2 border-dashed border-gray-100 rounded-xl bg-gray-50/50">
                        <Tag className="mx-auto text-gray-300 mb-4" size={48} />
                        <h3 className="text-lg font-bold text-gray-400 uppercase tracking-wider">Không tìm thấy dữ liệu</h3>
                        <p className="text-gray-400 text-sm">Thử tìm kiếm với từ khóa khác hoặc thêm mới lĩnh vực.</p>
                    </div>
                )}
            </div>

            {/* Modal */}
            {showModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white w-full max-w-lg rounded-xl shadow-xl overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="p-6 border-b border-gray-100 flex items-center justify-between">
                            <div>
                                <h2 className="text-xl font-bold text-gray-900 tracking-tight">
                                    {isEditing ? 'Cập nhật Lĩnh vực' : 'Thêm Lĩnh vực mới'}
                                </h2>
                                <p className="text-xs text-gray-500 font-medium mt-1">Vui lòng nhập đầy đủ thông tin phân loại.</p>
                            </div>
                            <button onClick={() => setShowModal(false)} className="p-2 text-gray-400 hover:text-gray-900 rounded-lg transition-colors">
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleSave} className="p-6 space-y-6">
                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Tên lĩnh vực *</label>
                                <input
                                    required
                                    type="text"
                                    placeholder="VD: Dọn dẹp nhà cửa, Kỹ thuật điện..."
                                    className="w-full px-4 py-2.5 bg-white border border-gray-300 focus:border-primary rounded-lg outline-none transition-all text-sm font-bold"
                                    value={currentCategory.name}
                                    onChange={(e) => setCurrentCategory({ ...currentCategory, name: e.target.value })}
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Mô tả công việc</label>
                                <textarea
                                    rows={4}
                                    placeholder="Mô tả các yêu cầu và chi tiết công việc của lĩnh vực này..."
                                    className="w-full px-4 py-2.5 bg-white border border-gray-300 focus:border-primary rounded-lg outline-none transition-all resize-none font-medium text-sm"
                                    value={currentCategory.description}
                                    onChange={(e) => setCurrentCategory({ ...currentCategory, description: e.target.value })}
                                />
                            </div>

                            <div className="pt-4 flex items-center gap-3 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    className="px-5 py-2 text-xs font-bold uppercase tracking-wider text-gray-400 hover:text-gray-900 transition-all"
                                >
                                    Hủy bỏ
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 bg-primary hover:bg-primary-dark text-white py-2.5 rounded-lg font-bold text-xs uppercase tracking-wider shadow-md transition-all flex items-center justify-center gap-2"
                                >
                                    <Save size={16} />
                                    {isEditing ? 'LƯU THAY ĐỔI' : 'TẠO LĨNH VỰC'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CategoriesView;
