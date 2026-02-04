import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import client from '../api/client';
import {
    User,
    ArrowLeft,
    Star,
    FileText,
    Calendar,
    Phone,
    MapPin,
    Tag,
    Briefcase,
    Shield,
    Clock,
    DollarSign,
    Edit2,
    Share2,
    Copy,
    Check as IconCheck,
    ExternalLink,
    Settings,
    X
} from 'lucide-react';
import html2pdf from 'html2pdf.js';
import { decodeId, encodeId } from '../utils/idHash';

const LaborerDetail = () => {
    const { user } = useAuth();
    const { id } = useParams();
    const navigate = useNavigate();
    // Decode ID immediately
    const numericId = decodeId(id);

    const [laborer, setLaborer] = useState(null);
    const [contracts, setContracts] = useState([]);
    const [loading, setLoading] = useState(true);

    const statusMap = {
        'AVAILABLE': { label: 'Sẵn sàng', color: 'bg-emerald-500 text-white' },
        'WORKING': { label: 'Đang làm việc', color: 'bg-blue-500 text-white' },
        'SCHEDULED': { label: 'Hẹn lên', color: 'bg-amber-500 text-white' },
        'LEAVE': { label: 'Nghỉ phép', color: 'bg-red-500 text-white' },
        'UNKNOWN': { label: 'Không xác định', color: 'bg-gray-500 text-white' }
    };

    useEffect(() => {
        if (!numericId) {
            // Handle invalid hash
            return;
        }
        fetchData();
    }, [numericId, user]);

    const [showPdfPreview, setShowPdfPreview] = useState(false);
    const [pdfLinkCopied, setPdfLinkCopied] = useState(false);
    const [isDownloading, setIsDownloading] = useState(false);
    const [isPreppingPdf, setIsPreppingPdf] = useState(false);
    const [pdfImageMap, setPdfImageMap] = useState({});
    const [scale, setScale] = useState(1);

    useEffect(() => {
        const handleResize = () => {
            const containerWidth = window.innerWidth;
            const availableWidth = containerWidth - 32;
            if (availableWidth < 794) {
                setScale(availableWidth / 794);
            } else {
                setScale(1);
            }
        };

        if (showPdfPreview) {
            handleResize();
            window.addEventListener('resize', handleResize);
        }
        return () => window.removeEventListener('resize', handleResize);
    }, [showPdfPreview]);

    const getAbsoluteUrl = (path) => {
        if (!path) return '';
        if (path.startsWith('http')) return path;
        const baseUrl = window.location.origin;
        return `${baseUrl}${path.startsWith('/') ? '' : '/'}${path}`;
    };

    const toBase64 = (url) => {
        return new Promise(async (resolve) => {
            try {
                const timestamp = new Date().getTime();
                const bustUrl = `${url}${url.includes('?') ? '&' : '?'}pdf_bust=${timestamp}`;
                const response = await fetch(bustUrl, {
                    method: 'GET',
                    mode: 'cors',
                    cache: 'no-cache'
                });
                if (!response.ok) throw new Error('Network response was not ok');
                const blob = await response.blob();
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result);
                reader.onerror = () => resolve(url);
                reader.readAsDataURL(blob);
            } catch (e) {
                console.warn("Fetch Base64 failed, falling back to Canvas method for:", url, e);
                const img = new Image();
                img.crossOrigin = 'anonymous';
                img.onload = () => {
                    try {
                        const canvas = document.createElement('canvas');
                        canvas.width = img.naturalWidth;
                        canvas.height = img.naturalHeight;
                        const ctx = canvas.getContext('2d');
                        ctx.drawImage(img, 0, 0);
                        resolve(canvas.toDataURL('image/jpeg', 0.9));
                    } catch (err) { resolve(url); }
                };
                img.onerror = () => resolve(url);
                img.src = url;
            }
        });
    };

    const handleOpenPdfPreview = async () => {
        if (!laborer) return;
        setIsPreppingPdf(true);
        try {
            const urlsToConvert = [];
            if (laborer.image) urlsToConvert.push(getAbsoluteUrl(laborer.image));
            if (laborer.photos) {
                laborer.photos.slice(0, 4).forEach(p => {
                    const absUrl = getAbsoluteUrl(p.url);
                    if (!urlsToConvert.includes(absUrl)) urlsToConvert.push(absUrl);
                });
            }
            const newMap = {};
            for (const url of urlsToConvert) {
                newMap[url] = await toBase64(url);
            }
            setPdfImageMap(newMap);
            setShowPdfPreview(true);
        } catch (err) {
            console.error("Prep PDF error:", err);
            setShowPdfPreview(true);
        } finally {
            setIsPreppingPdf(false);
        }
    };

    const handleCopySummary = () => {
        if (!laborer) return;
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
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const shareOnZalo = () => {
        const url = window.location.href;
        if (url.includes('localhost') || url.includes('127.0.0.1')) {
            alert('Lưu ý: Tính năng chia sẻ Zalo trực tiếp yêu cầu website phải có tên miền thực tế. Copy link thủ công để gửi.');
            return;
        }
        window.open(`https://sp.zalo.me/share/base?url=${encodeURIComponent(url)}`, '_blank');
    };

    const shareOnFacebook = () => {
        const url = window.location.href;
        window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`, '_blank');
    };

    const fetchData = async () => {
        if (!numericId) return;
        try {
            setLoading(true);

            // Only fetch contracts if user is logged in
            const contractsPromise = user
                ? client.get('/contracts/', { params: { laborer_id: numericId } })
                : Promise.resolve({ data: [] });

            const [laborerRes, contractsRes] = await Promise.all([
                client.get(`/laborers/${numericId}`),
                contractsPromise
            ]);

            setLaborer(laborerRes.data);

            // Handle contracts response safely
            const contractsData = contractsRes.data;
            setContracts(contractsData?.items || contractsData || []);
        } catch (error) {
            console.error("Failed to fetch laborer details", error);
            // If error 401 on laborer, it allows generic view, but interceptor might act.
            // With auth.py fix, laborer endpoint shouldn't 401.
        } finally {
            setLoading(false);
        }
    };

    const [copied, setCopied] = useState(false);

    // Contract Template Logic
    const [showTemplateModal, setShowTemplateModal] = useState(false);
    const [templates, setTemplates] = useState([]);
    const [selectedTemplate, setSelectedTemplate] = useState(null);
    const [selectedContractId, setSelectedContractId] = useState(null);
    const [generating, setGenerating] = useState(false);

    const handleOpenTemplateModal = async (contractId) => {
        setSelectedContractId(contractId);
        setShowTemplateModal(true);
        // Fetch templates if empty
        if (templates.length === 0) {
            try {
                const res = await client.get('/templates/');
                setTemplates(res.data);
                if (res.data.length > 0) setSelectedTemplate(res.data[0].id);
            } catch (err) {
                console.error("Failed to fetch templates", err);
            }
        }
    };

    const handleGenerateContract = async () => {
        if (!selectedTemplate || !selectedContractId) return;
        try {
            setGenerating(true);
            const res = await client.post(`/templates/${selectedTemplate}/generate/${selectedContractId}`);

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


    if (loading) return (
        <div className="flex items-center justify-center h-screen bg-gray-50">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        </div>
    );

    if (!laborer) return (
        <div className="p-8 text-center bg-gray-50 h-screen">
            <h2 className="text-2xl font-bold">{!numericId ? 'Mã lao động không hợp lệ' : 'Không tìm thấy lao động'}</h2>
            <button onClick={() => navigate('/laborers')} className="mt-4 text-primary font-bold">Quay lại</button>
        </div>
    );

    return (
        <>
            <div className="min-h-screen bg-gray-50 pb-20 font-sans print:hidden">
                {/* Minimal Header */}
                <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
                    <div className="max-w-7xl mx-auto px-6">
                        <div className="flex justify-between items-center h-16">
                            <button
                                onClick={() => navigate('/laborers')}
                                className="flex items-center gap-2 text-gray-500 hover:text-gray-900 transition-all font-bold group text-sm"
                            >
                                <ArrowLeft size={18} />
                                Quay lại
                            </button>
                            <div className="flex items-center gap-3">
                                <span className={`px-3 py-1 rounded-md text-[11px] font-bold uppercase tracking-wider ${statusMap[laborer.status]?.color}`}>
                                    {statusMap[laborer.status]?.label}
                                </span>
                                <button
                                    onClick={handleOpenPdfPreview}
                                    disabled={loading || isPreppingPdf}
                                    className="flex items-center gap-2 px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-black transition-all text-sm font-bold shadow-sm disabled:opacity-50"
                                >
                                    {isPreppingPdf ? (
                                        <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full font-bold"></div>
                                    ) : (
                                        <FileText size={16} />
                                    )}
                                    {isPreppingPdf ? 'ĐANG CHUẨN BỊ...' : 'XEM & TẢI CV'}
                                </button>
                                <button
                                    onClick={() => navigate(`/laborers?edit=${encodeId(laborer.id)}`)}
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
                    <div className="flex flex-col lg:flex-row gap-6">
                        {/* Left Column: Basic Info & Main Photo */}
                        <div className="lg:w-1/3 space-y-6">
                            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                                <div className="w-full aspect-[3/4] mx-auto rounded-xl overflow-hidden bg-gray-50 border border-gray-100 shadow-sm mb-6">
                                    {laborer.image ? (
                                        <img src={getAbsoluteUrl(laborer.image)} className="w-full h-full object-cover" alt={laborer.name} />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-gray-300">
                                            <User size={120} strokeWidth={1} />
                                        </div>
                                    )}
                                </div>
                                <h1 className="text-2xl font-bold text-gray-900 text-center mb-1">{laborer.name}</h1>
                                <p className="text-gray-500 font-medium text-center text-sm mb-4">
                                    {(laborer.birth_date ? laborer.birth_date.split(' ')[0] : 'Chưa cập nhật')}
                                    {laborer.birth_date && (
                                        <span className="ml-2 font-bold text-primary">
                                            ({(() => {
                                                const birthYear = new Date(laborer.birth_date).getFullYear();
                                                const age = new Date().getFullYear() - birthYear;
                                                return `${age} tuổi`;
                                            })()})
                                        </span>
                                    )}
                                    {' • '}{laborer.gender}
                                </p>

                                {laborer.experience && (
                                    <div className="inline-flex items-center gap-2 bg-emerald-50 text-emerald-700 px-3 py-1.5 rounded-full text-xs font-bold border border-emerald-100 mb-4 mx-auto">
                                        <Star size={14} fill="currentColor" />
                                        {laborer.experience} năm kinh nghiệm
                                    </div>
                                )}

                                {user && (
                                    <div className="space-y-4 pt-6 border-t border-gray-100">
                                        <div>
                                            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2 block">Số điện thoại</label>
                                            <div className="flex items-center gap-3 text-gray-700 font-bold">
                                                <Phone size={16} className="text-primary/70" />
                                                <span>{laborer.phone || 'N/A'}</span>
                                            </div>
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2 block">Địa chỉ hiện tại</label>
                                            <div className="flex items-center gap-3 text-gray-700 font-medium text-sm leading-relaxed">
                                                <MapPin size={16} className="text-primary/70 shrink-0" />
                                                <span>{laborer.address || 'N/A'}</span>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Summary Cards */}
                            <div className="grid grid-cols-1 gap-4">
                                {/* Salary display removed as requested */}

                                {/* Sharing Section */}
                                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-4 flex items-center gap-2">
                                        <Share2 size={14} className="text-primary" />
                                        Chia sẻ hồ sơ
                                    </label>
                                    <div className="space-y-3">
                                        <button
                                            onClick={handleCopySummary}
                                            className={`w-full py-2.5 rounded-lg border flex items-center justify-center gap-2 text-xs font-bold transition-all ${copied
                                                ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                                                : 'bg-gray-50 border-gray-200 text-gray-600 hover:border-primary/40 hover:text-primary'
                                                }`}
                                        >
                                            {copied ? <IconCheck size={16} /> : <Copy size={16} />}
                                            {copied ? 'ĐÃ SAO CHÉP' : 'SAO CHÉP TÓM TẮT'}
                                        </button>
                                        <div className="grid grid-cols-2 gap-2">
                                            <button
                                                onClick={shareOnZalo}
                                                className="py-2 bg-[#0068ff] text-white rounded-lg flex items-center justify-center gap-2 text-[10px] font-bold hover:opacity-90 transition-all uppercase tracking-tight"
                                            >
                                                Zalo
                                            </button>
                                            <button
                                                onClick={shareOnFacebook}
                                                className="py-2 bg-[#1877f2] text-white rounded-lg flex items-center justify-center gap-2 text-[10px] font-bold hover:opacity-90 transition-all uppercase tracking-tight"
                                            >
                                                Facebook
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {user && (
                                    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-2">Người phụ trách</label>
                                        <div className="flex items-center gap-3">
                                            <div className="w-7 h-7 bg-primary/10 text-primary rounded flex items-center justify-center text-xs font-bold">
                                                {laborer.manager?.full_name?.charAt(0) || 'A'}
                                            </div>
                                            <span className="font-bold text-gray-800">{laborer.manager?.full_name || 'Admin'}</span>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Extra Photos Gallery */}
                            {laborer.photos?.length > 0 && (
                                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                                    <h3 className="text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-4 flex items-center justify-between">
                                        Hình ảnh bổ sung
                                        <span className="text-gray-400 text-[10px]">{laborer.photos.length} ảnh</span>
                                    </h3>
                                    <div className="grid grid-cols-2 gap-3">
                                        {laborer.photos.map(photo => (
                                            <a
                                                key={photo.id}
                                                href={getAbsoluteUrl(photo.url)}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="aspect-square rounded-lg overflow-hidden border border-gray-100 hover:border-primary/50 transition-all shadow-sm"
                                            >
                                                <img src={getAbsoluteUrl(photo.url)} className="w-full h-full object-cover" alt="Laborer extra" />
                                            </a>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Right Column: Skills, Description, History */}
                        <div className="lg:w-2/3 space-y-6">
                            {/* Information Sections */}
                            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                                <div className="p-6 border-b border-gray-100 bg-gray-50/30">
                                    <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
                                        <Briefcase size={18} className="text-primary" />
                                        Chuyên môn & Kỹ năng
                                    </h3>
                                </div>
                                <div className="p-6 space-y-8">
                                    <div>
                                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-3 block">Lĩnh vực hoạt động</label>
                                        <div className="flex flex-wrap gap-2">
                                            {(laborer.categories || "Đa năng").split(',').map(c => (
                                                <span key={c} className="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded text-xs font-bold text-gray-600">
                                                    {c.trim()}
                                                </span>
                                            ))}
                                        </div>
                                    </div>

                                    <div>
                                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-3 block">Mô tả chi tiết năng lực</label>
                                        <div className="text-gray-700 text-sm leading-relaxed whitespace-pre-line bg-gray-50 p-5 rounded-lg border border-gray-100 font-medium">
                                            {laborer.skills || laborer.description || 'Chưa cung cấp thông tin kỹ năng chi tiết.'}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* History */}
                            {user && (
                                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                                    <div className="p-6 border-b border-gray-100 bg-gray-50/30 flex justify-between items-center">
                                        <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
                                            <FileText size={18} className="text-blue-500" />
                                            Lịch sử dự án & Hợp đồng
                                        </h3>
                                        <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded text-[10px] font-bold">{contracts.length} DỰ ÁN</span>
                                    </div>

                                    <div className="p-6">
                                        {contracts.length > 0 ? (
                                            <div className="space-y-3">
                                                {contracts.map(contract => (
                                                    <div key={contract.id} className="p-4 bg-white border border-gray-200 rounded-lg hover:border-primary/40 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4">
                                                        <div className="flex-1">
                                                            <div className="flex items-center gap-2 mb-1">
                                                                <h4 className="font-bold text-gray-900 text-sm">{contract.name}</h4>
                                                                <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${contract.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}`}>
                                                                    {contract.status === 'ACTIVE' ? 'Đang chạy' : 'Hoàn thành'}
                                                                </span>
                                                            </div>
                                                            <div className="flex items-center gap-4 text-[11px] text-gray-500 font-medium">
                                                                <span className="flex items-center gap-1 font-bold text-blue-600 truncate max-w-[150px]">KH: {contract.customer_name || 'Hệ thống'}</span>
                                                                <span className="flex items-center gap-1"><Tag size={12} /> {contract.code}</span>
                                                                <span className="flex items-center gap-1"><Calendar size={12} /> {new Date(contract.start_date).toLocaleDateString('vi-VN')}</span>
                                                            </div>
                                                        </div>
                                                        <div className="text-right flex md:flex-col justify-between items-center md:items-end gap-2 shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-gray-50">
                                                            <span className="text-[10px] text-gray-400 uppercase font-bold tracking-tighter">Giá trị HĐ</span>
                                                            <span className="text-sm font-bold text-primary">{(contract.value || 0).toLocaleString()} <span className="text-[10px]">đ</span></span>

                                                            <button
                                                                onClick={() => handleOpenTemplateModal(contract.id)}
                                                                className="mt-1 flex items-center gap-1 text-[10px] font-bold bg-gray-100 hover:bg-gray-200 text-gray-700 px-2 py-1 rounded transition-colors"
                                                                title="Xuất Hợp Đồng Word"
                                                            >
                                                                <Settings size={12} />
                                                                XUẤT HĐ
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="text-center py-12 bg-gray-50 rounded-lg border border-dashed border-gray-200">
                                                <FileText size={32} className="mx-auto text-gray-300 mb-3 opacity-50" />
                                                <p className="text-gray-400 font-bold uppercase text-[10px] tracking-wider">Chưa có lịch sử dự án</p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* PDF PREVIEW MODAL */}
            {showPdfPreview && (
                <div className="fixed inset-0 z-[9999] bg-gray-900/90 flex justify-center overflow-y-auto p-4 md:p-8">
                    {/* Add padding bottom to scroll full height */}
                    <div className="relative w-auto h-fit bg-transparent pb-10 flex flex-col items-center">
                        {/* Toolbar */}
                        <div className="sticky top-0 z-50 bg-gray-800 text-white p-3 md:p-4 flex justify-between items-center shadow-md print:hidden w-full max-w-[794px] mx-auto rounded-t-sm mb-4 gap-2">
                            <h3 className="font-bold text-lg hidden sm:block">Xem trước CV</h3>

                            {/* Mobile Title */}
                            <h3 className="font-bold text-sm sm:hidden text-gray-400">Xem trước</h3>

                            <div className="flex items-center gap-2 md:gap-3 ml-auto sm:ml-0">
                                <button
                                    onClick={() => {
                                        navigator.clipboard.writeText(window.location.href);
                                        setPdfLinkCopied(true);
                                        setTimeout(() => setPdfLinkCopied(false), 2000);
                                    }}
                                    className="px-3 py-2 rounded text-gray-300 hover:bg-gray-700 hover:text-white transition-colors text-xs md:text-sm font-bold flex items-center gap-2 bg-gray-700/50"
                                >
                                    {pdfLinkCopied ? <IconCheck size={16} className="text-emerald-400" /> : <Copy size={16} />}
                                    {pdfLinkCopied ? 'Đã sao chép' : 'Copy Link'}
                                </button>
                                <button
                                    onClick={() => setShowPdfPreview(false)}
                                    className="px-3 py-2 rounded text-gray-300 hover:bg-gray-700 hover:text-white transition-colors text-xs md:text-sm font-bold"
                                >
                                    Hủy bỏ
                                </button>
                                <button
                                    onClick={async () => {
                                        try {
                                            const element = document.getElementById('cv-content');
                                            if (!element) return;

                                            setIsDownloading(true);

                                            // 1. Reset scale to 1 for generic high-quality export
                                            const currentScale = scale;
                                            setScale(1);

                                            // Đảm bảo Re-render đã xong (chờ thêm một chút cực nhỏ)
                                            await new Promise(resolve => setTimeout(resolve, 500));

                                            const fileName = `CV_${laborer.name.replace(/[^a-zA-Z0-9]/g, '_')}_${new Date().getTime()}.pdf`;

                                            const opt = {
                                                margin: 0,
                                                filename: fileName,
                                                image: { type: 'jpeg', quality: 0.98 },
                                                html2canvas: {
                                                    scale: 2,
                                                    useCORS: true,
                                                    letterRendering: true,
                                                    scrollY: 0,
                                                    windowWidth: 794
                                                },
                                                jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
                                                pagebreak: { mode: ['css', 'legacy'] }
                                            };

                                            const h2p = (await import('html2pdf.js')).default || (await import('html2pdf.js'));
                                            await h2p().set(opt).from(element).save();

                                            setIsDownloading(false);
                                            // Restore scale
                                            setScale(currentScale);
                                        } catch (err) {
                                            console.error("PDF Export Error:", err);
                                            alert("Lỗi khi tạo file PDF: " + err.message);
                                            setIsDownloading(false);
                                        }
                                    }}
                                    disabled={isDownloading}
                                    className="px-4 py-2 bg-primary hover:bg-primary-dark text-white rounded font-bold shadow-lg transition-all flex items-center gap-2 disabled:opacity-50 text-xs md:text-sm"
                                >
                                    {isDownloading ? (
                                        <>
                                            <div className="animate-spin w-3 h-3 md:w-4 md:h-4 border-2 border-white border-t-transparent rounded-full"></div>
                                            <span className="hidden sm:inline">Đang xử lý...</span>
                                            <span className="sm:hidden">Xử lý...</span>
                                        </>
                                    ) : (
                                        <>
                                            <FileText size={16} className="w-4 h-4" />
                                            <span>Tải PDF</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>

                        {/* CV Content Area - Scaled Wrapper */}
                        <div
                            className="origin-top-left transition-transform duration-200 ease-out shadow-2xl bg-white"
                            style={{
                                width: '794px',
                                transform: `scale(${scale})`,
                                marginRight: `-${794 * (1 - scale)}px`,
                                marginBottom: `-${1123 * (1 - scale) * 0.8}px`
                            }}
                        >
                            <div id="cv-content" className="mx-auto" style={{ width: '794px' }}>
                                <style>{`
                                .pdf-page {
                                    width: 794px;
                                    min-height: 1120px;
                                    padding: 50px;
                                    background: white;
                                    position: relative;
                                    box-sizing: border-box;
                                    page-break-after: always;
                                    overflow: hidden;
                                    color: #0f172a;
                                    font-family: 'Be Vietnam Pro', 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                                    margin: 0 auto;
                                }
                                .pdf-page:last-child {
                                    page-break-after: avoid !important;
                                }
                                .cv-section {
                                    margin-bottom: 25px;
                                    display: block;
                                }
                                /* Prevention of overflow and artifacts */
                                * {
                                    box-shadow: none !important;
                                    text-shadow: none !important;
                                    -webkit-print-color-adjust: exact;
                                }
                            `}</style>

                                {/* PAGE 1: Profile & Description */}
                                <div className="pdf-page">
                                    {/* Brand Header */}
                                    <div style={{ marginBottom: '45px', borderBottom: '6px solid #006600', paddingBottom: '25px' }}>
                                        <table style={{ width: '100%' }}>
                                            <tbody>
                                                <tr>
                                                    <td style={{ verticalAlign: 'bottom' }}>
                                                        <h1 style={{ fontSize: '42px', fontWeight: '900', margin: '0 0 8px 0', textTransform: 'uppercase', color: '#0f172a', letterSpacing: '-1.5px', lineHeight: '1' }}>{laborer.name}</h1>
                                                        <div style={{ color: '#006600', fontSize: '20px', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                                            {laborer.categories ? laborer.categories.split(',')[0].toUpperCase() : "NHÂN VIÊN GIÚP VIỆC"}
                                                        </div>
                                                    </td>
                                                    <td style={{ textAlign: 'right', verticalAlign: 'bottom' }}>
                                                        <div style={{ fontSize: '32px', fontWeight: '900', color: '#006600', marginBottom: '4px', lineHeight: '1' }}>GIÚP VIỆC GIA HOÀNG</div>
                                                        <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '2px' }}>Hồ sơ năng lực chuyên nghiệp</div>
                                                    </td>
                                                </tr>
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Profile Section */}
                                    <div className="cv-section">
                                        <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: '30px 0' }}>
                                            <tbody>
                                                <tr>
                                                    <td style={{ width: '330px', verticalAlign: 'top', padding: '0' }}>
                                                        <div style={{ width: '330px', height: '440px', overflow: 'hidden', borderRadius: '24px', border: '1px solid #f1f5f9', backgroundColor: '#f8fafc' }}>
                                                            {laborer.image ? (
                                                                <img src={pdfImageMap[getAbsoluteUrl(laborer.image)] || getAbsoluteUrl(laborer.image)} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} alt="" />
                                                            ) : (
                                                                <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f1f5f9', color: '#cbd5e1' }}>
                                                                    <User size={140} strokeWidth={1} />
                                                                </div>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td style={{ verticalAlign: 'top', padding: '0' }}>
                                                        <div style={{ backgroundColor: '#f8fafc', padding: '30px', borderRadius: '24px', border: '1px solid #e2e8f0', height: '380px' }}>
                                                            <div style={{ marginBottom: '30px', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px' }}>
                                                                <div style={{ fontSize: '10px', fontWeight: 'bold', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '6px' }}>Ngày sinh & Tuổi</div>
                                                                <div style={{ fontSize: '20px', fontWeight: '900' }}>
                                                                    {laborer.birth_date ? laborer.birth_date.split(' ')[0] : "---"}
                                                                    {laborer.birth_date && laborer.birth_date.includes('/') && (
                                                                        <span style={{ fontSize: '14px', fontWeight: '700', color: '#006600', marginLeft: '10px', padding: '2px 8px', backgroundColor: '#f0fdf4', borderRadius: '6px' }}>
                                                                            {new Date().getFullYear() - parseInt(laborer.birth_date.split('/').pop())} tuổi
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </div>
                                                            <div style={{ marginBottom: '30px', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px' }}>
                                                                <div style={{ fontSize: '10px', fontWeight: 'bold', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '6px' }}>Giới tính</div>
                                                                <div style={{ fontSize: '20px', fontWeight: '900' }}>{laborer.gender || "---"}</div>
                                                            </div>
                                                            <div style={{ marginBottom: '30px', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px' }}>
                                                                <div style={{ fontSize: '10px', fontWeight: 'bold', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '6px' }}>Địa chỉ</div>
                                                                <div style={{ fontSize: '16px', fontWeight: '800', lineHeight: '1.4' }}>{laborer.address || "---"}</div>
                                                            </div>
                                                            <div>
                                                                <div style={{ fontSize: '10px', fontWeight: 'bold', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '10px' }}>Trạng thái</div>
                                                                <div style={{ display: 'inline-block', padding: '8px 20px', backgroundColor: '#006600', color: 'white', borderRadius: '10px', fontSize: '13px', fontWeight: '900' }}>
                                                                    {statusMap[laborer.status]?.label || "Sẵn sàng"}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                </tr>
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Description Section */}
                                    <div className="cv-section">
                                        <div style={{ display: 'flex', alignItems: 'center', marginBottom: '20px' }}>
                                            <h3 style={{ fontSize: '20px', fontWeight: '900', margin: '0 15px 0 0', textTransform: 'uppercase' }}>Mô tả & Kinh nghiệm</h3>
                                            <div style={{ flex: '1', height: '2px', backgroundColor: '#f1f5f9' }}></div>
                                        </div>
                                        <div style={{ backgroundColor: '#ffffff', padding: '25px', borderRadius: '15px', border: '1px solid #e2e8f0', borderLeft: '8px solid #006600', fontSize: '14px', lineHeight: '1.7', color: '#334155', whiteSpace: 'pre-line' }}>
                                            {laborer.skills || laborer.description || "Nhân viên có sức khỏe tốt, trung thực, kinh nghiệm làm việc thực tế dày dặn, nhiệt tình và có trách nhiệm cao trong công việc."}
                                        </div>
                                    </div>

                                    {/* Footer Page 1 (Only if no page 2) */}
                                    {(!laborer.photos || laborer.photos.length === 0) && (
                                        <div style={{ position: 'absolute', bottom: '50px', left: '50px', right: '50px', borderTop: '2px solid #f1f5f9', paddingTop: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                                <div style={{ width: '40px', height: '40px', backgroundColor: '#006600', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: '900', fontSize: '18px' }}>GH</div>
                                                <div>
                                                    <div style={{ fontSize: '14px', fontWeight: '900' }}>GIÚP VIỆC GIA HOÀNG</div>
                                                    <div style={{ fontSize: '9px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 'bold' }}>Uy tín - Tận tâm - Chuyên nghiệp</div>
                                                </div>
                                            </div>
                                            <div style={{ textAlign: 'right' }}>
                                                <div style={{ fontSize: '9px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 'bold' }}>Ngày xuất bản</div>
                                                <div style={{ fontSize: '12px', fontWeight: '900' }}>{new Date().toLocaleDateString('vi-VN')}</div>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* PAGE 2: Gallery & Global Footer */}
                                {laborer.photos && laborer.photos.length > 0 && (
                                    <div className="pdf-page">
                                        <div className="cv-section">
                                            <div style={{ display: 'flex', alignItems: 'center', marginBottom: '25px' }}>
                                                <h3 style={{ fontSize: '20px', fontWeight: '900', margin: '0 15px 0 0', textTransform: 'uppercase' }}>Hình ảnh thực tế</h3>
                                                <div style={{ flex: '1', height: '2px', backgroundColor: '#f1f5f9' }}></div>
                                            </div>
                                            <div style={{ display: 'block', width: '100%' }}>
                                                <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: '0 15px' }}>
                                                    <tbody>
                                                        {/* Hàng 1: 2 ảnh */}
                                                        <tr>
                                                            <td style={{ width: '50%', paddingRight: '10px' }}>
                                                                {laborer.photos[0] && (
                                                                    <div style={{ width: '335px', height: '230px', overflow: 'hidden', borderRadius: '16px', border: '1px solid #f1f5f9', backgroundColor: '#f8fafc' }}>
                                                                        <img src={pdfImageMap[getAbsoluteUrl(laborer.photos[0].url)] || getAbsoluteUrl(laborer.photos[0].url)} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} alt="" />
                                                                    </div>
                                                                )}
                                                            </td>
                                                            <td style={{ width: '50%', paddingLeft: '10px' }}>
                                                                {laborer.photos[1] && (
                                                                    <div style={{ width: '335px', height: '230px', overflow: 'hidden', borderRadius: '16px', border: '1px solid #f1f5f9', backgroundColor: '#f8fafc' }}>
                                                                        <img src={pdfImageMap[getAbsoluteUrl(laborer.photos[1].url)] || getAbsoluteUrl(laborer.photos[1].url)} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} alt="" />
                                                                    </div>
                                                                )}
                                                            </td>
                                                        </tr>
                                                        {/* Hàng 2: 2 ảnh */}
                                                        <tr>
                                                            <td style={{ width: '50%', paddingRight: '10px' }}>
                                                                {laborer.photos[2] && (
                                                                    <div style={{ width: '335px', height: '230px', overflow: 'hidden', borderRadius: '16px', border: '1px solid #f1f5f9', backgroundColor: '#f8fafc' }}>
                                                                        <img src={pdfImageMap[getAbsoluteUrl(laborer.photos[2].url)] || getAbsoluteUrl(laborer.photos[2].url)} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} alt="" />
                                                                    </div>
                                                                )}
                                                            </td>
                                                            <td style={{ width: '50%', paddingLeft: '10px' }}>
                                                                {laborer.photos[3] && (
                                                                    <div style={{ width: '335px', height: '230px', overflow: 'hidden', borderRadius: '16px', border: '1px solid #f1f5f9', backgroundColor: '#f8fafc' }}>
                                                                        <img src={pdfImageMap[getAbsoluteUrl(laborer.photos[3].url)] || getAbsoluteUrl(laborer.photos[3].url)} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} alt="" />
                                                                    </div>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>

                                        {/* Footer Page 2 */}
                                        <div style={{ position: 'absolute', bottom: '50px', left: '50px', right: '50px', borderTop: '2px solid #f1f5f9', paddingTop: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                                <div style={{ width: '40px', height: '40px', backgroundColor: '#006600', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: '900', fontSize: '18px' }}>GH</div>
                                                <div>
                                                    <div style={{ fontSize: '14px', fontWeight: '900' }}>GIÚP VIỆC GIA HOÀNG</div>
                                                    <div style={{ fontSize: '9px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 'bold' }}>Uy tín - Tận tâm - Chuyên nghiệp</div>
                                                </div>
                                            </div>
                                            <div style={{ textAlign: 'right' }}>
                                                <div style={{ fontSize: '9px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 'bold' }}>Ngày xuất bản</div>
                                                <div style={{ fontSize: '12px', fontWeight: '900' }}>{new Date().toLocaleDateString('vi-VN')}</div>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
            {/* TEMPLATE SELECTION MODAL */}
            {
                showTemplateModal && (
                    <div className="fixed inset-0 z-[9999] bg-black/50 flex items-center justify-center p-4">
                        <div className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in duration-200">
                            <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                                <h3 className="font-bold text-gray-900">Chọn Mẫu Hợp Đồng</h3>
                                <button onClick={() => setShowTemplateModal(false)} className="text-gray-400 hover:text-gray-600">
                                    <X size={20} />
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
                                                {templates.map(t => (
                                                    <option key={t.id} value={t.id}>{t.name}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div className="bg-blue-50 p-3 rounded text-xs text-blue-800">
                                            File Word sẽ được tạo tự động dựa trên thông tin hợp đồng và hồ sơ lao động.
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
                                        <button
                                            onClick={() => {
                                                setShowTemplateModal(false);
                                                navigate('/templates');
                                            }}
                                            className="text-primary font-bold text-sm hover:underline"
                                        >
                                            Quản lý mẫu
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )
            }
        </>
    );
};

export default LaborerDetail;
