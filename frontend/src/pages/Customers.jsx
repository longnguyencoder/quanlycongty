import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import client from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import {
    Plus,
    Edit2,
    Trash2,
    Search,
    User,
    MapPin,
    Phone,
    MoreVertical,
    Eye,
    ChevronLeft,
    ChevronRight,
    X,
    Briefcase,
    History,
    MessageSquare,
    LayoutGrid,
    List as ListIcon,
    Filter,
    FileText,
    Calendar,
    Download,
    Upload,
} from 'lucide-react';
import { encodeId, decodeId } from '../utils/idHash';

const Customers = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { user: currentUser } = useAuth();
    const isAdmin = currentUser?.role === 'SUPER_ADMIN' || currentUser?.role === 'ADMIN';

    const [customers, setCustomers] = useState([]);
    const [users, setUsers] = useState([]);
    const [total, setTotal] = useState(0);
    const [currentPage, setCurrentPage] = useState(1);
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editingCustomer, setEditingCustomer] = useState(null);
    const [viewMode, setViewMode] = useState('list');
    const [selectedManager, setSelectedManager] = useState('');
    const [isImporting, setIsImporting] = useState(false);
    const [isExporting, setIsExporting] = useState(false);

    const [formData, setFormData] = useState({
        name: '',
        phone: '',
        address: '',
        description: '',
        history: '',
        user_id: ''
    });

    const PAGE_SIZE = 8;

    const fetchUsers = async () => {
        try {
            const usersRes = await client.get('/users/');
            setUsers(usersRes.data);
        } catch (error) {
            console.error("Failed to fetch users", error);
        }
    };

    useEffect(() => {
        if (isAdmin) {
            fetchUsers();
        }
    }, [isAdmin]);

    // Fetch customers with debounce search and manager filter
    useEffect(() => {
        const handler = setTimeout(() => {
            fetchCustomers();
        }, 300);
        return () => clearTimeout(handler);
    }, [currentPage, searchTerm, selectedManager]);

    // Handle direct edit from query param
    useEffect(() => {
        const params = new URLSearchParams(location.search);
        const editIdHash = params.get('edit');
        if (editIdHash) {
            const decodedId = decodeId(editIdHash);
            if (decodedId) {
                handleQuickEdit(decodedId);
            }
        }
    }, [location.search]);

    const handleQuickEdit = async (id) => {
        try {
            const { data } = await client.get(`/customers/${id}`);
            openEdit(data);
        } catch (error) {
            console.error("Failed to fetch customer for edit", error);
        }
    };

    const fetchCustomers = async () => {
        setLoading(true);
        try {
            const offset = (currentPage - 1) * PAGE_SIZE;
            const params = {
                offset,
                limit: PAGE_SIZE,
                search: searchTerm || undefined,
                manager_id: selectedManager || undefined
            };
            const { data } = await client.get('/customers/', { params });
            setCustomers(data.items);
            setTotal(data.total);

            // Fetch users only if admin
            if (isAdmin && users.length === 0) {
                const usersRes = await client.get('/users/');
                setUsers(usersRes.data);
            }
        } catch (error) {
            console.error("Failed to fetch customers", error);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const submissionData = {
                ...formData,
                user_id: formData.user_id === '' ? null : parseInt(formData.user_id)
            };
            if (editingCustomer) {
                await client.put(`/customers/${editingCustomer.id}`, submissionData);
            } else {
                await client.post('/customers/', submissionData);
            }
            setShowModal(false);
            setEditingCustomer(null);
            resetForm();
            setCurrentPage(1);
            fetchCustomers();
        } catch (error) {
            console.error("Submit error:", error);
            alert('Có lỗi xảy ra khi lưu khách hàng.');
        }
    };

    const handleExport = async () => {
        setIsExporting(true);
        try {
            const response = await client.get('/customers/export', { responseType: 'blob' });
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', 'danh_sach_khach_hang.xlsx');
            document.body.appendChild(link);
            link.click();
            link.remove();
        } catch (error) {
            console.error("Export failed:", error);
            alert("Lỗi khi tải file Excel");
        } finally {
            setIsExporting(false);
        }
    };

    const handleImport = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const formData = new FormData();
        formData.append('file', file);

        setIsImporting(true);
        try {
            const { data } = await client.post('/customers/import', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            alert(data.message);
            fetchCustomers();
        } catch (error) {
            console.error("Import failed:", error);
            alert("Lỗi khi nhập file Excel: " + (error.response?.data?.detail || error.message));
        } finally {
            setIsImporting(false);
            e.target.value = '';
        }
    };

    const handleDelete = async (id) => {
        if (window.confirm('Bạn có chắc chắn muốn xóa khách hàng này?')) {
            try {
                await client.delete(`/customers/${id}`);
                fetchCustomers();
            } catch (error) {
                console.error("Delete error:", error);
                const errorMsg = error.response?.data?.detail || 'Lỗi khi xóa khách hàng.';
                alert(errorMsg);
            }
        }
    };

    const resetForm = () => {
        setFormData({
            name: '',
            phone: '',
            address: '',
            description: '',
            history: '',
            user_id: ''
        });
    };

    const openEdit = (customer) => {
        setEditingCustomer(customer);
        setFormData({
            name: customer.name,
            phone: customer.phone,
            address: customer.address,
            description: customer.description || '',
            history: customer.history || '',
            user_id: customer.user_id || ''
        });
        setShowModal(true);
    };

    const openDetail = (customer) => {
        navigate(`/customers/${encodeId(customer.id)}`);
    };

    const totalPages = Math.ceil(total / PAGE_SIZE);

    if (loading && customers.length === 0) return (
        <div className="flex items-center justify-center p-20">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary"></div>
        </div>
    );

    return (
        <div className="p-6 max-w-7xl mx-auto pb-24 font-sans">
            {/* Header Section */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Quản lý Khách hàng</h1>
                    <p className="text-gray-500 mt-1 font-medium flex items-center text-sm">
                        <Briefcase size={16} className="text-primary mr-2" />
                        Danh sách và lịch sử tương tác với khách hàng.
                    </p>
                </div>

                <div className="flex gap-3">
                    {isAdmin && (
                        <>
                            <input
                                type="file"
                                id="import-customers"
                                className="hidden"
                                accept=".xlsx, .xls"
                                onChange={handleImport}
                                disabled={isImporting}
                            />
                            <button
                                onClick={() => document.getElementById('import-customers').click()}
                                disabled={isImporting}
                                className="bg-white border border-gray-300 text-gray-700 px-4 py-3 rounded-lg flex items-center space-x-2 transition-all hover:bg-gray-50 disabled:opacity-50"
                                title="Nhập danh sách từ Excel"
                            >
                                <Upload size={20} className={isImporting ? 'animate-bounce' : ''} />
                                <span className="font-bold text-xs uppercase">NHẬP EXCEL</span>
                            </button>

                            <button
                                onClick={handleExport}
                                disabled={isExporting}
                                className="bg-white border border-gray-300 text-gray-700 px-4 py-3 rounded-lg flex items-center space-x-2 transition-all hover:bg-gray-50 disabled:opacity-50"
                                title="Tải danh sách Excel"
                            >
                                <Download size={20} className={isExporting ? 'animate-pulse' : ''} />
                                <span className="font-bold text-xs uppercase">XUẤT EXCEL</span>
                            </button>
                        </>
                    )}
                    <button
                        onClick={() => { setEditingCustomer(null); resetForm(); setShowModal(true); }}
                        className="bg-primary hover:bg-primary-dark text-white px-6 py-3 rounded-lg flex items-center space-x-2 transition-all shadow-md active:scale-95"
                    >
                        <Plus size={20} />
                        <span className="font-bold">THÊM KHÁCH HÀNG</span>
                    </button>
                </div>
            </div>

            {/* Search & Filters */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 mb-6 flex flex-col md:flex-row gap-4 items-center">
                <div className="relative flex-1 w-full">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                    <input
                        type="text"
                        placeholder="Tìm theo tên hoặc số điện thoại..."
                        className="w-full pl-12 pr-4 py-2.5 bg-gray-50 border border-gray-200 focus:border-primary focus:bg-white rounded-lg outline-none text-gray-700 transition-all font-medium"
                        value={searchTerm}
                        onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                    />
                </div>

                {isAdmin && (
                    <div className="flex items-center gap-3 bg-gray-50 px-3 py-1.5 rounded-lg border border-gray-100">
                        <Filter size={18} className="text-gray-400" />
                        <select
                            className="bg-transparent text-sm font-bold text-gray-700 outline-none cursor-pointer"
                            value={selectedManager}
                            onChange={(e) => { setSelectedManager(e.target.value); setCurrentPage(1); }}
                        >
                            <option value="">Tất cả Quản lý</option>
                            {users.map(u => (
                                <option key={u.id} value={u.id}>{u.full_name}</option>
                            ))}
                        </select>
                    </div>
                )}

                <div className="flex gap-2 bg-gray-50 p-1.5 rounded-lg border border-gray-100">
                    <button onClick={() => setViewMode('grid')} className={`p-2 rounded-md ${viewMode === 'grid' ? 'bg-white text-primary shadow-sm border border-gray-100' : 'text-gray-400 hover:text-gray-600'}`}>
                        <LayoutGrid size={18} />
                    </button>
                    <button onClick={() => setViewMode('list')} className={`p-2 rounded-md ${viewMode === 'list' ? 'bg-white text-primary shadow-sm border border-gray-100' : 'text-gray-400 hover:text-gray-600'}`}>
                        <ListIcon size={18} />
                    </button>
                </div>
            </div>

            {/* Content Section */}
            {viewMode === 'grid' || window.innerWidth < 768 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {customers.map((c) => (
                        <div key={c.id} className="bg-white rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-all group overflow-hidden relative p-5">
                            <div className="flex items-center justify-between mb-4">
                                <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center text-primary">
                                    <User size={20} />
                                </div>
                                <div className="flex gap-1">
                                    <button onClick={() => openEdit(c)} className="p-2 text-gray-400 hover:text-primary transition-all">
                                        <Edit2 size={16} />
                                    </button>
                                    <button onClick={() => handleDelete(c.id)} className="p-2 text-gray-400 hover:text-red-500 transition-all">
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            </div>

                            <h3 className="text-lg font-bold text-gray-900 mb-1 line-clamp-1">{c.name}</h3>

                            <div className="space-y-2 mb-6 text-sm">
                                <div className="flex items-center text-gray-600">
                                    <Phone size={14} className="mr-2 text-primary/70" />
                                    {c.phone}
                                </div>
                                <div className="flex items-center text-gray-500">
                                    <MapPin size={14} className="mr-2" />
                                    <span className="line-clamp-1">{c.address}</span>
                                </div>
                                {isAdmin && c.manager && (
                                    <div className="pt-2 border-t border-gray-50 flex items-center text-primary/80 font-bold text-[10px] uppercase">
                                        <User size={12} className="mr-1" />
                                        <span>Phụ trách: {c.manager.full_name}</span>
                                    </div>
                                )}
                            </div>

                            <button
                                onClick={() => openDetail(c)}
                                className="w-full bg-gray-50 hover:bg-primary hover:text-white py-2.5 rounded-lg text-xs font-bold uppercase transition-all flex items-center justify-center gap-2"
                            >
                                <Eye size={16} />
                                CHI TIẾT
                            </button>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                    <table className="w-full text-left">
                        <thead className="bg-gray-50 text-gray-500 font-bold text-[11px] uppercase tracking-wider">
                            <tr>
                                <th className="p-4">Khách hàng</th>
                                <th className="p-4">Liên hệ</th>
                                <th className="p-4">Địa chỉ</th>
                                {isAdmin && <th className="p-4">Phụ trách</th>}
                                <th className="p-4 text-right">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-sm">
                            {customers.map((c) => (
                                <tr key={c.id} className="hover:bg-gray-50 transition-all group">
                                    <td className="p-4">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded bg-gray-100 flex items-center justify-center text-gray-400">
                                                <User size={16} />
                                            </div>
                                            <div className="font-bold text-gray-900">{c.name}</div>
                                        </div>
                                    </td>
                                    <td className="p-4 text-gray-600 font-medium">{c.phone}</td>
                                    <td className="p-4 text-gray-500 max-w-xs line-clamp-1">{c.address}</td>
                                    {isAdmin && (
                                        <td className="p-4">
                                            {c.manager ? (
                                                <span className="px-2 py-0.5 bg-primary/10 text-primary rounded text-[10px] font-bold uppercase">
                                                    {c.manager.full_name}
                                                </span>
                                            ) : <span className="text-gray-300">-</span>}
                                        </td>
                                    )}
                                    <td className="p-4 text-right">
                                        <div className="flex justify-end gap-1">
                                            <button onClick={() => openDetail(c)} className="p-2 text-gray-400 hover:text-primary transition-all">
                                                <Eye size={18} />
                                            </button>
                                            <button onClick={() => openEdit(c)} className="p-2 text-gray-400 hover:text-primary transition-all">
                                                <Edit2 size={18} />
                                            </button>
                                            <button onClick={() => handleDelete(c.id)} className="p-2 text-gray-400 hover:text-red-500 transition-all">
                                                <Trash2 size={18} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Pagination Controls */}
            {totalPages > 1 && (
                <div className="mt-8 flex justify-between items-center bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
                    <p className="text-xs text-gray-500 font-medium">
                        Trang {currentPage} / {totalPages} (Tổng {total} khách hàng)
                    </p>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                            disabled={currentPage === 1}
                            className={`p-2 rounded-lg border transition-all ${currentPage === 1 ? 'text-gray-200 border-gray-100' : 'text-gray-600 border-gray-200 hover:bg-gray-50'}`}
                        >
                            <ChevronLeft size={20} />
                        </button>
                        <div className="flex gap-1">
                            {[...Array(totalPages)].map((_, i) => (
                                <button
                                    key={i + 1}
                                    onClick={() => setCurrentPage(i + 1)}
                                    className={`w-9 h-9 rounded-lg text-xs font-bold transition-all ${currentPage === i + 1 ? 'bg-primary text-white shadow-sm' : 'bg-white text-gray-500 border border-gray-200 hover:bg-gray-50'}`}
                                >
                                    {i + 1}
                                </button>
                            ))}
                        </div>
                        <button
                            onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                            disabled={currentPage === totalPages}
                            className={`p-2 rounded-lg border transition-all ${currentPage === totalPages ? 'text-gray-200 border-gray-100' : 'text-gray-600 border-gray-200 hover:bg-gray-50'}`}
                        >
                            <ChevronRight size={20} />
                        </button>
                    </div>
                </div>
            )}

            {/* Empty State */}
            {!loading && customers.length === 0 && (
                <div className="text-center py-20 bg-gray-50 rounded-xl border-2 border-dashed border-gray-200 mt-6">
                    <div className="w-16 h-16 bg-white rounded-full shadow-sm flex items-center justify-center mx-auto mb-4">
                        <Search size={32} className="text-gray-200" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-800">Không tìm thấy khách hàng nào</h3>
                    <p className="text-gray-500 mt-1">Vui lòng thử từ khóa khác hoặc thêm mới đối tác.</p>
                </div>
            )}

            {/* ADD/EDIT MODAL */}
            {showModal && (
                <div
                    className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[100] overflow-y-auto"
                    aria-labelledby="modal-title"
                    role="dialog"
                    aria-modal="true"
                    onClick={() => setShowModal(false)}
                >
                    <div className="flex min-h-full items-end justify-center p-4 text-center sm:items-center sm:p-0">
                        <div
                            className="relative transform overflow-hidden rounded-xl bg-white text-left shadow-2xl transition-all sm:my-8 w-full max-w-xl p-6 md:p-8"
                            onClick={e => e.stopPropagation()}
                        >
                            <button onClick={() => setShowModal(false)} className="absolute top-4 right-4 text-gray-400 hover:text-gray-900 transition-all p-2 rounded-full hover:bg-gray-100 z-10">
                                <X size={24} />
                            </button>

                            <div className="flex items-center gap-4 mb-6 md:mb-8">
                                <div className="w-12 h-12 bg-primary/10 text-primary rounded-xl flex items-center justify-center border border-primary/20 shrink-0">
                                    <Plus size={24} strokeWidth={3} />
                                </div>
                                <div>
                                    <h2 className="text-xl md:text-2xl font-bold text-gray-900">{editingCustomer ? 'Cập nhật Khách hàng' : 'Thêm Khách hàng mới'}</h2>
                                    <p className="text-gray-500 text-xs mt-1">Nhập thông tin chi tiết của đối tác vào hệ thống.</p>
                                </div>
                            </div>

                            <form onSubmit={handleSubmit} className="space-y-4 md:space-y-5">
                                <div>
                                    <label className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 block">Tên khách hàng</label>
                                    <input
                                        required
                                        className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 outline-none font-bold text-gray-800 transition-all"
                                        value={formData.name}
                                        onChange={e => setFormData({ ...formData, name: e.target.value })}
                                        placeholder="Nguyễn Văn A"
                                    />
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 block">Số điện thoại</label>
                                        <input
                                            required
                                            className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 outline-none font-bold text-gray-800 transition-all"
                                            value={formData.phone}
                                            onChange={e => setFormData({ ...formData, phone: e.target.value })}
                                            placeholder="09xx..."
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 block">Địa chỉ</label>
                                        <input
                                            required
                                            className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 outline-none font-bold text-gray-800 transition-all"
                                            value={formData.address}
                                            onChange={e => setFormData({ ...formData, address: e.target.value })}
                                            placeholder="Quận/Thành phố..."
                                        />
                                    </div>
                                </div>

                                {isAdmin && (
                                    <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                                        <label className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 block">Người phụ trách quản lý</label>
                                        <select
                                            className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 outline-none font-bold text-gray-800 transition-all"
                                            value={formData.user_id}
                                            onChange={e => setFormData({ ...formData, user_id: e.target.value })}
                                        >
                                            <option value="">-- Mặc định (Bản thân) --</option>
                                            {users.map(u => (
                                                <option key={u.id} value={u.id}>
                                                    {u.full_name} ({u.role})
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                <div>
                                    <label className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 block">Nhu cầu & Ghi chú</label>
                                    <textarea
                                        className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 outline-none font-medium text-gray-800 transition-all min-h-[100px]"
                                        value={formData.description}
                                        onChange={e => setFormData({ ...formData, description: e.target.value })}
                                        placeholder="Yêu cầu cụ thể của khách hàng..."
                                    />
                                </div>

                                <div className="flex gap-3 pt-4 border-t border-gray-100 items-center">
                                    <button type="button" onClick={() => setShowModal(false)} className="px-5 py-3 text-gray-500 font-bold uppercase text-xs hover:text-gray-800 transition-all rounded-lg hover:bg-gray-100">Hủy</button>
                                    <button type="submit" className="flex-1 py-3 bg-primary text-white rounded-lg font-bold text-lg hover:bg-primary-dark transition-all shadow-md uppercase tracking-tight">
                                        LƯU THÔNG TIN
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Customers;
