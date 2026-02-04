import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import client from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import {
    User,
    ArrowLeft,
    Phone,
    MapPin,
    FileText,
    Calendar,
    MessageSquare,
    History,
    Edit2,
    Shield,
    Clock,
    DollarSign,
    ExternalLink,
    Trash2
} from 'lucide-react';
import { decodeId, encodeId } from '../utils/idHash';

const CustomerDetail = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const numericId = decodeId(id);

    const { user: currentUser } = useAuth();
    const isAdmin = currentUser?.role === 'SUPER_ADMIN' || currentUser?.role === 'ADMIN';

    const [customer, setCustomer] = useState(null);
    const [contracts, setContracts] = useState([]);
    const [transactions, setTransactions] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (numericId) {
            fetchData();
        }
    }, [numericId, currentUser]);

    const fetchData = async () => {
        try {
            setLoading(true);

            const contractsPromise = currentUser
                ? client.get('/contracts/', { params: { customer_id: numericId } })
                : Promise.resolve({ data: [] });

            const txnsPromise = currentUser
                ? client.get('/transactions/', { params: { customer_id: numericId } })
                : Promise.resolve({ data: [] });

            const [customerRes, contractsRes, txnsRes] = await Promise.all([
                client.get(`/customers/${numericId}`),
                contractsPromise,
                txnsPromise
            ]);
            setCustomer(customerRes.data);
            setContracts(contractsRes.data.items || contractsRes.data || []);
            setTransactions(txnsRes.data || []);
        } catch (error) {
            console.error("Failed to fetch customer details", error);
        } finally {
            setLoading(false);
        }
    };

    if (loading) return (
        <div className="flex items-center justify-center h-screen bg-gray-50">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        </div>
    );

    if (!customer) return (
        <div className="p-8 text-center bg-gray-50 h-screen">
            <h2 className="text-2xl font-bold">{!numericId ? 'Khách hàng không hợp lệ' : 'Không tìm thấy khách hàng'}</h2>
            <button onClick={() => navigate('/customers')} className="mt-4 text-primary font-bold">Quay lại danh sách</button>
        </div>
    );

    const handleDeleteTransaction = async (txnId) => {
        if (window.confirm('Bạn có chắc chắn muốn xóa giao dịch này?')) {
            try {
                await client.delete(`/transactions/${txnId}`);
                fetchData();
            } catch (error) {
                console.error("Delete transaction error", error);
                alert("Lỗi khi xóa giao dịch");
            }
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 pb-20 font-sans">
            {/* Header Section */}
            <div className="bg-white border-b border-gray-200 sticky top-0 z-10 shadow-sm">
                <div className="max-w-7xl mx-auto px-6">
                    <div className="flex justify-between items-center h-16">
                        <button
                            onClick={() => navigate('/customers')}
                            className="flex items-center gap-2 text-gray-500 hover:text-gray-900 transition-all font-bold group text-sm"
                        >
                            <ArrowLeft size={18} />
                            Quay lại
                        </button>

                        <div className="flex items-center gap-4">
                            <span className="hidden md:inline-flex items-center px-3 py-1 rounded bg-emerald-50 text-emerald-600 text-[10px] font-bold uppercase tracking-wider border border-emerald-100">
                                <Shield size={12} className="mr-1.5" />
                                Đối tác tin cậy
                            </span>
                            <button
                                onClick={() => navigate(`/customers?edit=${encodeId(customer.id)}`)}
                                className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark transition-all text-sm font-bold shadow-sm"
                            >
                                <Edit2 size={16} />
                                CHỈNH SỬA
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-6 py-8">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                    {/* Left Column: Profile Card */}
                    <div className="lg:col-span-1 space-y-6">
                        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 relative overflow-hidden">
                            <div className="w-24 h-24 mx-auto bg-gray-50 text-primary border border-gray-100 rounded-xl flex items-center justify-center mb-6 shadow-sm">
                                <User size={40} />
                            </div>

                            <h1 className="text-2xl font-bold text-gray-900 text-center mb-6">{customer.name}</h1>

                            <div className="space-y-4 pt-6 border-t border-gray-100">
                                <div>
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2 block">Số điện thoại</label>
                                    <div className="flex items-center gap-3 text-gray-700 font-bold">
                                        <Phone size={16} className="text-primary/70 shrink-0" />
                                        <span>{customer.phone}</span>
                                    </div>
                                </div>

                                <div>
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2 block">Địa chỉ</label>
                                    <div className="flex items-center gap-3 text-gray-700 font-medium text-sm leading-relaxed">
                                        <MapPin size={16} className="text-primary/70 shrink-0" />
                                        <span>{customer.address}</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Manager Card */}
                        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-4 block">Người phụ trách</label>
                            <div className="flex items-center gap-3">
                                <div className="w-8 h-8 bg-primary/10 text-primary rounded flex items-center justify-center text-xs font-bold">
                                    {customer.manager?.full_name?.charAt(0) || 'A'}
                                </div>
                                <div>
                                    <div className="font-bold text-gray-900 text-sm">{customer.manager?.full_name || 'Hệ thống'}</div>
                                    <div className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Hỗ trợ khách hàng</div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right Column: Detailed Content */}
                    <div className="lg:col-span-2 space-y-6">

                        {/* Summary Description */}
                        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                            <div className="p-6 border-b border-gray-100 bg-gray-50/30">
                                <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
                                    <MessageSquare size={18} className="text-primary" />
                                    Mô tả nhu cầu & Ghi chú
                                </h3>
                            </div>
                            <div className="p-6">
                                <div className="bg-gray-50 border border-gray-100 p-5 rounded-lg">
                                    <p className="text-gray-700 text-sm leading-relaxed font-medium italic">
                                        {customer.description || 'Khách hàng hiện chưa cung cấp các yêu cầu hoặc mô tả cụ thể về nhu cầu dịch vụ.'}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Interaction History */}
                        {currentUser && customer.history && (
                            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                                <div className="p-6 border-b border-gray-100 bg-gray-50/30">
                                    <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
                                        <History size={18} className="text-amber-500" />
                                        Lịch sử tương tác
                                    </h3>
                                </div>
                                <div className="p-6 text-gray-700 text-sm leading-relaxed whitespace-pre-line font-medium">
                                    {customer.history}
                                </div>
                            </div>
                        )}

                        {/* Contract List */}
                        {currentUser && (
                            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                                <div className="p-6 border-b border-gray-100 bg-gray-50/30 flex justify-between items-center">
                                    <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
                                        <FileText size={18} className="text-blue-500" />
                                        Lịch sử hợp đồng
                                    </h3>
                                    <span className="bg-blue-50 text-blue-700 px-2.5 py-1 rounded text-[10px] font-bold border border-blue-100 uppercase">
                                        {contracts.length} Giao dịch
                                    </span>
                                </div>

                                <div className="p-6">
                                    {contracts.length > 0 ? (
                                        <div className="space-y-3">
                                            {contracts.map(contract => (
                                                <div key={contract.id} className="p-4 bg-white border border-gray-200 rounded-lg hover:border-primary/40 transition-all flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                                                    <div className="flex-1">
                                                        <div className="flex items-center gap-2 mb-1">
                                                            <h4 className="font-bold text-gray-900 text-sm">{contract.name}</h4>
                                                            <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${contract.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700' :
                                                                contract.status === 'COMPLETED' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'
                                                                }`}>
                                                                {contract.status === 'ACTIVE' ? 'Đang chạy' :
                                                                    contract.status === 'COMPLETED' ? 'Hoàn tất' : 'Đã hủy'}
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center gap-4 text-[11px] text-gray-500 font-medium">
                                                            <span className="flex items-center gap-1 font-bold text-emerald-600 truncate max-w-[150px]">NV: {contract.laborer_name || 'Hệ thống'}</span>
                                                            <span className="flex items-center gap-1">Mã: {contract.code}</span>
                                                            <span className="flex items-center gap-1"><Calendar size={12} /> {new Date(contract.start_date).toLocaleDateString('vi-VN')}</span>
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center gap-4 shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-gray-50 w-full md:w-auto justify-between">
                                                        <div className="text-right">
                                                            <span className="text-[10px] text-gray-400 uppercase font-bold block leading-none mb-1">Giá trị</span>
                                                            <span className="text-sm font-bold text-gray-900">{(contract.value || 0).toLocaleString()} <span className="text-[10px] text-gray-400">đ</span></span>
                                                        </div>
                                                        <div className="flex items-center gap-1 text-[10px] font-bold text-primary uppercase tracking-wider hover:underline cursor-pointer">
                                                            chi tiết <ExternalLink size={12} />
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="text-center py-12 bg-gray-50 rounded-xl border border-dashed border-gray-200">
                                            <FileText size={32} className="mx-auto text-gray-200 mb-3 opacity-50" />
                                            <p className="text-gray-400 font-bold uppercase text-[10px] tracking-wider">Chưa có giao dịch hợp đồng</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                        {/* Transaction List */}
                        {currentUser && (
                            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                                <div className="p-6 border-b border-gray-100 bg-gray-50/30 flex justify-between items-center">
                                    <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
                                        <DollarSign size={18} className="text-emerald-500" />
                                        Lịch sử giao dịch tài chính
                                    </h3>
                                    <span className="bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded text-[10px] font-bold border border-emerald-100 uppercase">
                                        {transactions.length} Bản ghi
                                    </span>
                                </div>

                                <div className="p-6">
                                    {transactions.length > 0 ? (
                                        <div className="space-y-3">
                                            {transactions.map(txn => (
                                                <div key={txn.id} className="p-4 bg-white border border-gray-200 rounded-lg flex justify-between items-center gap-4">
                                                    <div className="flex-1">
                                                        <div className="flex items-center gap-2 mb-1">
                                                            <h4 className="font-bold text-gray-900 text-sm">{txn.description || 'Giao dịch thanh toán'}</h4>
                                                            {!txn.contract_id && (
                                                                <span className="px-2 py-0.5 bg-red-50 text-red-600 rounded text-[9px] font-bold uppercase border border-red-100 italic">
                                                                    Mất gốc (HĐ đã xóa)
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="flex items-center gap-4 text-[11px] text-gray-500 font-medium">
                                                            <span className="flex items-center gap-1"><Calendar size={12} /> {new Date(txn.transaction_date).toLocaleDateString('vi-VN')}</span>
                                                            {txn.contract_id && <span className="flex items-center gap-1">HĐ ID: {txn.contract_id}</span>}
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center gap-6 shrink-0">
                                                        <div className="text-right">
                                                            <span className="text-sm font-bold text-emerald-600">+{(txn.amount || 0).toLocaleString()} đ</span>
                                                        </div>
                                                        {isAdmin && (
                                                            <button
                                                                onClick={() => handleDeleteTransaction(txn.id)}
                                                                className="p-2 text-gray-400 hover:text-red-500 transition-all"
                                                                title="Xóa giao dịch"
                                                            >
                                                                <Trash2 size={16} />
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="text-center py-12 bg-gray-50 rounded-xl border border-dashed border-gray-200">
                                            <DollarSign size={32} className="mx-auto text-gray-200 mb-3 opacity-50" />
                                            <p className="text-gray-400 font-bold uppercase text-[10px] tracking-wider">Chưa có giao dịch tài chính</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CustomerDetail;
