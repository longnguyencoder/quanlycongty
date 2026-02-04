import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import client from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import {
    Plus,
    Edit2,
    Trash2,
    Search,
    Upload,
    LayoutGrid,
    List as ListIcon,
    Phone,
    User,
    MapPin,
    Star,
    Clock,
    CheckCircle,
    XCircle,
    MoreVertical,
    Heart,
    Shield,
    Eye,
    Tag,
    Briefcase,
    ChevronLeft,
    ChevronRight,
    X,
    Sliders,
    Filter,
    FileText,
    Calendar,
    Share2,
    Copy,
    Check,
    Download,
    FileSpreadsheet,
    Settings,
    Image as ImageIcon
} from 'lucide-react';
import { encodeId, decodeId } from '../utils/idHash';

// Categories will be fetched from API
const DEFAULT_CATEGORIES = [
    "Chăm bé", "Chăm người già", "Giúp việc nhà"
];

const Laborers = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { user: currentUser } = useAuth();
    const isAdmin = currentUser?.role === 'SUPER_ADMIN' || currentUser?.role === 'ADMIN';

    const [laborers, setLaborers] = useState([]);
    const [users, setUsers] = useState([]); // Added users state for manager selection
    const [total, setTotal] = useState(0);
    const [totalAvailable, setTotalAvailable] = useState(0);
    const [currentPage, setCurrentPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [categories, setCategories] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [debouncedSearchTerm, setDebouncedSearchTerm] = useState(''); // New state for debounced search
    const [activeCategory, setActiveCategory] = useState('');
    const [viewMode, setViewMode] = useState('list');
    const [showModal, setShowModal] = useState(false);
    const [showFilters, setShowFilters] = useState(false);
    const [editingLaborer, setEditingLaborer] = useState(null);
    const [selectedManager, setSelectedManager] = useState('');
    const [uploadingId, setUploadingId] = useState(null);
    const [laborerContracts, setLaborerContracts] = useState([]);
    const [isSubmitting, setIsSubmitting] = useState(false); // New state to prevent double submission

    const [selectedFile, setSelectedFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState(null);
    const [extraFiles, setExtraFiles] = useState([]);
    const [extraPreviews, setExtraPreviews] = useState([]);
    const [isSubmittingPhotos, setIsSubmittingPhotos] = useState(false);
    const [isExporting, setIsExporting] = useState(false);
    const [isImporting, setIsImporting] = useState(false);
    const [isBackingUpImages, setIsBackingUpImages] = useState(false);

    // Advanced Filters State
    const [filters, setFilters] = useState({
        minAge: '',
        maxAge: '',
        gender: '',
        minRate: '',
        maxRate: '',
        status: ''
    });

    const PAGE_SIZE = 6;

    const [formData, setFormData] = useState({
        name: '',
        birth_date: '',
        gender: 'Nữ',
        phone: '',
        address: '',
        skills: '',
        experience: '',
        daily_rate: '',
        relative_phone: '',
        description: '',
        categories: '',
        status: 'AVAILABLE',
        manager_id: '',
        id_card_number: '',
        id_card_date: '',
        id_card_place: '',
        hometown: ''
    });

    const statusMap = {
        'AVAILABLE': { label: 'Sẵn sàng', color: 'text-green-600 bg-green-50' },
        'WORKING': { label: 'Đang làm', color: 'text-blue-600 bg-blue-50' },
        'SCHEDULED': { label: 'Hẹn lên', color: 'text-amber-600 bg-amber-50' },
        'LEAVE': { label: 'Nghỉ phép', color: 'text-red-600 bg-red-50' },
        'UNKNOWN': { label: 'Không xác định', color: 'text-gray-500 bg-gray-100' }
    };

    // Effect for debouncing searchTerm
    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedSearchTerm(searchTerm);
        }, 300); // 300ms debounce

        return () => {
            clearTimeout(handler);
        };
    }, [searchTerm]);

    // Main effect for fetching laborers based on all filters and pagination
    const [copiedId, setCopiedId] = useState(null);

    const getAbsoluteUrl = (path) => {
        if (!path) return '';
        if (path.startsWith('http')) return path;
        return `${window.location.origin}${path.startsWith('/') ? '' : '/'}${path}`;
    };

    const handleCopySummary = (laborer) => {
        const genderLabel = laborer.gender === 'FEMALE' ? 'Nữ' : 'Nam';
        const formattedDate = laborer.birth_date ? new Date(laborer.birth_date).toISOString().replace('T', ' ').substring(0, 19) : 'Chưa cập nhật';
        const categoryList = laborer.categories && Array.isArray(laborer.categories)
            ? laborer.categories.map(c => c.name).join(', ')
            : (laborer.categories || 'Chưa phân loại');

        const summary = `
HỒ SƠ NHÂN SỰ: ${laborer.name.toUpperCase()}
---------------------------
- Ngày sinh/GT: ${formattedDate} (${genderLabel})
- Địa chỉ: ${laborer.address || laborer.hometown || 'Chưa cập nhật'}
- Lĩnh vực: ${categoryList}
- Trạng thái: ${laborer.status === 'AVAILABLE' ? 'Sẵn sàng' : 'Đang bận'}

Ghi chú kỹ năng:
${laborer.skills || laborer.description || 'Chưa có thông tin.'}
        `.trim();

        navigator.clipboard.writeText(summary);
        setCopiedId(laborer.id);
        setTimeout(() => setCopiedId(null), 2000);
    };

    const shareOnZalo = (laborer) => {
        const url = `${window.location.origin}/laborers/${encodeId(laborer.id)}`;
        if (url.includes('localhost') || url.includes('127.0.0.1')) {
            alert('Lưu ý: Tính năng chia sẻ Zalo trực tiếp yêu cầu website phải có tên miền thực tế (không hỗ trợ localhost). Bạn vui lòng dùng nút SAO CHÉP TÓM TẮT để gửi tin nhắn thủ công.');
            return;
        }
        window.open(`https://sp.zalo.me/share/base?url=${encodeURIComponent(url)}`, '_blank');
    };

    const shareOnFacebook = (laborer) => {
        const url = `${window.location.origin}/laborers/${encodeId(laborer.id)}`;
        window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`, '_blank');
    };

    // ...

    useEffect(() => {
        fetchLaborers();
        fetchCategories();
        if (isAdmin) fetchUsers();

        // Handle direct edit from query param if needed
        const params = new URLSearchParams(location.search);
        const editIdHash = params.get('edit');
        if (editIdHash) {
            const decodedId = decodeId(editIdHash);
            if (decodedId) {
                handleQuickEdit(decodedId);
            }
        }
    }, [currentPage, activeCategory, filters, debouncedSearchTerm, selectedManager, location.search]); // Added debouncedSearchTerm and selectedManager

    const fetchLaborers = async () => {
        setLoading(true);
        try {
            const offset = (currentPage - 1) * PAGE_SIZE;
            const params = {
                offset: offset,
                limit: PAGE_SIZE,
                search: debouncedSearchTerm || undefined,
                category: activeCategory || undefined,
                min_age: filters.minAge || undefined,
                max_age: filters.maxAge || undefined,
                gender: filters.gender || undefined,
                min_rate: filters.minRate || undefined,
                max_rate: filters.maxRate || undefined,
                status: filters.status || undefined,
                manager_id: selectedManager || undefined
            };
            const { data } = await client.get('/laborers/', { params });
            setLaborers(data.items);
            setTotal(data.total);
            setTotalAvailable(data.total_available);
        } catch (error) {
            console.error("Failed to fetch laborers", error);
        } finally {
            setLoading(false);
        }
    };

    const fetchCategories = async () => {
        try {
            const catRes = await client.get('/categories/');
            setCategories(catRes.data);
        } catch (error) {
            console.error("Failed to fetch categories", error);
        }
    };

    const fetchUsers = async () => {
        try {
            const usersRes = await client.get('/users/');
            setUsers(usersRes.data);
        } catch (error) {
            console.error("Failed to fetch users", error);
        }
    };

    const handleQuickEdit = async (id) => {
        try {
            const { data } = await client.get(`/laborers/${id}`);
            openEdit(data);
        } catch (error) {
            console.error("Failed to fetch laborer for edit", error);
            alert('Không tìm thấy hồ sơ để chỉnh sửa.');
            navigate(location.pathname, { replace: true }); // Clear the edit param
        }
    };

    const handleFilterChange = (e) => {
        const { name, value } = e.target;
        setFilters(prev => ({ ...prev, [name]: value }));
        setCurrentPage(1); // Reset to first page on filter change
    };

    const clearFilters = () => {
        setFilters({
            minAge: '',
            maxAge: '',
            gender: '',
            minRate: '',
            maxRate: '',
            status: ''
        });
        setCurrentPage(1);
    };


    const handleSubmit = async (e) => {
        e.preventDefault();
        if (isSubmitting) return; // Guard

        setIsSubmitting(true);
        try {
            // Sanitize data
            const submissionData = {
                ...formData,
                // Age is deprecated, kept for backend compat if needed, but we rely on birth_date now
                daily_rate: formData.daily_rate === '' ? 0 : parseFloat(formData.daily_rate),
                manager_id: formData.manager_id === '' ? null : parseInt(formData.manager_id)
            };

            let res;
            if (editingLaborer) {
                res = await client.put(`/laborers/${editingLaborer.id}`, submissionData);
            } else {
                res = await client.post('/laborers/', submissionData);
            }

            const laborerId = res.data.id;

            if (selectedFile) {
                try {
                    const uploadData = new FormData();
                    // Explicitly append filename to ensure backend treats it as a file correctly
                    uploadData.append('file', selectedFile, selectedFile.name);
                    await client.post(`/laborers/${laborerId}/upload-image`, uploadData, {
                        headers: { 'Content-Type': 'multipart/form-data' }
                    });
                } catch (err) {
                    console.error("Upload image failed", err);
                    alert("Tạo hồ sơ thành công nhưng lỗi khi tải ảnh đại diện: " + (err.response?.data?.detail || err.message));
                }
            }

            // 3. Upload Extra Photos
            if (extraFiles.length > 0) {
                try {
                    setIsSubmittingPhotos(true);
                    const extraData = new FormData();
                    extraFiles.forEach(file => {
                        extraData.append('files', file, file.name);
                    });

                    await client.post(`/laborers/${laborerId}/upload-photos`, extraData, {
                        headers: { 'Content-Type': 'multipart/form-data' }
                    });
                } catch (err) {
                    console.error("Upload extra photos failed", err);
                    alert("Lỗi khi tải ảnh bổ sung: " + (err.response?.data?.detail || err.message));
                }
            }

            setShowModal(false);
            setEditingLaborer(null);
            resetForm();
            setCurrentPage(1); // Reset to first page to see new entry
            fetchLaborers();
            navigate(location.pathname, { replace: true }); // Clear any edit param
        } catch (error) {
            console.error("Submit error:", error.response?.data);
            alert('Có lỗi xảy ra: ' + (error.response?.data?.detail?.[0]?.msg || error.response?.data?.detail || error.message));
        } finally {
            setIsSubmittingPhotos(false);
            setIsSubmitting(false); // Reset guard
        }
    };

    const resetForm = () => {
        setFormData({
            name: '',
            birth_date: '',
            gender: 'Nữ',
            phone: '',
            address: '',
            skills: '',
            experience: '',
            daily_rate: '',
            relative_phone: '',
            description: '',
            categories: '',
            status: 'AVAILABLE',
            manager_id: '',
            id_card_number: '',
            id_card_date: '',
            id_card_place: '',
            hometown: ''
        });
        setSelectedFile(null);
        setPreviewUrl(null);
        setExtraFiles([]);
        setExtraPreviews([]);
    };

    const handleDelete = async (id) => {
        if (window.confirm('Bạn có chắc chắn muốn xóa?')) {
            try {
                await client.delete(`/laborers/${id}`);
                fetchLaborers();
            } catch (error) {
                console.error("Delete error:", error);
                const errorMsg = error.response?.data?.detail || 'Lỗi khi xóa.';
                alert(errorMsg);
            }
        }
    };

    const handleExport = async () => {
        setIsExporting(true);
        try {
            const response = await client.get('/laborers/export', { responseType: 'blob' });
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', 'danh_sach_lao_dong.xlsx');
            document.body.appendChild(link);
            link.click();
            link.remove();
        } catch (error) {
            console.error("Export failed:", error);
            const detail = error.response?.data?.detail || error.message;
            alert("Lỗi khi xuất file Excel: " + detail);
        } finally {
            setIsExporting(false);
        }
    };

    const handleBackupImages = async () => {
        setIsBackingUpImages(true);
        try {
            const response = await client.get('/laborers/backup-images', { responseType: 'blob' });
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', 'sao_luu_hinh_anh_lao_dong.zip');
            document.body.appendChild(link);
            link.click();
            link.remove();
        } catch (error) {
            console.error("Backup images failed:", error);
            const detail = error.response?.data?.detail || error.message;
            alert("Lỗi khi sao lưu hình ảnh: " + detail);
        } finally {
            setIsBackingUpImages(false);
        }
    };

    const handleImport = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const formData = new FormData();
        formData.append('file', file);

        setIsImporting(true);
        try {
            const { data } = await client.post('/laborers/import', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            alert(data.message);
            fetchLaborers();
        } catch (error) {
            console.error("Import failed:", error);
            alert("Lỗi khi nhập file Excel: " + (error.response?.data?.detail || error.message));
        } finally {
            setIsImporting(false);
            e.target.value = ''; // Reset input
        }
    };

    const openEdit = (laborer) => {
        setEditingLaborer(laborer);
        setFormData({
            name: laborer.name,
            birth_date: laborer.birth_date || '',
            gender: laborer.gender || 'Nữ',
            phone: laborer.phone || '',
            address: laborer.address || '',
            skills: laborer.skills || '',
            experience: laborer.experience || '',
            daily_rate: laborer.daily_rate || '',
            relative_phone: laborer.relative_phone || '',
            description: laborer.description || '',
            categories: laborer.categories || '',
            status: laborer.status,
            manager_id: laborer.manager_id || '',
            id_card_number: laborer.id_card_number || '',
            id_card_date: laborer.id_card_date || '',
            id_card_place: laborer.id_card_place || '',
            hometown: laborer.hometown || ''
        });
        setPreviewUrl(laborer.image);
        setShowModal(true);
    };

    const openDetail = (laborer) => {
        navigate(`/laborers/${encodeId(laborer.id)}`);
    };

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setSelectedFile(file);
            setPreviewUrl(URL.createObjectURL(file));
        }
    };

    const handleExtraFilesChange = (e) => {
        const files = Array.from(e.target.files);
        if (files.length > 0) {
            setExtraFiles(prev => [...prev, ...files]);
            const newPreviews = files.map(file => URL.createObjectURL(file));
            setExtraPreviews(prev => [...prev, ...newPreviews]);
        }
    };

    const removeNewPhoto = (index) => {
        setExtraFiles(prev => prev.filter((_, i) => i !== index));
        setExtraPreviews(prev => prev.filter((_, i) => i !== index));
    };

    const handleDeletePhoto = async (photoId) => {
        if (window.confirm('Bạn muốn xóa ảnh này?')) {
            try {
                await client.delete(`/laborers/photos/${photoId}`);
                // Refresh laborer data to show updated photos
                if (editingLaborer) {
                    const { data } = await client.get(`/laborers/${editingLaborer.id}`);
                    setEditingLaborer(data);
                }
            } catch (error) {
                alert('Lỗi khi xóa ảnh');
            }
        }
    };

    const toggleCategory = (cat) => {
        const currentCats = formData.categories ? formData.categories.split(',').map(c => c.trim()) : [];
        let newCats;
        if (currentCats.includes(cat)) {
            newCats = currentCats.filter(c => c !== cat);
        } else {
            newCats = [...currentCats, cat];
        }
        setFormData({ ...formData, categories: newCats.join(', ') });
    };

    const totalPages = Math.ceil(total / PAGE_SIZE);

    if (loading && laborers.length === 0) return (
        <div className="flex items-center justify-center h-full">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        </div>
    );

    return (
        <div className="p-6 max-w-7xl mx-auto pb-24 font-sans">
            {/* Header Section */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Quản lý Cung ứng</h1>
                    <p className="text-gray-500 mt-1 font-medium text-sm flex items-center">
                        <Shield size={16} className="text-primary mr-1.5" />
                        Quản lý đội ngũ nhân sự chuyên nghiệp và tin cậy.
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    {/* Manager Filter for Admin */}
                    {isAdmin && (
                        <div className="hidden md:block relative">
                            <select
                                value={selectedManager}
                                onChange={(e) => { setSelectedManager(e.target.value); setCurrentPage(1); }}
                                className="appearance-none bg-white pl-9 pr-10 py-2.5 rounded-lg border border-gray-300 text-gray-700 font-bold focus:outline-none focus:border-primary shadow-sm hover:border-gray-400 transition-all cursor-pointer text-sm"
                            >
                                <option value="">Tất cả quản lý</option>
                                {users.map(u => (
                                    <option key={u.id} value={u.id}>{u.full_name}</option>
                                ))}
                            </select>
                            <Filter size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                        </div>
                    )}

                    <button
                        onClick={() => { setEditingLaborer(null); resetForm(); setShowModal(true); }}
                        className="bg-primary hover:bg-primary-dark text-white px-5 py-2.5 rounded-lg flex items-center space-x-2 transition-all font-bold text-sm shadow-sm"
                    >
                        <Plus size={18} />
                        <span>THÊM LAO ĐỘNG</span>
                    </button>

                    <div className="flex gap-2">
                        <button
                            onClick={handleExport}
                            disabled={isExporting}
                            className={`p-2.5 rounded-lg border flex items-center gap-2 transition-all ${isExporting ? 'bg-gray-100 text-gray-400' : 'bg-white border-emerald-200 text-emerald-600 hover:bg-emerald-50'}`}
                            title="Xuất Excel"
                        >
                            {isExporting ? <div className="w-4 h-4 border-2 border-emerald-600/30 border-t-emerald-600 rounded-full animate-spin"></div> : <FileSpreadsheet size={18} />}
                        </button>

                        <button
                            onClick={handleBackupImages}
                            disabled={isBackingUpImages}
                            className={`p-2.5 rounded-lg border flex items-center gap-2 transition-all ${isBackingUpImages ? 'bg-gray-100 text-gray-400' : 'bg-white border-orange-200 text-orange-600 hover:bg-orange-50'}`}
                            title="Sao lưu hình ảnh (ZIP)"
                        >
                            {isBackingUpImages ? <div className="w-4 h-4 border-2 border-orange-600/30 border-t-orange-600 rounded-full animate-spin"></div> : <ImageIcon size={18} />}
                        </button>

                        {isAdmin && (
                            <>
                                <input
                                    type="file"
                                    id="excel-import"
                                    className="hidden"
                                    accept=".xlsx, .xls"
                                    onChange={handleImport}
                                />
                                <button
                                    onClick={() => document.getElementById('excel-import').click()}
                                    disabled={isImporting}
                                    className={`p-2.5 rounded-lg border flex items-center gap-2 transition-all ${isImporting ? 'bg-gray-100 text-gray-400' : 'bg-white border-blue-200 text-blue-600 hover:bg-blue-50'}`}
                                    title="Nhập Excel"
                                >
                                    {isImporting ? <div className="w-4 h-4 border-2 border-blue-600/30 border-t-blue-600 rounded-full animate-spin"></div> : <Upload size={18} />}
                                </button>
                            </>
                        )}
                    </div>
                </div>
            </div>

            {/* Category Filter Tabs */}
            <div className="flex flex-wrap gap-2 mb-6 items-center bg-white p-2 rounded-xl border border-gray-200 overflow-x-auto no-scrollbar shadow-sm">
                <button
                    onClick={() => { setActiveCategory(''); setSearchTerm(''); setCurrentPage(1); }}
                    className={`px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${!activeCategory ? 'bg-primary text-white shadow-sm' : 'bg-gray-50 text-gray-500 hover:bg-gray-100 border border-transparent'}`}
                >
                    Tất cả lĩnh vực
                </button>
                {(categories.length > 0 ? categories : DEFAULT_CATEGORIES.map(c => ({ name: c }))).map(cat => (
                    <button
                        key={cat.id || cat.name}
                        onClick={() => { setActiveCategory(cat.name); setCurrentPage(1); }}
                        className={`px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap flex items-center gap-2 ${activeCategory === cat.name ? 'bg-primary text-white shadow-sm' : 'bg-gray-50 text-gray-500 hover:bg-gray-100 border border-transparent'}`}
                    >
                        <Tag size={12} className={activeCategory === cat.name ? 'text-white' : 'text-primary'} />
                        {cat.name}
                    </button>
                ))}
            </div>

            {/* Search Bar & Stats */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 mb-6 flex flex-col md:flex-row gap-4 items-center">
                <div className="relative flex-1 w-full">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                    <input
                        type="text"
                        placeholder="Tìm theo tên, số điện thoại hoặc kỹ năng..."
                        className="w-full pl-11 pr-4 py-2.5 bg-gray-50 border border-gray-300 focus:border-primary focus:bg-white rounded-lg outline-none text-gray-700 transition-all font-bold text-sm"
                        value={searchTerm}
                        onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                    />
                </div>

                <div className="flex items-center gap-4 px-4 py-1.5 bg-gray-50 rounded-lg border border-gray-200">
                    <div className="text-center border-r border-gray-200 pr-4">
                        <div className="text-gray-400 text-[9px] font-bold uppercase tracking-wider">Tổng số</div>
                        <div className="text-lg font-bold text-gray-900 leading-none">{total}</div>
                    </div>
                    <div className="text-center">
                        <div className="text-green-600 text-[9px] font-bold uppercase tracking-wider">Sẵn sàng</div>
                        <div className="text-lg font-bold text-green-600 leading-none">{totalAvailable}</div>
                    </div>
                </div>

                <button
                    onClick={() => setShowFilters(!showFilters)}
                    className={`p-2.5 rounded-lg border flex items-center gap-2 transition-all ${showFilters ? 'bg-primary/10 border-primary text-primary' : 'bg-white border-gray-300 text-gray-600 hover:border-gray-400'}`}
                >
                    <Sliders size={18} />
                    <span className="font-bold text-[11px] uppercase tracking-wider">Bộ lọc</span>
                </button>

                <div className="flex gap-1 bg-gray-100 p-1 rounded-lg">
                    <button onClick={() => setViewMode('grid')} className={`p-2 rounded-md transition-all ${viewMode === 'grid' ? 'bg-white text-primary shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}>
                        <LayoutGrid size={18} />
                    </button>
                    <button onClick={() => setViewMode('list')} className={`p-2 rounded-md transition-all ${viewMode === 'list' ? 'bg-white text-primary shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}>
                        <ListIcon size={18} />
                    </button>
                </div>
            </div>

            {/* Advanced Filters Panel */}
            {showFilters && (
                <div className="bg-white rounded-xl border border-gray-200 shadow-lg p-6 mb-6 grid grid-cols-1 md:grid-cols-4 gap-6 animate-in slide-in-from-top-2">
                    <div>
                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-2">Độ tuổi</label>
                        <div className="flex items-center gap-2">
                            <input type="number" name="minAge" placeholder="Từ" className="w-full bg-white border border-gray-300 rounded-lg p-2 font-bold text-sm outline-none focus:border-primary" value={filters.minAge} onChange={handleFilterChange} />
                            <span className="text-gray-300">-</span>
                            <input type="number" name="maxAge" placeholder="Đến" className="w-full bg-white border border-gray-300 rounded-lg p-2 font-bold text-sm outline-none focus:border-primary" value={filters.maxAge} onChange={handleFilterChange} />
                        </div>
                    </div>
                    <div>
                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-2">Giới tính</label>
                        <select name="gender" className="w-full bg-white border border-gray-300 rounded-lg p-2 font-bold text-sm outline-none focus:border-primary appearance-none" value={filters.gender} onChange={handleFilterChange}>
                            <option value="">Tất cả</option>
                            <option value="Nam">Nam</option>
                            <option value="Nữ">Nữ</option>
                        </select>
                    </div>
                    <div>
                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-2">Trạng thái</label>
                        <select name="status" className="w-full bg-white border border-gray-300 rounded-lg p-2 font-bold text-sm outline-none focus:border-primary appearance-none" value={filters.status} onChange={handleFilterChange}>
                            <option value="">Tất cả</option>
                            <option value="AVAILABLE">Sẵn sàng</option>
                            <option value="WORKING">Đang làm</option>
                            <option value="LEAVE">Nghỉ phép</option>
                        </select>
                    </div>
                    <div className="md:col-span-4 flex justify-end gap-3 border-t border-gray-100 pt-4">
                        <button onClick={clearFilters} className="px-4 py-1.5 text-[10px] font-bold text-gray-400 hover:text-red-500 uppercase tracking-wider transition-colors">Thiết lập lại</button>
                        <button onClick={() => setShowFilters(false)} className="bg-gray-800 text-white px-4 py-1.5 rounded text-[10px] font-bold uppercase tracking-wider">Đóng</button>
                    </div>
                </div>
            )}

            {/* Content Section */}
            {viewMode === 'grid' || window.innerWidth < 768 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {laborers.map((l) => (
                        <div key={l.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-xl transition-all duration-300 group overflow-hidden flex flex-col items-center text-center p-4">
                            <div className="relative w-full aspect-[3/4] rounded-xl overflow-hidden mb-4 bg-gray-100 shadow-inner">
                                {l.image ? (
                                    <img src={getAbsoluteUrl(l.image)} alt={l.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center bg-gray-50 text-gray-300">
                                        <User size={64} strokeWidth={1} />
                                    </div>
                                )}
                                <div className={`absolute top-3 right-3 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider shadow-sm backdrop-blur-md bg-white/90 ${statusMap[l.status]?.color}`}>
                                    {statusMap[l.status]?.label || 'Không xác định'}
                                </div>
                            </div>

                            <div className="w-full">
                                <h3 className="text-lg font-bold text-gray-900 mb-1 group-hover:text-primary transition-colors">{l.name}</h3>
                                <div className="text-gray-500 text-xs font-medium mb-3 flex items-center justify-center gap-2">
                                    <span>{l.birth_date ? l.birth_date.split(' ')[0] : 'Năm sinh: --'}</span>
                                    {l.birth_date && (
                                        <>
                                            <span>•</span>
                                            <span className="font-bold text-primary">
                                                {(() => {
                                                    const birthYear = new Date(l.birth_date).getFullYear();
                                                    const age = new Date().getFullYear() - birthYear;
                                                    return `${age} tuổi`;
                                                })()}
                                            </span>
                                        </>
                                    )}
                                    <span>•</span>
                                    <span>{l.gender}</span>
                                </div>

                                <div className="flex flex-wrap justify-center gap-1.5 mb-4 px-2">
                                    {(l.categories || "Đa năng").split(',').slice(0, 3).map(c => (
                                        <span key={c} className="px-2.5 py-1 bg-gray-50 text-gray-600 text-[10px] font-bold uppercase rounded-md border border-gray-200">
                                            {c.trim()}
                                        </span>
                                    ))}
                                </div>

                                <div className="grid grid-cols-4 gap-2 border-t border-gray-100 pt-3">
                                    <button
                                        onClick={() => openDetail(l)}
                                        className="col-span-2 bg-gray-900 text-white py-2 rounded-lg font-bold text-xs hover:bg-black transition-all flex items-center justify-center gap-1.5 shadow-md hover:shadow-lg transform hover:-translate-y-0.5"
                                    >
                                        <Eye size={14} />
                                        CHI TIẾT
                                    </button>
                                    <button
                                        onClick={() => openEdit(l)}
                                        className="col-span-1 border border-gray-200 text-gray-600 rounded-lg hover:bg-gray-50 hover:border-gray-300 transition-all flex items-center justify-center"
                                        title="Chỉnh sửa"
                                    >
                                        <Edit2 size={16} />
                                    </button>
                                    <div className="col-span-1 relative group/more">
                                        <button className="w-full h-full border border-gray-200 text-gray-400 rounded-lg hover:bg-gray-50 flex items-center justify-center">
                                            <MoreVertical size={16} />
                                        </button>
                                        <div className="absolute bottom-full right-0 mb-2 w-32 bg-white rounded-lg shadow-xl border border-gray-100 hidden group-hover/more:block overflow-hidden z-20">
                                            <button onClick={() => handleCopySummary(l)} className="w-full text-left px-3 py-2 text-xs font-bold text-gray-600 hover:bg-gray-50 hover:text-primary flex items-center gap-2">
                                                <Copy size={12} /> Sao chép
                                            </button>
                                            <button onClick={() => shareOnZalo(l)} className="w-full text-left px-3 py-2 text-xs font-bold text-gray-600 hover:bg-gray-50 hover:text-blue-600 flex items-center gap-2">
                                                <Share2 size={12} /> Zalo
                                            </button>
                                            <button onClick={() => handleDelete(l.id)} className="w-full text-left px-3 py-2 text-xs font-bold text-red-500 hover:bg-red-50 flex items-center gap-2">
                                                <Trash2 size={12} /> Xóa
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                    <table className="w-full text-left">
                        <thead className="bg-gray-50 text-gray-400 font-bold text-[10px] uppercase tracking-wider border-b border-gray-200">
                            <tr>
                                <th className="px-6 py-4">Nhân sự</th>
                                <th className="px-6 py-4">Lĩnh vực & Kinh nghiệm</th>
                                {isAdmin && <th className="px-6 py-4">Người phụ trách</th>}
                                {/* Rate column removed */}
                                <th className="px-6 py-4">Trạng thái</th>
                                <th className="px-6 py-4 text-right">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-sm">
                            {laborers.map((l) => (
                                <tr key={l.id} className="hover:bg-gray-50/50 transition-all group">
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-4">
                                            <div className="w-10 h-10 rounded-lg overflow-hidden bg-gray-50 shrink-0 border border-gray-100">
                                                {l.image ? <img src={getAbsoluteUrl(l.image)} alt="" className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center"><User size={20} className="text-gray-200" /></div>}
                                            </div>
                                            <div>
                                                <div className="font-bold text-gray-900 leading-none mb-1">{l.name}</div>
                                                <div className="text-[11px] font-medium text-gray-500">
                                                    {l.gender} • {l.birth_date ? l.birth_date.split(' ')[0] : (l.age ? `${l.age} tuổi` : '')}
                                                    {l.birth_date && (
                                                        <span className="ml-1 font-bold text-primary">
                                                            ({(() => {
                                                                const birthYear = new Date(l.birth_date).getFullYear();
                                                                const age = new Date().getFullYear() - birthYear;
                                                                return `${age} tuổi`;
                                                            })()})
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex flex-wrap gap-1 mb-1">
                                            {(l.categories || "Chưa phân loại").split(',').slice(0, 2).map(c => (
                                                <span key={c} className="text-[9px] font-bold uppercase text-primary px-1.5 py-0.5 bg-primary/5 rounded border border-primary/10">
                                                    {c.trim()}
                                                </span>
                                            ))}
                                        </div>
                                        <div className="text-[11px] font-medium text-gray-400 line-clamp-1">{l.experience || 'Chưa cập nhật...'}</div>
                                    </td>
                                    {isAdmin && (
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-2">
                                                <div className="w-6 h-6 rounded-md bg-gray-100 flex items-center justify-center text-gray-400 text-[10px] font-bold uppercase">
                                                    {l.manager?.full_name?.charAt(0) || 'H'}
                                                </div>
                                                <div className="text-[11px] font-bold text-gray-700 leading-tight">
                                                    {l.manager?.full_name || 'Hệ thống'}
                                                </div>
                                            </div>
                                        </td>
                                    )}
                                    {/* Rate data removed */}
                                    <td className="px-6 py-4">
                                        <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${statusMap[l.status]?.color}`}>
                                            {statusMap[l.status]?.label}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex justify-end items-center gap-1.5">
                                            <button onClick={() => openDetail(l)} className="p-2 text-gray-400 hover:text-gray-900 transition-all" title="Xem chi tiết">
                                                <Eye size={16} />
                                            </button>
                                            <button onClick={() => openEdit(l)} className="p-2 text-gray-400 hover:text-primary transition-all" title="Chỉnh sửa">
                                                <Edit2 size={16} />
                                            </button>
                                            <button
                                                onClick={() => handleCopySummary(l)}
                                                className={`p-2 transition-all ${copiedId === l.id ? 'text-emerald-500' : 'text-gray-400 hover:text-emerald-500'}`}
                                                title="Sao chép tóm tắt"
                                            >
                                                {copiedId === l.id ? <Check size={16} /> : <Copy size={16} />}
                                            </button>
                                            <button onClick={() => shareOnZalo(l)} className="p-2 text-gray-400 hover:text-blue-500 transition-all" title="Chia sẻ Zalo">
                                                <Share2 size={16} />
                                            </button>
                                            <button onClick={() => handleDelete(l.id)} className="p-2 text-gray-400 hover:text-red-500 transition-all" title="Xóa">
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Pagination UI */}
            {totalPages > 1 && (
                <div className="mt-8 flex flex-col sm:flex-row justify-between items-center gap-4 bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
                    <p className="text-xs text-gray-500 font-medium">
                        Hiển thị trang <span className="text-primary font-bold">{currentPage}</span> / {totalPages} (Tổng {total} lao động)
                    </p>
                    <div className="flex items-center gap-1">
                        <button
                            onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                            disabled={currentPage === 1}
                            className={`p-2 rounded-lg border transition-all ${currentPage === 1 ? 'text-gray-200 border-gray-100' : 'text-gray-600 border-gray-300 hover:bg-gray-50'}`}
                        >
                            <ChevronLeft size={18} />
                        </button>

                        <div className="flex gap-1">
                            {[...Array(totalPages)].map((_, i) => (
                                <button
                                    key={i + 1}
                                    onClick={() => setCurrentPage(i + 1)}
                                    className={`w-9 h-9 rounded-lg text-xs font-bold transition-all ${currentPage === i + 1 ? 'bg-primary text-white' : 'bg-white text-gray-500 border border-transparent hover:border-gray-200 hover:bg-gray-50'}`}
                                >
                                    {i + 1}
                                </button>
                            ))}
                        </div>

                        <button
                            onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                            disabled={currentPage === totalPages}
                            className={`p-2 rounded-lg border transition-all ${currentPage === totalPages ? 'text-gray-200 border-gray-100' : 'text-gray-600 border-gray-300 hover:bg-gray-50'}`}
                        >
                            <ChevronRight size={18} />
                        </button>
                    </div>
                </div>
            )}

            {/* Empty State */}
            {!loading && laborers.length === 0 && (
                <div className="text-center py-20 bg-gray-50 rounded-xl border-2 border-dashed border-gray-200 mt-6 font-sans">
                    <div className="w-16 h-16 bg-white rounded-full shadow-sm flex items-center justify-center mx-auto mb-4">
                        <User size={32} className="text-gray-200" />
                    </div>
                    <h3 className="text-lg font-bold text-gray-800">Không tìm thấy nhân sự</h3>
                    <p className="text-gray-500 text-sm mt-1 max-w-xs mx-auto">Vui lòng thử lại với từ khóa khác hoặc xóa bớt các bộ lọc đang áp dụng.</p>
                    <button
                        onClick={() => { clearFilters(); setActiveCategory(''); setSearchTerm(''); }}
                        className="mt-6 text-primary font-bold text-xs uppercase tracking-wider hover:underline"
                    >
                        Xóa tất cả bộ lọc
                    </button>
                </div>
            )}

            {/* ADD/EDIT MODAL */}
            {showModal && (
                <div
                    className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[100] p-4"
                    onClick={() => { setShowModal(false); navigate(location.pathname, { replace: true }); }}
                >
                    <div
                        className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full p-8 overflow-y-auto max-h-[90vh] relative"
                        onClick={e => e.stopPropagation()}
                    >
                        <button onClick={() => { setShowModal(false); navigate(location.pathname, { replace: true }); }} className="absolute top-6 right-6 text-gray-500 hover:text-gray-900 transition-all bg-gray-100 p-2 rounded-lg">
                            <X size={20} />
                        </button>

                        <div className="flex items-center gap-4 mb-8">
                            <div className="w-12 h-12 bg-primary/10 text-primary rounded-xl flex items-center justify-center border border-primary/20">
                                <Plus size={24} strokeWidth={3} />
                            </div>
                            <div>
                                <h2 className="text-2xl font-bold text-gray-900 tracking-tight">Cập nhật Hồ sơ Nhân sự</h2>
                                <p className="text-gray-500 font-medium text-xs">Vui lòng nhập đầy đủ và chính xác thông tin.</p>
                            </div>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-8">
                            {/* Profile Image Upload */}
                            <div className="flex justify-center mb-2">
                                <div className="relative group">
                                    <div className="w-32 h-32 rounded-2xl overflow-hidden bg-gray-50 border border-gray-200 shadow-sm flex items-center justify-center relative hover:border-primary transition-all">
                                        {previewUrl ? <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" /> : <User size={48} className="text-gray-300" />}
                                        <div className="absolute inset-0 bg-gray-900/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all cursor-pointer">
                                            <Upload className="text-white" size={24} />
                                        </div>
                                        <input type="file" className="absolute inset-0 opacity-0 cursor-pointer" onChange={handleFileChange} accept="image/*" />
                                    </div>
                                    <div className="absolute -bottom-1 -right-1 w-9 h-9 bg-white rounded-lg shadow-md flex items-center justify-center text-primary border border-gray-100">
                                        <Star size={16} fill="currentColor" />
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                                <div className="space-y-8">
                                    <div>
                                        <label className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 block">Họ và tên</label>
                                        <input
                                            required
                                            className="w-full bg-white border border-gray-300 focus:border-primary focus:ring-1 focus:ring-primary/20 rounded-lg p-3 outline-none font-bold text-gray-800 transition-all"
                                            value={formData.name}
                                            onChange={e => setFormData({ ...formData, name: e.target.value })}
                                            placeholder="Nguyễn Thị Hồng"
                                        />
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 block">Ngày sinh</label>
                                            <input
                                                className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 outline-none font-bold text-gray-800 transition-all text-center"
                                                value={formData.birth_date}
                                                onChange={e => setFormData({ ...formData, birth_date: e.target.value })}
                                                placeholder="DD/MM/YYYY"
                                            />
                                        </div>
                                        <div>
                                            <label className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 block">Giới tính</label>
                                            <select
                                                className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 outline-none font-bold text-gray-800 transition-all"
                                                value={formData.gender}
                                                onChange={e => setFormData({ ...formData, gender: e.target.value })}
                                            >
                                                <option value="Nữ">Nữ</option>
                                                <option value="Nam">Nam</option>
                                                <option value="Khác">Khác</option>
                                            </select>
                                        </div>
                                    </div>
                                    {/* Salary input removed as requested */}
                                </div>

                                <div className="space-y-4">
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
                                            className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 outline-none font-bold text-gray-800 transition-all"
                                            value={formData.address}
                                            onChange={e => setFormData({ ...formData, address: e.target.value })}
                                            placeholder="Quận, Thành phố..."
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 block">SĐT Người thân (Khẩn cấp)</label>
                                        <input
                                            className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 outline-none font-bold text-gray-800 transition-all"
                                            value={formData.relative_phone}
                                            onChange={e => setFormData({ ...formData, relative_phone: e.target.value })}
                                        />
                                    </div>
                                    <div className="pt-4 border-t border-gray-100">
                                        <label className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 block">Thông tin CCCD</label>
                                        <div className="grid grid-cols-2 gap-3 mb-3">
                                            <input
                                                className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-2 outline-none font-bold text-sm text-gray-800"
                                                value={formData.id_card_number}
                                                onChange={e => setFormData({ ...formData, id_card_number: e.target.value })}
                                                placeholder="Số CCCD"
                                            />
                                            <input
                                                className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-2 outline-none font-bold text-sm text-gray-800"
                                                value={formData.id_card_date}
                                                onChange={e => setFormData({ ...formData, id_card_date: e.target.value })}
                                                placeholder="Ngày cấp"
                                            />
                                        </div>
                                        <div className="grid grid-cols-2 gap-3">
                                            <input
                                                className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-2 outline-none font-bold text-sm text-gray-800"
                                                value={formData.id_card_place}
                                                onChange={e => setFormData({ ...formData, id_card_place: e.target.value })}
                                                placeholder="Nơi cấp"
                                            />
                                            <input
                                                className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-2 outline-none font-bold text-sm text-gray-800"
                                                value={formData.hometown}
                                                onChange={e => setFormData({ ...formData, hometown: e.target.value })}
                                                placeholder="Nguyên quán"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Manager Selection for Admins */}
                            {isAdmin && (
                                <div className="bg-gray-50 p-6 rounded-xl border border-gray-200">
                                    <label className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-3 block">Người phụ trách quản lý</label>
                                    <select
                                        className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 outline-none font-bold text-gray-800 transition-all"
                                        value={formData.manager_id}
                                        onChange={e => setFormData({ ...formData, manager_id: e.target.value })}
                                    >
                                        <option value="">-- Mặc định (Bản thân) --</option>
                                        {users.map(u => (
                                            <option key={u.id} value={u.id}>
                                                {u.full_name} ({u.role})
                                            </option>
                                        ))}
                                    </select>
                                    <p className="text-[11px] text-gray-500 font-medium mt-2 italic">* Giúp phân quyền cho nhân viên khác cùng quản lý hồ sơ này.</p>
                                </div>
                            )}

                            <div>
                                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-4 block">Lĩnh vực hoạt động</label>
                                <div className="flex flex-wrap gap-2">
                                    {(categories.length > 0 ? categories : DEFAULT_CATEGORIES.map(c => ({ name: c }))).map(cat => {
                                        const isSelected = formData.categories?.split(',').map(c => c.trim()).includes(cat.name);
                                        return (
                                            <button
                                                key={cat.id || cat.name}
                                                type="button"
                                                onClick={() => toggleCategory(cat.name)}
                                                className={`px-4 py-2 rounded-lg text-xs font-bold uppercase transition-all border ${isSelected ? 'bg-primary text-white border-primary shadow-sm' : 'bg-white text-gray-500 border-gray-200 hover:border-gray-400'}`}
                                            >
                                                {cat.name}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div>
                                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 block">Kinh nghiệm</label>
                                <input
                                    className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 outline-none font-bold text-gray-800 transition-all"
                                    value={formData.experience}
                                    onChange={e => setFormData({ ...formData, experience: e.target.value })}
                                    placeholder="Ví dụ: 5 năm, 10 năm..."
                                />
                            </div>

                            <div>
                                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 block">Ghi chú & Mô tả thêm</label>
                                <textarea
                                    className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 outline-none font-medium text-gray-800 transition-all min-h-[80px]"
                                    value={formData.description}
                                    onChange={e => setFormData({ ...formData, description: e.target.value })}
                                    placeholder="Mô tả kỹ năng, quá trình làm việc, lưu ý đặc biệt..."
                                />
                            </div>

                            {/* Photo Gallery Input */}
                            <div className="bg-gray-50 p-6 rounded-xl border border-gray-200">
                                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-4 block">Ảnh hồ sơ bổ sung (Chứng chỉ, bằng cấp...)</label>

                                <div className="grid grid-cols-3 sm:grid-cols-5 gap-3 mb-4">
                                    {/* Existing Photos */}
                                    {editingLaborer?.photos?.map(photo => (
                                        <div key={photo.id} className="relative group aspect-square rounded-lg overflow-hidden border border-gray-200 bg-white">
                                            <img src={photo.url} className="w-full h-full object-cover" alt="Laborer" />
                                            <button
                                                type="button"
                                                onClick={() => handleDeletePhoto(photo.id)}
                                                className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded opacity-0 group-hover:opacity-100 transition-all shadow-md"
                                            >
                                                <Trash2 size={12} />
                                            </button>
                                        </div>
                                    ))}

                                    {/* New Previews */}
                                    {extraPreviews.map((url, index) => (
                                        <div key={index} className="relative group aspect-square rounded-lg overflow-hidden border border-gray-200 bg-white shadow-sm border-blue-100">
                                            <img src={url} className="w-full h-full object-cover" alt="New Preview" />
                                            <button
                                                type="button"
                                                onClick={() => removeNewPhoto(index)}
                                                className="absolute top-1 right-1 p-1 bg-gray-800 text-white rounded transition-all"
                                            >
                                                <X size={12} />
                                            </button>
                                        </div>
                                    ))}

                                    {/* Add Button */}
                                    <label className="aspect-square rounded-lg border border-dashed border-gray-300 flex flex-col items-center justify-center gap-1 hover:border-primary hover:bg-white transition-all cursor-pointer text-gray-400 hover:text-primary">
                                        <Plus size={24} />
                                        <span className="text-[10px] font-bold uppercase">Thêm</span>
                                        <input type="file" multiple accept="image/*" className="hidden" onChange={handleExtraFilesChange} />
                                    </label>
                                </div>
                            </div>

                            <div className="flex justify-between items-center bg-gray-50 p-4 rounded-xl border border-gray-200">
                                <div>
                                    <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-2">Trạng thái</label>
                                    <div className="flex gap-4">
                                        {['AVAILABLE', 'WORKING', 'SCHEDULED', 'LEAVE', 'UNKNOWN'].map(s => (
                                            <label key={s} className="flex items-center cursor-pointer group text-xs font-bold uppercase">
                                                <input
                                                    type="radio"
                                                    className="hidden"
                                                    name="status"
                                                    value={s}
                                                    checked={formData.status === s}
                                                    onChange={e => setFormData({ ...formData, status: e.target.value })}
                                                />
                                                <span
                                                    className={`w-3.5 h-3.5 rounded-full border-2 mr-2 transition-all ${formData.status === s ? 'border-primary bg-primary ring-2 ring-primary/20' : 'border-gray-300'
                                                        }`}
                                                />
                                                <span className={formData.status === s ? 'text-gray-900' : 'text-gray-500 group-hover:text-gray-700'}>
                                                    {statusMap[s]?.label ?? s}
                                                </span>
                                            </label>
                                        ))}

                                    </div>
                                </div>
                                <div className="flex gap-3">
                                    <button type="button" onClick={() => { setShowModal(false); navigate(location.pathname, { replace: true }); }} className="px-5 py-2.5 text-gray-500 font-bold uppercase text-xs hover:text-gray-800 transition-all">Hủy</button>
                                    <button
                                        type="submit"
                                        disabled={isSubmitting}
                                        className={`px-8 py-3 rounded-lg font-bold text-sm transition-all shadow-md active:scale-95 uppercase flex items-center gap-2 ${isSubmitting ? 'bg-gray-400 cursor-not-allowed' : 'bg-primary text-white hover:bg-primary-dark'}`}
                                    >
                                        {isSubmitting && <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>}
                                        {isSubmitting ? 'ĐANG LƯU...' : 'LƯU DỮ LIỆU'}
                                    </button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}

        </div>
    );
};

export default Laborers;
