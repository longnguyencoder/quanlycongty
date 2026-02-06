import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import client from '../api/client';
import { encodeId } from '../utils/idHash';
import {
    Plus,
    FileText,
    Search,
    Calendar,
    DollarSign,
    User,
    Briefcase,
    Download,
    Eye,
    Trash2,
    CheckCircle,
    XCircle,
    Paperclip,
    Filter,
    Edit,
    CreditCard,
    Settings,
    ChevronLeft,
    ChevronRight,
    Loader2,
    Upload,
    FileSpreadsheet,
    UserPlus,
    Archive,
    History
} from 'lucide-react';
import SearchableSelect from '../components/ui/SearchableSelect';
import { useAuth } from '../contexts/AuthContext';

const getAbsoluteUrl = (path) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    const baseUrl = window.location.origin;
    // Remove double slashes
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    return `${baseUrl}${cleanPath}`;
};

const Contracts = () => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const [contracts, setContracts] = useState([]);
    const [laborers, setLaborers] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [activeTab, setActiveTab] = useState('CUSTOMER'); // 'CUSTOMER' or 'LABORER'
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [selectedFile, setSelectedFile] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [editingId, setEditingId] = useState(null);
    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const [selectedContractForPayment, setSelectedContractForPayment] = useState(null);
    const [paymentFormData, setPaymentFormData] = useState({
        amount: '',
        description: ''
    });

    // Contract Template Logic
    const [showTemplateModal, setShowTemplateModal] = useState(false);
    const [templates, setTemplates] = useState([]);
    const [selectedTemplate, setSelectedTemplate] = useState(null);
    const [selectedContractForTemplate, setSelectedContractForTemplate] = useState(null);
    const [generating, setGenerating] = useState(false);
    const [totalContracts, setTotalContracts] = useState(0);
    const [currentPage, setCurrentPage] = useState(1);
    const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');
    const PAGE_SIZE = 10;
    const [isExporting, setIsExporting] = useState(false);
    const [isImporting, setIsImporting] = useState(false);
    const [filterSubType, setFilterSubType] = useState('ALL'); // 'ALL', 'NEW', 'REPLACEMENT', 'RETENTION'
    const [filterDuration, setFilterDuration] = useState('ALL'); // 'ALL', 'THIRTY_DAYS', 'FORTY_FIVE_DAYS', 'NINETY_DAYS'
    const [filterCategory, setFilterCategory] = useState('ALL'); // Added for Contract Category filter

    const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';
    const [users, setUsers] = useState([]);
    const [selectedCreator, setSelectedCreator] = useState('');

    const handleOpenTemplateModal = async (contract) => {
        setSelectedContractForTemplate(contract);
        setShowTemplateModal(true);

        // Define naming patterns for sub-types
        const subTypePatterns = {
            'NEW': ['mới', 'new'],
            'REPLACEMENT': ['đổi', 'thay thế', 'replacement'],
            'RETENTION': ['bảo lưu', 'retention']
        };

        const performSelection = (allTemplates) => {
            if (!allTemplates || allTemplates.length === 0) return;

            // 1. Filter by category first
            const filtered = allTemplates.filter(t => !contract.category || t.category === contract.category);
            if (filtered.length === 0) {
                setSelectedTemplate(null);
                return;
            }

            // 2. Try to find the best match by name
            const patterns = subTypePatterns[contract.sub_type] || [];
            let bestMatch = filtered.find(t =>
                patterns.some(p => t.name.toLowerCase().includes(p.toLowerCase()))
            );

            // 3. Fallback: if only one template in this category, select it
            if (!bestMatch && filtered.length === 1) {
                bestMatch = filtered[0];
            }

            // 4. Ultimate fallback: first template in the filtered list
            if (!bestMatch) {
                bestMatch = filtered[0];
            }

            setSelectedTemplate(bestMatch.id);
        };

        if (templates.length === 0) {
            try {
                const res = await client.get('/templates/');
                const fetchedTemplates = res.data;
                setTemplates(fetchedTemplates);
                performSelection(fetchedTemplates);
            } catch (err) {
                console.error("Failed to fetch templates", err);
            }
        } else {
            performSelection(templates);
        }
    };

    const handleGenerateContract = async () => {
        if (!selectedTemplate || !selectedContractForTemplate) return;
        try {
            setGenerating(true);
            const res = await client.post(`/templates/${selectedTemplate}/generate/${selectedContractForTemplate.id}`);

            // Download file
            const link = document.createElement('a');
            link.href = getAbsoluteUrl(res.data.url); // Ensure full URL
            link.setAttribute('download', 'Contract.docx');
            document.body.appendChild(link);
            link.click();
            link.remove();

            setShowTemplateModal(false);
        } catch (error) {
            console.error("Generation failed", error);
            alert("Tạo hợp đồng thất bại. Vui lòng kiểm tra lại server.");
        } finally {
            setGenerating(false);
        }
    };

    // Form State
    const [formData, setFormData] = useState({
        code: '',
        name: '',
        type: 'CUSTOMER',
        laborer_id: '',
        customer_id: '',
        start_date: '',
        end_date: '',
        value: '',
        terms: '',
        status: 'ACTIVE',
        contract_date: '',
        // New fields for contract management
        sub_type: 'NEW',
        category: '',
        duration: '',
        parent_contract_id: null
    });

    // State for available contracts (for replacement/retention)
    const [availableContracts, setAvailableContracts] = useState([]);

    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedSearchTerm(searchTerm);
        }, 500);
        return () => clearTimeout(handler);
    }, [searchTerm]);

    // Auto-calculate end_date based on duration and contract_date
    useEffect(() => {
        if (!formData.duration) return;

        // Use contract_date if provided, otherwise default to today
        const baseDate = formData.contract_date ? new Date(formData.contract_date) : new Date();

        let daysToAdd = 0;
        switch (formData.duration) {
            case 'ONE_DAY': daysToAdd = 1; break;
            case 'THIRTY_DAYS': daysToAdd = 30; break;
            case 'FORTY_FIVE_DAYS': daysToAdd = 45; break;
            case 'NINETY_DAYS': daysToAdd = 90; break;
            default: return;
        }

        const calculatedEndDate = new Date(baseDate);
        calculatedEndDate.setDate(baseDate.getDate() + daysToAdd);

        setFormData(prev => ({
            ...prev,
            start_date: baseDate.toISOString().split('T')[0],
            end_date: calculatedEndDate.toISOString().split('T')[0]
        }));

    }, [formData.duration, formData.contract_date]);

    useEffect(() => {
        if (!formData.code) {
            // Wait for code
            return;
        }

        const customer = customers.find(c => c.id == formData.customer_id);
        const laborer = laborers.find(l => l.id == formData.laborer_id);

        let generatedName = `${formData.code}`;

        if (customer) {
            generatedName += ` - ${customer.name}`;
            if (customer.manager_name) generatedName += ` - ${customer.manager_name}`;
        }

        if (laborer) {
            generatedName += ` - ${laborer.name}`;
            if (laborer.manager_name) generatedName += ` - ${laborer.manager_name}`;
        }

        setFormData(prev => ({ ...prev, name: generatedName }));

    }, [formData.code, formData.customer_id, formData.laborer_id, customers, laborers]);

    useEffect(() => {
        fetchContracts();
    }, [activeTab, currentPage, debouncedSearchTerm, selectedCreator, filterSubType, filterDuration, filterCategory]);

    useEffect(() => {
        fetchResources();
    }, []);

    useEffect(() => {
        if (isAdmin) {
            fetchUsers();
        }
    }, [isAdmin]);

    // Fetch available contracts when sub_type changes to REPLACEMENT or RETENTION
    useEffect(() => {
        if (formData.sub_type === 'REPLACEMENT' || formData.sub_type === 'RETENTION') {
            fetchAvailableContracts();
        }
    }, [formData.sub_type]);

    const fetchAvailableContracts = async () => {
        try {
            console.log('Fetching available contracts for replacement/retention...');
            const { data } = await client.get('/contracts/available-for-replacement');
            console.log('Available contracts:', data);
            setAvailableContracts(data);
        } catch (error) {
            console.error("Failed to fetch available contracts", error);
            alert("Lỗi khi tải danh sách hợp đồng: " + (error.response?.data?.detail || error.message));
        }
    };

    const fetchContracts = async () => {
        setLoading(true);
        try {
            const offset = (currentPage - 1) * PAGE_SIZE;
            const { data } = await client.get('/contracts/', {
                params: {
                    type: activeTab,
                    offset,
                    limit: PAGE_SIZE,
                    search: debouncedSearchTerm || undefined,
                    created_by: selectedCreator || undefined,
                    sub_type: filterSubType !== 'ALL' ? filterSubType : undefined,
                    duration: filterDuration !== 'ALL' ? filterDuration : undefined,
                    category: filterCategory !== 'ALL' ? filterCategory : undefined
                }
            });
            setContracts(data.items);
            setTotalContracts(data.total);
        } catch (error) {
            console.error("Failed to fetch contracts", error);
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

    const fetchResources = async () => {
        try {
            // Always fetch options for dropdowns to ensure full accessibility for contract creation
            // regardless of department restrictions on detailed views.
            const [labOptRes, custOptRes] = await Promise.all([
                client.get('/laborers/options'),
                client.get('/customers/options')
            ]);

            setLaborers(labOptRes.data);
            setCustomers(custOptRes.data);
        } catch (error) {
            console.error("Error fetching resources", error);
        }
    };

    const handleFileChange = (e) => {
        if (e.target.files[0]) {
            setSelectedFile(e.target.files[0]);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const payload = {
                ...formData,
                type: activeTab,
                value: parseFloat(formData.value) || 0,
                laborer_id: formData.laborer_id ? parseInt(formData.laborer_id) : null,
                customer_id: formData.customer_id ? parseInt(formData.customer_id) : null,
                end_date: formData.end_date || null,
                contract_date: formData.contract_date || null
            };

            let contractId;
            if (editingId) {
                const { data } = await client.put(`/contracts/${editingId}`, payload);
                contractId = data.id;
            } else {
                // Route to appropriate endpoint based on sub_type
                if (formData.sub_type === 'REPLACEMENT') {
                    if (!formData.parent_contract_id) {
                        alert("Vui lòng chọn hợp đồng gốc để đổi");
                        return;
                    }
                    const { data } = await client.post(`/contracts/${formData.parent_contract_id}/replacement`, payload);
                    contractId = data.id;
                } else if (formData.sub_type === 'RETENTION') {
                    if (!formData.parent_contract_id) {
                        alert("Vui lòng chọn hợp đồng gốc để bảo lưu");
                        return;
                    }
                    const { data } = await client.post(`/contracts/${formData.parent_contract_id}/retention`, payload);
                    contractId = data.id;
                } else {
                    // NEW contract
                    const { data } = await client.post('/contracts/', payload);
                    contractId = data.id;
                }
            }

            // 2. Upload File if exists
            if (selectedFile) {
                const uploadData = new FormData();
                uploadData.append('file', selectedFile);
                await client.post(`/contracts/${contractId}/upload`, uploadData);
            }

            setShowModal(false);
            resetForm();
            fetchContracts();

            // Show success message with print option
            const message = editingId ? "Đã cập nhật hợp đồng thành công!" : "Đã tạo hợp đồng thành công!";

            if (contractId) {
                try {
                    const { data: createdContract } = await client.get(`/contracts/${contractId}`);

                    if (createdContract.file_path) {
                        const shouldPrint = window.confirm(`${message}\n\nBạn có muốn xem/in hợp đồng ngay không?`);
                        if (shouldPrint) {
                            window.open(getAbsoluteUrl(createdContract.file_path), '_blank');
                        }
                    } else {
                        const shouldGenerate = window.confirm(`${message}\n\nHợp đồng chưa có file đính kèm. Bạn có muốn tạo file Word từ mẫu có sẵn không?`);
                        if (shouldGenerate) {
                            handleOpenTemplateModal(createdContract);
                        }
                    }
                } catch (fetchErr) {
                    console.error("Failed to fetch created contract details", fetchErr);
                    alert(message);
                }
            } else {
                alert(message);
            }
        } catch (error) {
            console.error("Submit error", error);
            alert("Lỗi khi xử lý hợp đồng: " + (error.response?.data?.detail || error.message));
        }
    };

    const handleReplacementShortcut = async (parent) => {
        if (parent.replacements_remaining <= 0) {
            alert(`Hợp đồng đã hết lần đổi (Đã dùng ${parent.replacement_count}/${parent.max_replacements} lần).`);
            return;
        }
        if (parent.days_remaining <= 0) {
            alert("Hợp đồng đã quá hạn hiệu lực, không thể đổi.");
            return;
        }

        setEditingId(null);
        setFormData({
            ...formData,
            code: `${parent.code}-D${(parent.replacement_count || 0) + 1}`,
            name: `Đổi: ${parent.name}`,
            sub_type: 'REPLACEMENT',
            parent_contract_id: parent.id,
            customer_id: parent.customer_id || '',
            laborer_id: '', // Reset laborer for replacement
            value: parent.value,
            category: parent.category,
            duration: parent.duration,
            contract_date: parent.contract_date ? parent.contract_date.split('T')[0] : '',
            start_date: new Date().toISOString().split('T')[0],
            replacement_count: (parent.replacement_count || 0) + 1
        });
        setShowModal(true);
    };

    const handleRetentionShortcut = async (parent) => {
        if (parent.days_remaining <= 0) {
            alert("Hợp đồng đã quá hạn hiệu lực, không thể bảo lưu.");
            return;
        }

        setEditingId(null);
        setFormData({
            ...formData,
            code: `${parent.code}-BL`,
            name: `Bảo lưu: ${parent.name}`,
            sub_type: 'RETENTION',
            parent_contract_id: parent.id,
            customer_id: parent.customer_id || '',
            laborer_id: parent.laborer_id || '',
            value: 0,
            category: parent.category,
            duration: parent.duration,
            contract_date: parent.contract_date ? parent.contract_date.split('T')[0] : '',
            start_date: new Date().toISOString().split('T')[0]
        });
        setShowModal(true);
    };

    const handleEdit = (contract) => {
        setEditingId(contract.id);
        setFormData({
            code: contract.code,
            name: contract.name,
            type: contract.type,
            laborer_id: contract.laborer_id || '',
            customer_id: contract.customer_id || '',
            start_date: contract.start_date ? new Date(contract.start_date).toISOString().split('T')[0] : '',
            end_date: contract.end_date ? new Date(contract.end_date).toISOString().split('T')[0] : '',
            value: contract.value,
            terms: contract.terms || '',
            status: contract.status,
            contract_date: contract.contract_date ? new Date(contract.contract_date).toISOString().split('T')[0] : '',
            sub_type: contract.sub_type || 'NEW',
            category: contract.category || '',
            duration: contract.duration || '',
            parent_contract_id: contract.parent_contract_id || null,
            replacement_count: contract.replacement_count || 0
        });
        setShowModal(true);
    };

    const handleDelete = async (id) => {
        if (window.confirm("Bạn chắc chắn muốn xóa hợp đồng này?")) {
            try {
                await client.delete(`/contracts/${id}`);
                fetchContracts();
            } catch (error) {
                alert("Lỗi khi xóa");
            }
        }
    };

    const handlePayment = async (e) => {
        e.preventDefault();
        try {
            const amount = parseFloat(paymentFormData.amount);
            if (isNaN(amount) || amount <= 0) {
                alert("Số tiền không hợp lệ");
                return;
            }

            await client.post('/transactions/', {
                contract_id: selectedContractForPayment.id,
                customer_id: selectedContractForPayment.customer_id,
                amount: amount,
                description: paymentFormData.description || `Thanh toán trực tiếp cho hợp đồng ${selectedContractForPayment.code}`,
                transaction_date: new Date().toISOString()
            });

            setShowPaymentModal(false);
            setPaymentFormData({ amount: '', description: '' });
            fetchContracts();
            alert("Đã ghi nhận thanh toán thành công!");
        } catch (error) {
            console.error("Payment recording failed", error);
            alert("Lỗi khi ghi nhận thanh toán: " + (error.response?.data?.detail || error.message));
        }
    };

    const resetForm = () => {
        setFormData({
            code: '',
            name: '',
            type: activeTab,
            laborer_id: '',
            customer_id: '',
            start_date: '',
            end_date: '',
            value: '',
            terms: '',
            status: 'ACTIVE',
            contract_date: '',
            sub_type: 'NEW',
            category: '',
            duration: '',
            parent_contract_id: null,
            replacement_count: 0
        });
        setSelectedFile(null);
        setEditingId(null);
    };

    const handleExport = async () => {
        setIsExporting(true);
        try {
            const response = await client.get('/contracts/export', {
                params: { type: activeTab },
                responseType: 'blob'
            });
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `hop_dong_${activeTab.toLowerCase()}.xlsx`);
            document.body.appendChild(link);
            link.click();
            link.remove();
        } catch (error) {
            console.error("Export failed:", error);
            alert("Lỗi khi xuất file Excel");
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
            const { data } = await client.post('/contracts/import', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            alert(data.message);
            fetchContracts();
        } catch (error) {
            console.error("Import failed:", error);
            alert("Lỗi khi nhập file Excel: " + (error.response?.data?.detail || error.message));
        } finally {
            setIsImporting(false);
            e.target.value = ''; // Reset input
        }
    };

    const handleQuickPayment = (c) => {
        setSelectedContractForPayment(c);
        setPaymentFormData({ amount: c.remaining_balance, description: '' });
        setShowPaymentModal(true);
    };

    const filteredContracts = contracts; // Server-side filtered

    const getStatusColor = (status) => {
        switch (status) {
            case 'ACTIVE': return 'bg-green-100 text-green-700';
            case 'COMPLETED': return 'bg-blue-100 text-blue-700';
            case 'CANCELLED': return 'bg-red-100 text-red-700';
            default: return 'bg-gray-100 text-gray-600';
        }
    };

    return (
        <div className="p-6 max-w-[1600px] mx-auto pb-24 font-sans">
            {/* Header Section */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Quản lý Hợp đồng</h1>
                    <p className="text-gray-500 mt-1 font-medium text-sm flex items-center">
                        <FileText size={16} className="text-primary mr-1.5" />
                        Quản lý và lưu trữ hệ thống hợp đồng điện tử.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        onClick={handleExport}
                        disabled={isExporting}
                        className={`p-2.5 rounded-lg border flex items-center gap-2 transition-all ${isExporting ? 'bg-gray-100 text-gray-400' : 'bg-white border-emerald-200 text-emerald-600 hover:bg-emerald-50'}`}
                        title="Xuất Excel"
                    >
                        {isExporting ? <Loader2 size={18} className="animate-spin" /> : <FileSpreadsheet size={18} />}
                        <span className="hidden sm:inline text-xs font-bold uppercase">Xuất</span>
                    </button>

                    {isAdmin && (
                        <>
                            <input
                                type="file"
                                id="excel-import-contracts"
                                className="hidden"
                                accept=".xlsx, .xls"
                                onChange={handleImport}
                            />
                            <button
                                onClick={() => document.getElementById('excel-import-contracts').click()}
                                disabled={isImporting}
                                className={`p-2.5 rounded-lg border flex items-center gap-2 transition-all ${isImporting ? 'bg-gray-100 text-gray-400' : 'bg-white border-blue-200 text-blue-600 hover:bg-blue-50'}`}
                                title="Nhập Excel"
                            >
                                {isImporting ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />}
                                <span className="hidden sm:inline text-xs font-bold uppercase">Nhập</span>
                            </button>
                        </>
                    )}

                    <button
                        onClick={() => { resetForm(); setShowModal(true); }}
                        className="bg-primary hover:bg-primary-dark text-white px-5 py-2.5 rounded-lg flex items-center space-x-2 transition-all font-bold text-sm shadow-sm"
                    >
                        <Plus size={18} />
                        <span>TẠO HỢP ĐỒNG</span>
                    </button>
                </div>
            </div>

            {/* Tabs & Search Row */}
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-6">
                <div className="flex gap-2 bg-white p-1 rounded-xl border border-gray-200 w-fit shadow-sm">
                    <button
                        onClick={() => { setActiveTab('CUSTOMER'); setCurrentPage(1); }}
                        className={`px-6 py-2 rounded-lg font-bold text-xs uppercase tracking-wider transition-all ${activeTab === 'CUSTOMER' ? 'bg-primary text-white shadow-sm' : 'text-gray-500 hover:bg-gray-50'}`}
                    >
                        Hợp đồng Khách hàng
                    </button>
                    <button
                        onClick={() => { setActiveTab('LABORER'); setCurrentPage(1); }}
                        className={`px-6 py-2 rounded-lg font-bold text-xs uppercase tracking-wider transition-all ${activeTab === 'LABORER' ? 'bg-primary text-white shadow-sm' : 'text-gray-500 hover:bg-gray-50'}`}
                    >
                        Hợp đồng Lao động
                    </button>
                </div>

                <div className="relative w-full lg:max-w-md">
                    <Search className="absolute left-3.5 top-1/2 -track-y-1/2 -translate-y-1/2 text-gray-400" size={18} />
                    <input
                        type="text"
                        placeholder="Tìm kiếm mã hoặc tên hợp đồng..."
                        className="w-full pl-11 pr-4 py-2.5 bg-white border border-gray-300 focus:border-primary rounded-lg outline-none font-bold text-sm shadow-sm transition-all"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>

                {isAdmin && (
                    <select
                        value={selectedCreator}
                        onChange={(e) => { setSelectedCreator(e.target.value); setCurrentPage(1); }}
                        className="bg-white border border-gray-200 rounded-lg py-2.5 px-4 text-sm font-bold focus:outline-none focus:border-primary transition-all cursor-pointer shadow-sm"
                    >
                        <option value="">Tất cả người tạo</option>
                        {users.map(u => (
                            <option key={u.id} value={u.id}>{u.full_name}</option>
                        ))}
                    </select>
                )}
            </div>

            {/* Category & Duration Filter Row */}
            <div className="flex flex-wrap items-center gap-4 mb-6">
                <div className="flex gap-1 bg-white p-1 rounded-xl border border-gray-200 overflow-x-auto shadow-sm no-scrollbar">
                    {[
                        { id: 'ALL', label: 'Tất cả loại' },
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
                        { id: 'ALL', label: 'Mọi thời hạn' },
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

            {/* Table Section */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden min-h-[400px]">
                {loading ? (
                    <div className="flex items-center justify-center h-64">
                        <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin"></div>
                    </div>
                ) : filteredContracts.length === 0 ? (
                    <div className="flex flex-col items-center justify-center p-20 text-center">
                        <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                            <FileText size={32} className="text-gray-300" />
                        </div>
                        <h3 className="text-gray-800 font-bold">Chưa có hợp đồng nào</h3>
                        <p className="text-gray-500 text-sm mt-1">Hệ thống chưa ghi nhận dữ liệu hợp đồng trong mục này.</p>
                    </div>
                ) : (
                    <table className="w-full text-left">
                        <thead className="bg-gray-50 text-gray-400 font-bold text-[10px] uppercase tracking-wider border-b border-gray-200">
                            <tr>
                                <th className="px-6 py-4">Hợp đồng</th>
                                <th className="px-6 py-4">Ngày ký</th>
                                <th className="px-6 py-4">{activeTab === 'CUSTOMER' ? 'Đối tác Khách hàng' : 'Nhân sự thực hiện'}</th>
                                <th className="px-6 py-4 text-right">Giá trị HĐ</th>
                                <th className="px-6 py-4 text-right text-emerald-600">Đã thanh toán</th>
                                <th className="px-6 py-4">Sơ đồ/Phí</th>
                                <th className="px-6 py-4">Hiệu lực</th>
                                <th className="px-6 py-4">Người tạo</th>
                                <th className="px-6 py-4 text-right">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-sm">
                            {filteredContracts.map(c => (
                                <tr key={c.id} className="hover:bg-gray-50/50 transition-all group">
                                    <td className="px-6 py-4">
                                        <div className="font-bold text-gray-900 mb-0.5">{c.name}</div>
                                        <div className="flex items-center gap-2">
                                            <span className="text-[10px] font-bold text-primary bg-primary/5 px-1.5 py-0.5 rounded border border-primary/10">{c.code}</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="font-bold text-gray-700">
                                            {c.contract_date
                                                ? new Date(c.contract_date).toLocaleDateString('vi-VN')
                                                : new Date(c.created_at).toLocaleDateString('vi-VN')
                                            }
                                        </div>
                                        <div className="text-[10px] text-gray-400 font-medium">
                                            HĐ: {new Date(c.start_date).toLocaleDateString('vi-VN')}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div
                                            onClick={() => {
                                                if (activeTab === 'CUSTOMER' && c.customer_id) navigate(`/customers/${encodeId(c.customer_id)}`);
                                                if (activeTab === 'LABORER' && c.laborer_id) navigate(`/laborers/${encodeId(c.laborer_id)}`);
                                            }}
                                            className="flex items-center gap-2 font-bold text-gray-700 cursor-pointer hover:text-primary transition-colors"
                                        >
                                            {activeTab === 'CUSTOMER' ? <User size={14} className="text-gray-400" /> : <Briefcase size={14} className="text-gray-400" />}
                                            <span className="truncate max-w-[150px]">
                                                {activeTab === 'CUSTOMER'
                                                    ? (c.customer_name || 'Hệ thống')
                                                    : (c.laborer_name || 'Hệ thống')
                                                }
                                            </span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-right font-bold text-gray-900">
                                        {c.value?.toLocaleString()} <span className="text-[10px] text-gray-400 font-medium">VNĐ</span>
                                    </td>
                                    <td className="px-6 py-4 text-right font-bold text-emerald-600">
                                        {c.total_paid?.toLocaleString()} <span className="text-[10px] opacity-70 font-medium">VNĐ</span>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <div className={`font-bold ${c.remaining_balance > 0 ? 'text-red-500' : 'text-gray-300'}`}>
                                            {c.remaining_balance?.toLocaleString()} <span className="text-[10px] opacity-70 font-medium">VNĐ</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex flex-col gap-1.5">
                                            <div className="flex items-center gap-2">
                                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${getStatusColor(c.status)}`}>
                                                    {c.status === 'ACTIVE' ? 'Đang chạy' : c.status === 'COMPLETED' ? 'Hoàn thành' : 'Đã hủy'}
                                                </span>
                                                {c.remaining_balance > 0 && (
                                                    <span className="text-[9px] font-bold text-red-500 bg-red-50 px-1 rounded border border-red-100 uppercase">Nợ</span>
                                                )}
                                            </div>
                                            <div className="text-[10px] font-bold text-gray-500">
                                                C: {c.remaining_balance?.toLocaleString()} đ
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-2">
                                                <Calendar size={12} className="text-gray-400" />
                                                <span className={`text-[11px] font-bold ${c.days_remaining <= 5 ? 'text-red-500 animate-pulse' : 'text-primary'}`}>
                                                    {c.days_remaining} ngày
                                                </span>
                                            </div>
                                            {c.sub_type === 'NEW' && c.max_replacements > 0 && (
                                                <div className="flex items-center gap-2">
                                                    <History size={12} className="text-gray-400" />
                                                    <span className="text-[10px] font-bold text-gray-600">
                                                        Đổi: {c.replacement_count}/{c.max_replacements}
                                                    </span>
                                                </div>
                                            )}
                                            {c.sub_type === 'REPLACEMENT' && (
                                                <div className="text-[10px] font-bold text-amber-600 bg-amber-50 px-1 rounded border border-amber-100 w-fit">
                                                    HĐ Đổi
                                                </div>
                                            )}
                                            {c.sub_type === 'RETENTION' && (
                                                <div className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-1 rounded border border-indigo-100 w-fit">
                                                    Bảo lưu
                                                </div>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="text-[10px] font-bold text-gray-500 uppercase tracking-tighter">
                                            {c.creator_name || 'Hệ thống'}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex justify-end gap-1.5">
                                            {c.file_path && (
                                                <button onClick={() => window.open(getAbsoluteUrl(c.file_path), '_blank')} className="p-2 text-gray-400 hover:text-blue-500 transition-all" title="Xem đính kèm">
                                                    <Eye size={16} />
                                                </button>
                                            )}

                                            <button
                                                onClick={() => handleOpenTemplateModal(c)}
                                                className="p-2 text-gray-400 hover:text-indigo-500 transition-all"
                                                title="Xuất văn bản (Word)"
                                            >
                                                <FileText size={16} />
                                            </button>

                                            {(user?.role === 'SUPER_ADMIN' || c.created_by === user?.id) && (
                                                <>
                                                    {c.status === 'ACTIVE' && c.sub_type === 'NEW' && (
                                                        <>
                                                            <button
                                                                onClick={() => handleReplacementShortcut(c)}
                                                                className="p-2 text-gray-400 hover:text-primary transition-all"
                                                                title="Đổi lao động"
                                                            >
                                                                <UserPlus size={16} />
                                                            </button>
                                                            <button
                                                                onClick={() => handleRetentionShortcut(c)}
                                                                className="p-2 text-gray-400 hover:text-indigo-500 transition-all"
                                                                title="Bảo lưu hợp đồng"
                                                            >
                                                                <Archive size={16} />
                                                            </button>
                                                        </>
                                                    )}
                                                    <button onClick={() => handleQuickPayment(c)} className="p-2 text-gray-400 hover:text-emerald-500 transition-all" title="Ghi nhận thanh toán">
                                                        <CreditCard size={16} />
                                                    </button>
                                                    <button onClick={() => handleEdit(c)} className="p-2 text-gray-400 hover:text-amber-500 transition-all" title="Chỉnh sửa">
                                                        <Edit size={16} />
                                                    </button>
                                                    <button onClick={() => handleDelete(c.id)} className="p-2 text-gray-400 hover:text-red-500 transition-all" title="Xóa">
                                                        <Trash2 size={16} />
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}

                {/* Pagination UI */}
                {!loading && contracts.length > 0 && (
                    <div className="bg-white px-6 py-4 border-t border-gray-100 flex items-center justify-between">
                        <div className="text-xs font-bold text-gray-400 uppercase tracking-widest leading-none">
                            Hiển thị {Math.min(contracts.length, PAGE_SIZE)} / {totalContracts} hợp đồng
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                disabled={currentPage === 1}
                                onClick={() => setCurrentPage(prev => prev - 1)}
                                className={`p-2 rounded-lg transition-all ${currentPage === 1 ? 'text-gray-200 cursor-not-allowed' : 'text-gray-500 hover:bg-gray-100 hover:text-primary'}`}
                            >
                                <ChevronLeft size={18} />
                            </button>
                            {[...Array(Math.ceil(totalContracts / PAGE_SIZE))].map((_, i) => (
                                <button
                                    key={i}
                                    onClick={() => setCurrentPage(i + 1)}
                                    className={`w-8 h-8 rounded-lg text-xs font-bold transition-all ${currentPage === i + 1 ? 'bg-primary text-white shadow-md shadow-primary/20' : 'text-gray-500 hover:bg-gray-50'}`}
                                >
                                    {i + 1}
                                </button>
                            ))}
                            <button
                                disabled={currentPage === Math.ceil(totalContracts / PAGE_SIZE)}
                                onClick={() => setCurrentPage(prev => prev + 1)}
                                className={`p-2 rounded-lg transition-all ${currentPage === Math.ceil(totalContracts / PAGE_SIZE) ? 'text-gray-200 cursor-not-allowed' : 'text-gray-500 hover:bg-gray-100 hover:text-primary'}`}
                            >
                                <ChevronRight size={18} />
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Main Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4" onClick={() => setShowModal(false)}>
                    <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full p-8 overflow-y-auto max-h-[90vh] relative animate-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-4 mb-8">
                            <div className="w-12 h-12 bg-primary/10 text-primary rounded-xl flex items-center justify-center border border-primary/20">
                                <FileText size={24} />
                            </div>
                            <div>
                                <h2 className="text-2xl font-bold text-gray-900 tracking-tight">{editingId ? 'Cập nhật Hợp đồng' : 'Soạn thảo Hợp đồng mới'}</h2>
                                <p className="text-gray-500 text-xs font-medium">Hợp đồng cho {activeTab === 'CUSTOMER' ? 'Khách hàng' : 'Người lao động'}</p>
                            </div>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Mã hợp đồng</label>
                                    <input
                                        required
                                        className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 font-bold outline-none transition-all placeholder:font-normal"
                                        value={formData.code}
                                        onChange={e => setFormData({ ...formData, code: e.target.value })}
                                        placeholder="VD: HD-2024-001"
                                    />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Tên hợp đồng (Tự động)</label>
                                    <input
                                        readOnly
                                        disabled
                                        className="w-full bg-gray-100 border border-gray-300 rounded-lg p-3 font-bold text-gray-500 outline-none"
                                        value={formData.name}
                                    />
                                </div>
                            </div>

                            {/* Sub-Type Selection */}
                            <div className="mb-6">
                                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-3">Loại hợp đồng</label>
                                <div className="grid grid-cols-3 gap-2">
                                    <button
                                        type="button"
                                        disabled={!!editingId}
                                        onClick={() => setFormData({ ...formData, sub_type: 'NEW', parent_contract_id: null })}
                                        className={`py-3 px-4 rounded-lg font-bold text-sm transition-all ${formData.sub_type === 'NEW' ? 'bg-primary text-white shadow-md' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'} ${editingId ? 'opacity-70 cursor-not-allowed' : ''}`}
                                    >
                                        Hợp đồng mới
                                    </button>
                                    <button
                                        type="button"
                                        disabled={!!editingId}
                                        onClick={() => setFormData({ ...formData, sub_type: 'REPLACEMENT' })}
                                        className={`py-3 px-4 rounded-lg font-bold text-sm transition-all ${formData.sub_type === 'REPLACEMENT' ? 'bg-primary text-white shadow-md' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'} ${editingId ? 'opacity-70 cursor-not-allowed' : ''}`}
                                    >
                                        Hợp đồng đổi
                                    </button>
                                    <button
                                        type="button"
                                        disabled={!!editingId}
                                        onClick={() => setFormData({ ...formData, sub_type: 'RETENTION' })}
                                        className={`py-3 px-4 rounded-lg font-bold text-sm transition-all ${formData.sub_type === 'RETENTION' ? 'bg-primary text-white shadow-md' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'} ${editingId ? 'opacity-70 cursor-not-allowed' : ''}`}
                                    >
                                        Hợp đồng bảo lưu
                                    </button>
                                </div>
                            </div>

                            {/* Category Selection - Only for NEW contracts */}
                            {formData.sub_type === 'NEW' && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Phân loại hợp đồng</label>
                                        <select
                                            required
                                            value={formData.category}
                                            onChange={e => setFormData({ ...formData, category: e.target.value })}
                                            className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 font-bold outline-none appearance-none cursor-pointer"
                                        >
                                            <option value="">-- Chọn phân loại --</option>
                                            <option value="THREE_PARTY">Hợp đồng 3 bên</option>
                                            <option value="BILINGUAL">Hợp đồng song ngữ</option>
                                            <option value="REGULAR">Hợp đồng thường xuyên</option>
                                            <option value="TWO_PARTY">Hợp đồng 2 bên</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Thời hạn hợp đồng</label>
                                        <select
                                            required
                                            value={formData.duration}
                                            onChange={e => setFormData({ ...formData, duration: e.target.value })}
                                            className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 font-bold outline-none appearance-none cursor-pointer"
                                        >
                                            <option value="">-- Chọn thời hạn --</option>
                                            <option value="THIRTY_DAYS">30 ngày (Đổi được 2 người)</option>
                                            <option value="FORTY_FIVE_DAYS">45 ngày (Đổi được 3 người)</option>
                                            <option value="NINETY_DAYS">90 ngày (Đổi được 4 người)</option>
                                        </select>
                                    </div>
                                </div>
                            )}

                            {/* Parent Contract Selection - For REPLACEMENT or RETENTION */}
                            {(formData.sub_type === 'REPLACEMENT' || formData.sub_type === 'RETENTION') && (
                                <div className="mb-6">
                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                                        Chọn hợp đồng gốc {formData.sub_type === 'REPLACEMENT' ? '(để đổi)' : '(để bảo lưu)'}
                                    </label>
                                    <SearchableSelect
                                        required
                                        placeholder="-- Chọn hợp đồng gốc --"
                                        value={formData.parent_contract_id}
                                        onChange={e => {
                                            const parentId = parseInt(e.target.value);
                                            const parent = availableContracts.find(c => c.id === parentId);
                                            const nextTurn = parent ? (parent.replacement_count || 0) + 1 : 0;
                                            setFormData({
                                                ...formData,
                                                parent_contract_id: parentId,
                                                customer_id: parent?.customer_id || formData.customer_id,
                                                laborer_id: parent?.laborer_id || formData.laborer_id,
                                                replacement_count: formData.sub_type === 'REPLACEMENT' ? nextTurn : 0,
                                                code: (formData.sub_type === 'REPLACEMENT' && parent) ? `${parent.code}-D${nextTurn}` : formData.code
                                            });
                                        }}
                                        options={availableContracts.map(c => ({
                                            value: c.id,
                                            label: `${c.code} - ${c.name}`,
                                            subLabel: formData.sub_type === 'REPLACEMENT'
                                                ? `Còn ${c.replacements_remaining} lần đổi, ${c.days_remaining} ngày`
                                                : `Còn ${c.days_remaining} ngày`,
                                            disabled: formData.sub_type === 'REPLACEMENT' && !c.can_replace
                                        }))}
                                    />
                                    {formData.parent_contract_id && (() => {
                                        const parent = availableContracts.find(c => c.id === formData.parent_contract_id);
                                        if (!parent) return null;

                                        const maxReps = parent.max_replacements || 0;
                                        const options = [];
                                        for (let i = 1; i <= maxReps; i++) {
                                            options.push(i);
                                        }

                                        return (
                                            <>
                                                <div className="mt-4">
                                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Chọn lượt đổi thứ mấy</label>
                                                    <select
                                                        required
                                                        value={formData.replacement_count}
                                                        onChange={e => {
                                                            const turn = parseInt(e.target.value);
                                                            const parent = availableContracts.find(c => c.id === formData.parent_contract_id);
                                                            const newCode = parent ? `${parent.code}-D${turn}` : formData.code;
                                                            setFormData({ ...formData, replacement_count: turn, code: newCode });
                                                        }}
                                                        className="w-full bg-blue-50 border border-blue-200 focus:border-primary rounded-lg p-3 font-bold outline-none"
                                                    >
                                                        <option value="0">-- Chọn lượt đổi --</option>
                                                        {options.map(opt => (
                                                            <option key={opt} value={opt}>Lượt đổi lần thứ {opt}</option>
                                                        ))}
                                                    </select>
                                                    <p className="mt-1 text-[10px] text-blue-600 font-medium italic">
                                                        * Lượt 1 sẽ còn 1 người, lượt cuối sẽ còn 0 người dự phòng.
                                                    </p>
                                                </div>

                                                <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                                                    <div className="text-xs font-bold text-blue-900 mb-2">Thông tin hợp đồng gốc:</div>
                                                    <div className="grid grid-cols-2 gap-2 text-xs">
                                                        <div><span className="text-gray-500">Khách hàng:</span> <span className="font-bold">{parent.customer_name}</span></div>
                                                        <div><span className="text-gray-500">SĐT KH:</span> <span className="font-bold">{parent.customer_phone}</span></div>
                                                        <div><span className="text-gray-500">Lao động:</span> <span className="font-bold">{parent.laborer_name || 'Chưa gán'}</span></div>
                                                        <div><span className="text-gray-500">SĐT LĐ:</span> <span className="font-bold">{parent.laborer_phone || 'N/A'}</span></div>
                                                    </div>
                                                </div>
                                            </>
                                        );
                                    })()}
                                </div>
                            )}

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Ngày ký kết (Để trống lấy ngày hiện tại)</label>
                                    <input
                                        type="date"
                                        className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 font-bold outline-none transition-all"
                                        value={formData.contract_date ? formData.contract_date.split('T')[0] : ''}
                                        onChange={e => setFormData({ ...formData, contract_date: e.target.value })}
                                    />
                                </div>
                                <div className="hidden">
                                    <input
                                        type="date"
                                        value={formData.start_date}
                                        onChange={e => setFormData({ ...formData, start_date: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                                        {formData.type === 'CUSTOMER' ? 'Khách hàng đối tác' : 'Nhân sự thực hiện'}
                                    </label>
                                    <SearchableSelect
                                        required
                                        placeholder="-- Lựa chọn đối tượng --"
                                        value={formData.type === 'CUSTOMER' ? formData.customer_id : formData.laborer_id}
                                        onChange={e => setFormData({
                                            ...formData,
                                            [formData.type === 'CUSTOMER' ? 'customer_id' : 'laborer_id']: e.target.value
                                        })}
                                        options={formData.type === 'CUSTOMER' ? (
                                            customers.map(c => ({ value: c.id, label: c.name, subLabel: c.phone }))
                                        ) : (
                                            laborers
                                                .filter(l => l.status === 'AVAILABLE' || (editingId && l.id === parseInt(formData.laborer_id)))
                                                .map(l => ({ value: l.id, label: l.name, subLabel: l.phone }))
                                        )}
                                    />
                                </div>

                                {formData.type === 'CUSTOMER' && (
                                    <div>
                                        <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Gán Nhân sự thực hiện (Tùy chọn)</label>
                                        <SearchableSelect
                                            placeholder="-- Không chọn --"
                                            value={formData.laborer_id}
                                            onChange={e => setFormData({ ...formData, laborer_id: e.target.value })}
                                            options={laborers
                                                .filter(l => l.status === 'AVAILABLE' || (editingId && l.id === parseInt(formData.laborer_id)))
                                                .map(l => ({ value: l.id, label: l.name, subLabel: `${l.skills || 'Không có kỹ năng'} - ${l.phone}` }))
                                            }
                                        />
                                    </div>
                                )}
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="hidden">
                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Ngày bắt đầu</label>
                                    <input
                                        type="date"
                                        required
                                        className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 font-bold outline-none transition-all"
                                        value={formData.start_date}
                                        onChange={e => setFormData({ ...formData, start_date: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Ngày kết thúc (Dự tính)</label>
                                    <input
                                        type="date"
                                        readOnly
                                        className="w-full bg-gray-50 border border-gray-200 focus:border-primary rounded-lg p-3 font-bold outline-none transition-all text-gray-500"
                                        value={formData.end_date}
                                        onChange={e => setFormData({ ...formData, end_date: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Giá trị hợp đồng (VNĐ)</label>
                                    <div className="relative">
                                        <input
                                            type="text"
                                            required
                                            className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 pl-10 font-bold text-lg text-primary outline-none transition-all"
                                            value={formData.value ? formData.value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".") : ''}
                                            onChange={e => {
                                                const rawValue = e.target.value.replace(/\D/g, '');
                                                setFormData({ ...formData, value: rawValue });
                                            }}
                                            placeholder="0"
                                        />
                                        <div className="absolute left-3.5 top-1/2 -track-y-1/2 -translate-y-1/2 text-gray-400 font-bold">₫</div>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Trạng thái hiện tại</label>
                                    <select
                                        className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 font-bold outline-none appearance-none cursor-pointer"
                                        value={formData.status}
                                        onChange={e => setFormData({ ...formData, status: e.target.value })}
                                    >
                                        <option value="ACTIVE">Đang thực hiện</option>
                                        <option value="COMPLETED">Đã hoàn thành</option>
                                        <option value="CANCELLED">Đã hủy bỏ</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Ghi chú / Điều khoản bổ sung</label>
                                <textarea
                                    className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 font-medium outline-none transition-all h-24 resize-none"
                                    value={formData.terms}
                                    onChange={e => setFormData({ ...formData, terms: e.target.value })}
                                    placeholder="Nhập ghi chú hoặc các điều khoản đặc biệt của hợp đồng..."
                                />
                            </div>

                            {/* PDF Attachment Section Removed per user request */}

                            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                                <button type="button" onClick={() => setShowModal(false)} className="px-5 py-2 text-xs font-bold uppercase tracking-wider text-gray-400 hover:text-gray-900 transition-colors">Đóng</button>
                                <button type="submit" className="bg-primary hover:bg-primary-dark text-white px-8 py-2.5 rounded-lg font-bold text-xs uppercase tracking-wider shadow-md transition-all">
                                    Xác nhận Lưu
                                </button>
                            </div>
                        </form>
                    </div>
                </div >
            )}

            {/* Payment Recording Modal */}
            {
                showPaymentModal && (
                    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[110] p-4" onClick={() => setShowPaymentModal(false)}>
                        <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-8 relative animate-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
                            <div className="flex items-center gap-4 mb-6">
                                <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-xl flex items-center justify-center">
                                    <DollarSign size={24} />
                                </div>
                                <div>
                                    <h2 className="text-xl font-bold text-gray-900 tracking-tight">Ghi nhận Thu tiền</h2>
                                    <p className="text-xs font-bold text-gray-400">Hợp đồng: {selectedContractForPayment?.code}</p>
                                </div>
                            </div>

                            <form onSubmit={handlePayment} className="space-y-6">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Số tiền thực thu (VNĐ)</label>
                                    <div className="relative">
                                        <input
                                            type="text"
                                            required
                                            className="w-full bg-white border border-gray-300 focus:border-emerald-500 rounded-lg p-3 pl-10 font-bold text-xl text-emerald-600 outline-none transition-all"
                                            value={paymentFormData.amount ? paymentFormData.amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".") : ''}
                                            onChange={e => {
                                                const rawValue = e.target.value.replace(/\D/g, '');
                                                setPaymentFormData({ ...paymentFormData, amount: rawValue });
                                            }}
                                            placeholder="0"
                                        />
                                        <div className="absolute left-3.5 top-1/2 -track-y-1/2 -translate-y-1/2 text-gray-400 font-bold">₫</div>
                                    </div>
                                    <div className="flex justify-between items-center mt-2 px-1">
                                        <span className="text-[10px] font-bold text-gray-400 uppercase">Còn lại phải thu:</span>
                                        <span className="text-xs font-bold text-red-500">{selectedContractForPayment?.remaining_balance?.toLocaleString()} đ</span>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Ghi chú giao dịch</label>
                                    <textarea
                                        className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 font-medium text-sm outline-none transition-all resize-none"
                                        rows={3}
                                        value={paymentFormData.description}
                                        onChange={e => setPaymentFormData({ ...paymentFormData, description: e.target.value })}
                                        placeholder="VD: Thu tiền đợt 1, khách trả tiền mặt..."
                                    />
                                </div>

                                <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                                    <button type="button" onClick={() => setShowPaymentModal(false)} className="px-5 py-2 text-xs font-bold uppercase tracking-wider text-gray-400 hover:text-gray-900 transition-colors">Hủy bở</button>
                                    <button type="submit" className="bg-emerald-500 hover:bg-emerald-600 text-white px-8 py-2.5 rounded-lg font-bold text-xs uppercase tracking-wider shadow-md transition-all">
                                        Xác nhận Thu
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )
            }
            {/* TEMPLATE SELECTION MODAL */}
            {
                showTemplateModal && (
                    <div className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                        <div className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in duration-200">
                            <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                                <h3 className="font-bold text-gray-900">Chọn Mẫu Hợp Đồng</h3>
                                <button onClick={() => setShowTemplateModal(false)} className="text-gray-400 hover:text-gray-600">
                                    <XCircle size={20} />
                                </button>
                            </div>
                            <div className="p-6">
                                {templates.length > 0 ? (
                                    <div className="space-y-4">
                                        <div>
                                            <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Mẫu có sẵn</label>
                                            <select
                                                value={selectedTemplate || ''}
                                                onChange={(e) => setSelectedTemplate(e.target.value)}
                                                className="w-full p-2 border border-gray-300 rounded-lg text-sm font-medium focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                            >
                                                <option value="">-- Chọn mẫu --</option>
                                                {templates
                                                    .filter(t => !selectedContractForTemplate?.category || t.category === selectedContractForTemplate.category)
                                                    .map(t => (
                                                        <option key={t.id} value={t.id}>{t.name}</option>
                                                    ))}
                                            </select>
                                        </div>
                                        <div className="bg-blue-50 p-3 rounded text-xs text-blue-800">
                                            Xuất hợp đồng: <b>{selectedContractForTemplate?.code}</b>
                                        </div>
                                        <button
                                            onClick={handleGenerateContract}
                                            disabled={generating}
                                            className="w-full py-2.5 bg-primary text-white rounded-lg font-bold text-sm hover:bg-primary-dark transition-all flex justify-center items-center gap-2 disabled:opacity-70"
                                        >
                                            {generating ? (
                                                <>
                                                    <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full"></div>
                                                    Đang xử lý...
                                                </>
                                            ) : (
                                                <>
                                                    <Settings size={16} />
                                                    Tạo & Tải Xuống
                                                </>
                                            )}
                                        </button>
                                    </div>
                                ) : (
                                    <div className="text-center py-4">
                                        <p className="text-gray-500 text-sm mb-4">Chưa có mẫu hợp đồng nào.</p>
                                        <a href="/templates" className="text-primary font-bold text-sm hover:underline">
                                            Quản lý mẫu
                                        </a>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )
            }
        </div >
    );
};

export default Contracts;
