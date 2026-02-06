import React, { useEffect, useState } from 'react';
import client from '../api/client';
import {
    Plus,
    Search,
    DollarSign,
    CheckCircle,
    XCircle,
    Clock,
    FileText,
    X,
    CreditCard,
    Calendar,
    ArrowUpRight,
    TrendingUp,
    Receipt,
    ChevronLeft,
    ChevronRight,
    Trash2,
    Edit
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const Invoices = () => {
    const { user } = useAuth();
    const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';

    const [invoices, setInvoices] = useState([]);
    const [contracts, setContracts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [totalInvoices, setTotalInvoices] = useState(0);
    const [currentPage, setCurrentPage] = useState(1);
    const [searchTerm, setSearchTerm] = useState('');
    const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');
    const PAGE_SIZE = 10;

    const [users, setUsers] = useState([]);
    const [selectedCreator, setSelectedCreator] = useState('');
    const [filterSubType, setFilterSubType] = useState('ALL');
    const [filterDuration, setFilterDuration] = useState('ALL');
    const [filterCategory, setFilterCategory] = useState('ALL');

    const [formData, setFormData] = useState({
        contract_id: '',
        amount: '',
        status: 'UNPAID',
        issue_date: ''
    });

    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedSearchTerm(searchTerm);
        }, 500);
        return () => clearTimeout(handler);
    }, [searchTerm]);

    useEffect(() => {
        fetchData();
    }, [currentPage, debouncedSearchTerm, selectedCreator, filterSubType, filterDuration, filterCategory]);

    useEffect(() => {
        if (isAdmin) {
            fetchUsers();
        }
    }, [isAdmin]);

    const fetchData = async () => {
        setLoading(true);
        try {
            const offset = (currentPage - 1) * PAGE_SIZE;
            const [invoicesRes, contractsRes] = await Promise.all([
                client.get('/invoices/', {
                    params: {
                        offset,
                        limit: PAGE_SIZE,
                        search: debouncedSearchTerm || undefined,
                        created_by: selectedCreator || undefined,
                        sub_type: filterSubType !== 'ALL' ? filterSubType : undefined,
                        duration: filterDuration !== 'ALL' ? filterDuration : undefined,
                        category: filterCategory !== 'ALL' ? filterCategory : undefined
                    }
                }),
                client.get('/contracts/', { params: { limit: 1000 } }) // All contracts for dropdown
            ]);
            setInvoices(invoicesRes.data.items);
            setTotalInvoices(invoicesRes.data.total);
            setContracts(contractsRes.data.items || contractsRes.data);
        } catch (error) {
            console.error("Failed to fetch data", error);
        } finally {
            setLoading(false);
        }
    };

    const fetchUsers = async () => {
        try {
            const { data } = await client.get('/users/');
            setUsers(data);
        } catch (error) {
            console.error("Failed to fetch users", error);
        }
    };

    const [editingInvoice, setEditingInvoice] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const handleSubmit = async (e) => {
        e.preventDefault();
        if (submitting) return;
        try {
            const payload = {
                contract_id: parseInt(formData.contract_id),
                amount: parseFloat(formData.amount),
                status: formData.status
            };

            if (formData.issue_date) {
                payload.issue_date = formData.issue_date;
            }

            if (editingInvoice) {
                // For update, we might only check changed fields, but the PUT endpoint expects InvoiceUpdate
                // InvoiceUpdate in invoice_schemas.py usually allows optional fields. 
                // But let's check update endpoint. It takes InvoiceUpdate. 
                // Let's just send what we have, but formatted.
                await client.put(`/invoices/${editingInvoice.id}`, payload);
            } else {
                await client.post('/invoices/', payload);
            }
            setShowModal(false);
            setEditingInvoice(null);
            setFormData({ contract_id: '', amount: '', status: 'UNPAID', issue_date: '' });
            fetchData();
        } catch (error) {
            alert('Lỗi: ' + (error.response?.data?.detail || error.message));
        } finally {
            setSubmitting(false);
        }
    };

    const handleStatusUpdate = async (id, newStatus) => {
        if (!isAdmin) {
            alert("Chỉ Admin mới có quyền phê duyệt thanh toán.");
            return;
        }
        if (!window.confirm(`Xác nhận trạng thái: ${newStatus === 'PAID' ? 'Đã thanh toán' : 'Hủy bỏ'}?`)) return;
        try {
            await client.put(`/invoices/${id}`, { status: newStatus });
            fetchData();
        } catch (error) {
            alert('Lỗi khi cập nhật trạng thái.');
        }
    };

    const handleDelete = async (id) => {
        if (!isAdmin) {
            alert("Chỉ Admin mới có quyền xóa hóa đơn.");
            return;
        }
        if (!window.confirm("Bạn chắc chắn muốn xóa hóa đơn này?")) return;
        try {
            await client.delete(`/invoices/${id}`);
            fetchData();
        } catch (error) {
            alert('Lỗi khi xóa hóa đơn.');
        }
    };

    const handleEdit = (invoice) => {
        setEditingInvoice(invoice);
        setFormData({
            contract_id: invoice.contract_id,
            amount: invoice.amount,
            status: invoice.status,
            issue_date: invoice.issue_date ? new Date(invoice.issue_date).toISOString().split('T')[0] : ''
        });
        setShowModal(true);
    };

    const getContractInfo = (id) => contracts.find(c => c.id === id);

    if (loading) {
        return (
            <div className="min-h-[80vh] flex flex-col items-center justify-center space-y-4">
                <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin"></div>
                <p className="text-gray-400 font-bold tracking-widest uppercase text-xs animate-pulse">Đang truy xuất hệ thống hóa đơn...</p>
            </div>
        );
    }

    return (
        <div className="p-6 max-w-[1600px] mx-auto pb-24 font-sans focus-within:outline-none">
            {/* Header Section */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
                <div className="space-y-1">
                    <h1 className="text-2xl font-bold text-gray-900 tracking-tight flex items-center gap-2">
                        <Receipt size={24} className="text-primary" />
                        Quản lý Hóa đơn
                    </h1>
                    <p className="text-gray-500 font-medium text-sm">
                        Theo dõi trạng thái thanh toán và doanh thu thực tế.
                    </p>
                </div>

                <div className="flex items-center gap-3 w-full md:w-auto">
                    <div className="relative flex-1 md:w-64">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                        <input
                            type="text"
                            placeholder="Mã hợp đồng..."
                            value={searchTerm}
                            onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                            className="w-full bg-white border border-gray-200 rounded-lg py-2.5 pl-10 pr-4 text-sm focus:outline-none focus:border-primary transition-all"
                        />
                    </div>
                    {isAdmin && (
                        <select
                            value={selectedCreator}
                            onChange={(e) => { setSelectedCreator(e.target.value); setCurrentPage(1); }}
                            className="bg-white border border-gray-200 rounded-lg py-2.5 px-4 text-sm font-bold focus:outline-none focus:border-primary transition-all cursor-pointer shadow-sm whitespace-nowrap"
                        >
                            <option value="">Tất cả người tạo</option>
                            {users.map(u => (
                                <option key={u.id} value={u.id}>{u.full_name}</option>
                            ))}
                        </select>
                    )}
                    {isAdmin && (
                        <button
                            onClick={() => {
                                setEditingInvoice(null);
                                setFormData({ contract_id: '', amount: '', status: 'UNPAID', issue_date: '' });
                                setShowModal(true);
                            }}
                            className="bg-primary hover:bg-primary-dark text-white px-5 py-2.5 rounded-lg flex items-center justify-center gap-2 transition-all font-bold text-sm shadow-sm whitespace-nowrap"
                        >
                            <Plus size={18} />
                            <span>TẠO HÓA ĐƠN</span>
                        </button>
                    )}
                </div>
            </div>

            {/* Contract Category & Duration Filter Row */}
            <div className="flex flex-wrap items-center gap-4 mb-6">
                <div className="flex gap-1 bg-white p-1 rounded-xl border border-gray-200 overflow-x-auto shadow-sm no-scrollbar">
                    {[
                        { id: 'ALL', label: 'Tất cả loại HĐ' },
                        { id: 'NEW', label: 'Hợp đồng mới' },
                        { id: 'REPLACEMENT', label: 'Thay đổi' },
                        { id: 'RETENTION', label: 'Bảo lưu' }
                    ].map(sub => (
                        <button
                            key={sub.id}
                            onClick={() => { setFilterSubType(sub.id); setCurrentPage(1); }}
                            className={`px-4 py-1.5 rounded-lg font-bold text-[10px] uppercase whitespace-nowrap tracking-wider transition-all ${filterSubType === sub.id ? 'bg-primary text-white shadow-sm' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-50'}`}
                        >
                            {sub.label}
                        </button>
                    ))}
                </div>

                <div className="flex gap-1 bg-white p-1 rounded-xl border border-gray-200 overflow-x-auto shadow-sm no-scrollbar">
                    {[
                        { id: 'ALL', label: 'Toàn bộ thời hạn' },
                        { id: 'THIRTY_DAYS', label: '30 Ngày' },
                        { id: 'FORTY_FIVE_DAYS', label: '45 Ngày' },
                        { id: 'NINETY_DAYS', label: '90 Ngày' }
                    ].map(dur => (
                        <button
                            key={dur.id}
                            onClick={() => { setFilterDuration(dur.id); setCurrentPage(1); }}
                            className={`px-4 py-1.5 rounded-lg font-bold text-[10px] uppercase whitespace-nowrap tracking-wider transition-all ${filterDuration === dur.id ? 'bg-emerald-500 text-white shadow-sm' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-50'}`}
                        >
                            {dur.label}
                        </button>
                    ))}
                </div>

                <div className="flex gap-1 bg-white p-1 rounded-xl border border-gray-200 overflow-x-auto shadow-sm no-scrollbar">
                    {[
                        { id: 'ALL', label: 'Tất cả hình thức' },
                        { id: 'TWO_PARTY', label: '2 Bên' },
                        { id: 'THREE_PARTY', label: '3 Bên' },
                        { id: 'BILINGUAL', label: 'Song ngữ' },
                        { id: 'REGULAR', label: 'Thường xuyên' }
                    ].map(cat => (
                        <button
                            key={cat.id}
                            onClick={() => { setFilterCategory(cat.id); setCurrentPage(1); }}
                            className={`px-4 py-1.5 rounded-lg font-bold text-[10px] uppercase whitespace-nowrap tracking-wider transition-all ${filterCategory === cat.id ? 'bg-indigo-500 text-white shadow-sm' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-50'}`}
                        >
                            {cat.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Invoices Table Card */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden min-h-[400px]">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-gray-50 border-b border-gray-200">
                            <tr>
                                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider text-gray-400">ID</th>
                                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider text-gray-400">Hợp đồng liên quan</th>
                                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider text-gray-400 text-right">Số tiền xuất</th>
                                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider text-gray-400">Ngày phát hành</th>
                                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider text-gray-400">Trạng thái</th>
                                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider text-gray-400">Người tạo</th>
                                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider text-gray-400 text-right">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-sm">
                            {invoices.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="py-20 text-center">
                                        <div className="text-gray-400 font-bold uppercase text-[10px] tracking-widest">Không có dữ liệu hóa đơn</div>
                                    </td>
                                </tr>
                            ) : (
                                invoices.map((invoice) => (
                                    <tr key={invoice.id} className="hover:bg-gray-50/50 transition-all">
                                        <td className="px-6 py-4">
                                            <span className="text-xs font-bold text-gray-400">#{invoice.id}</span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 bg-indigo-50 text-indigo-500 rounded flex items-center justify-center font-bold text-[10px]">
                                                    HĐ
                                                </div>
                                                <div>
                                                    <div className="font-bold text-gray-900">{getContractInfo(invoice.contract_id)?.name || `Hợp đồng #${invoice.contract_id}`}</div>
                                                    <div className="text-[10px] font-medium text-gray-400 uppercase">
                                                        Mã: {getContractInfo(invoice.contract_id)?.code || '...'}
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-right font-bold text-primary">
                                            {invoice.amount.toLocaleString()} <span className="text-[10px] opacity-70">VNĐ</span>
                                        </td>
                                        <td className="px-6 py-4 text-gray-600 font-medium">
                                            <div className="flex items-center gap-1.5">
                                                <Calendar size={14} className="text-gray-400" />
                                                {new Date(invoice.issue_date).toLocaleDateString('vi-VN')}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider
                                                    ${invoice.status === 'PAID' ? 'bg-emerald-100 text-emerald-700' :
                                                    invoice.status === 'UNPAID' ? 'bg-orange-100 text-orange-700' : 'bg-red-100 text-red-700'}`}>
                                                <div className={`w-1.5 h-1.5 rounded-full ${invoice.status === 'PAID' ? 'bg-emerald-500' : invoice.status === 'UNPAID' ? 'bg-orange-500' : 'bg-red-500'}`}></div>
                                                {invoice.status === 'PAID' ? 'Đã thu' : invoice.status === 'UNPAID' ? 'Chưa thu' : 'Đã hủy'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="text-[10px] font-bold text-gray-500 uppercase tracking-tighter">
                                                {invoice.creator_name || 'Hệ thống'}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="flex justify-end gap-2">
                                                {invoice.status === 'UNPAID' ? (
                                                    <>
                                                        {(user?.role === 'SUPER_ADMIN' || invoice.created_by === user?.id) && (
                                                            <>
                                                                <button
                                                                    onClick={() => handleStatusUpdate(invoice.id, 'PAID')}
                                                                    className="px-3 py-1 bg-emerald-50 text-emerald-600 text-[10px] font-bold uppercase tracking-wider rounded hover:bg-emerald-500 hover:text-white transition-all"
                                                                >
                                                                    Thu tiền
                                                                </button>
                                                                <button
                                                                    onClick={() => handleStatusUpdate(invoice.id, 'CANCELLED')}
                                                                    className="p-1.5 text-gray-400 hover:text-red-500 transition-all"
                                                                    title="Hủy hóa đơn"
                                                                >
                                                                    <XCircle size={16} />
                                                                </button>
                                                                <button
                                                                    onClick={() => handleDelete(invoice.id)}
                                                                    className="p-1.5 text-gray-400 hover:text-red-500 transition-all"
                                                                    title="Xóa hóa đơn"
                                                                >
                                                                    <Trash2 size={16} />
                                                                </button>
                                                            </>
                                                        )}
                                                    </>
                                                ) : (
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-[10px] font-bold text-gray-300 uppercase italic">Xong</span>
                                                        {(user?.role === 'SUPER_ADMIN' || invoice.created_by === user?.id) && (
                                                            <>
                                                                <button
                                                                    onClick={() => handleEdit(invoice)}
                                                                    className="p-1.5 text-gray-400 hover:text-amber-500 transition-all"
                                                                    title="Chỉnh sửa hóa đơn"
                                                                >
                                                                    <Edit size={16} />
                                                                </button>
                                                                <button
                                                                    onClick={() => handleDelete(invoice.id)}
                                                                    className="p-1.5 text-gray-400 hover:text-red-500 transition-all"
                                                                    title="Xóa hóa đơn"
                                                                >
                                                                    <Trash2 size={16} />
                                                                </button>
                                                            </>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination UI */}
                <div className="bg-white px-6 py-4 border-t border-gray-100 flex items-center justify-between">
                    <div className="text-xs font-bold text-gray-400 uppercase tracking-widest leading-none">
                        Hiển thị {Math.min(invoices.length, PAGE_SIZE)} / {totalInvoices} hóa đơn
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            disabled={currentPage === 1}
                            onClick={() => setCurrentPage(prev => prev - 1)}
                            className={`p-2 rounded-lg transition-all ${currentPage === 1 ? 'text-gray-200 cursor-not-allowed' : 'text-gray-500 hover:bg-gray-100 hover:text-primary'}`}
                        >
                            <ChevronLeft size={18} />
                        </button>
                        {[...Array(Math.ceil(totalInvoices / PAGE_SIZE))].map((_, i) => (
                            <button
                                key={i}
                                onClick={() => setCurrentPage(i + 1)}
                                className={`w-8 h-8 rounded-lg text-xs font-bold transition-all ${currentPage === i + 1 ? 'bg-primary text-white shadow-md shadow-primary/20' : 'text-gray-500 hover:bg-gray-50'}`}
                            >
                                {i + 1}
                            </button>
                        ))}
                        <button
                            disabled={currentPage === Math.ceil(totalInvoices / PAGE_SIZE)}
                            onClick={() => setCurrentPage(prev => prev + 1)}
                            className={`p-2 rounded-lg transition-all ${currentPage === Math.ceil(totalInvoices / PAGE_SIZE) ? 'text-gray-200 cursor-not-allowed' : 'text-gray-500 hover:bg-gray-100 hover:text-primary'}`}
                        >
                            <ChevronRight size={18} />
                        </button>
                    </div>
                </div>
            </div>

            {/* Create Invoice Modal */}
            {
                showModal && (
                    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4 animate-in fade-in duration-200">
                        <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-8 relative animate-in zoom-in-95 duration-200">
                            <div className="flex items-center gap-4 mb-8">
                                <div className="w-12 h-12 bg-primary/10 text-primary rounded-xl flex items-center justify-center border border-primary/20">
                                    <DollarSign size={24} />
                                </div>
                                <div>
                                    <h2 className="text-xl font-bold text-gray-900 tracking-tight">
                                        {editingInvoice ? `Chỉnh sửa Hóa đơn #${editingInvoice.id}` : 'Phát hành Hóa đơn mới'}
                                    </h2>
                                    <p className="text-gray-500 text-xs font-medium">
                                        {editingInvoice ? 'Cập nhật thông tin thanh toán' : 'Ghi nhận khoản phải thu cho hợp đồng'}
                                    </p>
                                </div>
                            </div>

                            <form onSubmit={handleSubmit} className="space-y-6">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Hợp đồng liên quan</label>
                                    <select
                                        required
                                        disabled={!!editingInvoice}
                                        className={`w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 font-bold outline-none appearance-none ${editingInvoice ? 'cursor-not-allowed opacity-70 bg-gray-50' : 'cursor-pointer'}`}
                                        value={formData.contract_id}
                                        onChange={e => {
                                            const cId = e.target.value;
                                            const c = contracts.find(x => x.id == cId);
                                            setFormData({ ...formData, contract_id: cId, amount: c ? c.value : '' });
                                        }}
                                    >
                                        <option value="">-- Chọn hợp đồng đang thực hiện --</option>
                                        {contracts.filter(c => c.status === 'ACTIVE' || (editingInvoice && c.id == editingInvoice.contract_id)).map(c => (
                                            <option key={c.id} value={c.id}>#{c.code || c.id} - {c.name} ({c.value?.toLocaleString()}đ)</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Số tiền cần thu (VNĐ)</label>
                                    <div className="relative">
                                        <input
                                            type="number" required
                                            className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 pl-10 font-bold text-lg text-primary outline-none transition-all placeholder:font-normal"
                                            value={formData.amount}
                                            onChange={e => setFormData({ ...formData, amount: e.target.value })}
                                            placeholder="0"
                                        />
                                        <div className="absolute left-3.5 top-1/2 -track-y-1/2 -translate-y-1/2 text-gray-400 font-bold">₫</div>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Ngày phát hành (Để trống lấy hôm nay)</label>
                                    <input
                                        type="date"
                                        className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 font-bold outline-none transition-all"
                                        value={formData.issue_date ? formData.issue_date.split('T')[0] : ''}
                                        onChange={e => setFormData({ ...formData, issue_date: e.target.value })}
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-3">Tình trạng thanh toán ban đầu</label>
                                    <div className="grid grid-cols-2 gap-3">
                                        <button
                                            type="button"
                                            onClick={() => setFormData({ ...formData, status: 'UNPAID' })}
                                            className={`py-3 rounded-lg text-xs font-bold uppercase tracking-wider border transition-all ${formData.status === 'UNPAID' ? 'bg-orange-50 border-orange-200 text-orange-600' : 'bg-white border-gray-200 text-gray-400 hover:border-gray-300'}`}
                                        >
                                            Chưa thanh toán
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setFormData({ ...formData, status: 'PAID' })}
                                            className={`py-3 rounded-lg text-xs font-bold uppercase tracking-wider border transition-all ${formData.status === 'PAID' ? 'bg-emerald-50 border-emerald-200 text-emerald-600' : 'bg-white border-gray-200 text-gray-400 hover:border-gray-300'}`}
                                        >
                                            Đã thanh toán
                                        </button>
                                    </div>
                                </div>

                                <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                                    <button
                                        type="button"
                                        onClick={() => setShowModal(false)}
                                        className="px-5 py-2 text-xs font-bold uppercase tracking-wider text-gray-400 hover:text-gray-900 transition-colors"
                                    >
                                        Đóng
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={submitting}
                                        className={`bg-primary hover:bg-primary-dark text-white px-8 py-2.5 rounded-lg font-bold text-xs uppercase tracking-wider shadow-md transition-all ${submitting ? 'opacity-50 cursor-not-allowed' : ''}`}
                                    >
                                        {submitting ? 'Đang xử lý...' : (editingInvoice ? 'Cập nhật Hóa đơn' : 'Phát hành Hóa đơn')}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )
            }
        </div >
    );
};

export default Invoices;
