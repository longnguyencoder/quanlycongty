import React, { useState, useEffect } from 'react';
import client from '../api/client';
import { FileText, Upload, Trash2, Download, Plus, Edit } from 'lucide-react';

const ContractTemplates = () => {
    const [templates, setTemplates] = useState([]);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [showUploadModal, setShowUploadModal] = useState(false);
    const [editingTemplate, setEditingTemplate] = useState(null); // Track editing item

    // Form state
    const [newTemplateName, setNewTemplateName] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('');
    const [selectedFile, setSelectedFile] = useState(null);

    useEffect(() => {
        fetchTemplates();
    }, []);

    const fetchTemplates = async () => {
        try {
            setLoading(true);
            const res = await client.get('/templates/');
            setTemplates(res.data);
        } catch (error) {
            console.error("Failed to fetch templates", error);
        } finally {
            setLoading(false);
        }
    };

    const handleFileChange = (e) => {
        if (e.target.files && e.target.files[0]) {
            setSelectedFile(e.target.files[0]);
        }
    };

    const handleOpenModal = (template = null) => {
        if (template) {
            setEditingTemplate(template);
            setNewTemplateName(template.name);
            setSelectedCategory(template.category || '');
        } else {
            setEditingTemplate(null);
            setNewTemplateName('');
            setSelectedCategory('');
        }
        setSelectedFile(null);
        setShowUploadModal(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!newTemplateName) return;
        // For update: file is optional via UI, but if not selected, we just don't send it? 
        // Backend handles file=None. Frontend needs to handle FormData appropriately.
        // But for Create: file is required.

        if (!editingTemplate && !selectedFile) {
            alert("Vui lòng chọn file mẫu!");
            return;
        }

        try {
            setUploading(true);
            const formData = new FormData();
            formData.append('name', newTemplateName);
            if (selectedCategory) {
                formData.append('category', selectedCategory);
            }
            if (selectedFile) {
                formData.append('file', selectedFile);
            }

            if (editingTemplate) {
                await client.put(`/templates/${editingTemplate.id}`, formData, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                });
            } else {
                await client.post('/templates/upload', formData, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                });
            }

            // Reset and refresh
            setShowUploadModal(false);
            setNewTemplateName('');
            setSelectedFile(null);
            setEditingTemplate(null);
            fetchTemplates();
        } catch (error) {
            console.error("Action failed", error);
            alert("Thao tác thất bại!");
        } finally {
            setUploading(false);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm("Bạn có chắc chắn muốn xóa mẫu hợp đồng này?")) return;
        try {
            await client.delete(`/templates/${id}`);
            fetchTemplates();
        } catch (error) {
            console.error("Delete failed", error);
            alert("Xóa thất bại");
        }
    };

    return (
        <div className="p-6 max-w-7xl mx-auto">
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Mẫu Hợp Đồng</h1>
                    <p className="text-gray-500 text-sm mt-1">Quản lý các mẫu hợp đồng soạn thảo (Word/.docx)</p>
                </div>
                <button
                    onClick={() => handleOpenModal(null)}
                    className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark transition-all font-bold shadow-sm"
                >
                    <Plus size={18} />
                    Thêm Mẫu Mới
                </button>
            </div>

            {loading ? (
                <div className="flex justify-center py-12">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {templates.length > 0 ? (
                        templates.map((tpl) => (
                            <div key={tpl.id} className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 hover:shadow-md transition-all group">
                                <div className="flex items-start justify-between mb-4">
                                    <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center">
                                        <FileText size={24} />
                                    </div>
                                    <div className="flex gap-1">
                                        <button
                                            onClick={() => handleOpenModal(tpl)}
                                            className="text-gray-400 hover:text-primary transition-colors p-2"
                                            title="Chỉnh sửa"
                                        >
                                            <Edit size={18} />
                                        </button>
                                        <button
                                            onClick={() => handleDelete(tpl.id)}
                                            className="text-gray-400 hover:text-red-500 transition-colors p-2"
                                            title="Xóa"
                                        >
                                            <Trash2 size={18} />
                                        </button>
                                    </div>
                                </div>
                                <h3 className="font-bold text-gray-900 mb-1">{tpl.name}</h3>
                                {tpl.category && (
                                    <div className="text-[10px] font-bold text-primary bg-primary/5 px-2 py-0.5 rounded border border-primary/10 w-fit mb-3 uppercase tracking-wider">
                                        {tpl.category === 'TWO_PARTY' ? '2 Bên' :
                                            tpl.category === 'THREE_PARTY' ? '3 Bên' :
                                                tpl.category === 'BILINGUAL' ? 'Song ngữ' :
                                                    tpl.category === 'REGULAR' ? 'Thường xuyên' : tpl.category}
                                    </div>
                                )}
                                <p className="text-xs text-gray-500 mb-4 truncate">{tpl.filename}</p>
                                <div className="text-[10px] text-gray-400 uppercase tracking-wider font-bold pt-4 border-t border-gray-100 flex justify-between">
                                    <span>WORD DOCX</span>
                                    <span>{new Date(tpl.created_at).toLocaleDateString('vi-VN')}</span>
                                </div>
                            </div>
                        ))
                    ) : (
                        <div className="col-span-full text-center py-12 bg-gray-50 rounded-xl border-dashed border-2 border-gray-200">
                            <FileText size={48} className="mx-auto text-gray-300 mb-4" />
                            <h3 className="text-gray-900 font-bold mb-1">Chưa có mẫu nào</h3>
                            <p className="text-gray-500 text-sm">Tải lên file .docx để bắt đầu sử dụng template</p>
                        </div>
                    )}
                </div>
            )}

            {/* Upload/Edit Modal */}
            {showUploadModal && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="p-6 border-b border-gray-100">
                            <h3 className="text-lg font-bold text-gray-900">{editingTemplate ? 'Cập nhật mẫu hợp đồng' : 'Tải lên mẫu hợp đồng mới'}</h3>
                        </div>
                        <form onSubmit={handleSubmit} className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">Tên mẫu</label>
                                <input
                                    type="text"
                                    value={newTemplateName}
                                    onChange={(e) => setNewTemplateName(e.target.value)}
                                    placeholder="Ví dụ: Hợp đồng thử việc..."
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none font-bold"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">Phân loại mẫu</label>
                                <select
                                    value={selectedCategory}
                                    onChange={(e) => setSelectedCategory(e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none font-bold"
                                    required
                                >
                                    <option value="">-- Chọn loại mẫu --</option>
                                    <option value="TWO_PARTY">Hợp đồng 2 bên</option>
                                    <option value="THREE_PARTY">Hợp đồng 3 bên</option>
                                    <option value="BILINGUAL">Hợp đồng song ngữ</option>
                                    <option value="REGULAR">Hợp đồng thường xuyên</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">
                                    File Word (.docx) {editingTemplate && <span className="text-gray-400 font-normal ml-1">(Chỉ chọn nếu muốn thay file mới)</span>}
                                </label>
                                <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:bg-gray-50 transition-colors cursor-pointer relative">
                                    <input
                                        type="file"
                                        accept=".docx"
                                        onChange={handleFileChange}
                                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                        required={!editingTemplate} // Required only for new
                                    />
                                    <Upload size={24} className="mx-auto text-gray-400 mb-2" />
                                    <p className="text-sm font-medium text-gray-600">
                                        {selectedFile ? selectedFile.name : (editingTemplate ? "Giữ nguyên file cũ" : "Nhấp để chọn file")}
                                    </p>
                                    <p className="text-xs text-gray-400 mt-1">Chỉ hỗ trợ file .docx</p>
                                </div>
                            </div>

                            <div className="bg-blue-50 p-4 rounded-lg text-xs text-blue-800 space-y-1">
                                <p className="font-bold">Các biến hỗ trợ trong file Word:</p>
                                <ul className="list-disc pl-4 space-y-0.5 opacity-80">
                                    <li><code>{'{'}{'{'}contract_code{'}'}{'}'}</code>: Mã hợp đồng</li>
                                    <li><code>{'{'}{'{'}laborer_name{'}'}{'}'}</code>: Tên lao động</li>
                                    <li><code>{'{'}{'{'}contract_value{'}'}{'}'}</code>: Giá trị HĐ</li>
                                    <li><code>{'{'}{'{'}today{'}'}{'}'}</code>: Ngày hiện tại</li>
                                </ul>
                            </div>

                            <div className="flex justify-end gap-3 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setShowUploadModal(false)}
                                    className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg font-bold text-sm"
                                >
                                    Hủy
                                </button>
                                <button
                                    type="submit"
                                    disabled={uploading}
                                    className="px-6 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark font-bold text-sm flex items-center gap-2 disabled:opacity-70"
                                >
                                    {uploading && <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full"></div>}
                                    {uploading ? 'Đang lưu...' : (editingTemplate ? 'Cập nhật' : 'Tải lên')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ContractTemplates;
