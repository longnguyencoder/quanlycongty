import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import { X, Upload, Calendar, FileText, Users } from 'lucide-react';

const CreateEventModal = ({ isOpen, onClose, onSuccess, initialData = null }) => {
    const { user } = useAuth();
    const isAdmin = user?.role === 'SUPER_ADMIN';

    const [formData, setFormData] = useState({
        title: '',
        event_type: 'LEAVE',
        description: '',
        start_date: '',
        end_date: ''
    });
    const [inviteAll, setInviteAll] = useState(false);
    const [file, setFile] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const eventTypes = [
        { value: 'LEAVE', label: 'Nghỉ phép' },
        { value: 'SICK_LEAVE', label: 'Nghỉ ốm' },
        { value: 'BUSINESS_TRIP', label: 'Công tác' },
        { value: 'REMOTE_WORK', label: 'Làm từ xa' },
        { value: 'TRAINING', label: 'Đào tạo' },
        { value: 'PARTY', label: 'Tiệc / Liên hoan' },
        { value: 'MEETING', label: 'Họp công ty' },
        { value: 'OTHER', label: 'Khác' }
    ];

    // Populate form if initialData provided
    useEffect(() => {
        if (isOpen && initialData) {
            setFormData({
                title: initialData.title,
                event_type: initialData.event_type,
                description: initialData.description || '',
                start_date: initialData.start_date.split('T')[0],
                end_date: initialData.end_date.split('T')[0]
            });
            setInviteAll(false); // Reset/Default for edit? Typically invite logic is on create.
        } else if (isOpen) {
            // Reset if opening new
            setFormData({
                title: '',
                event_type: 'LEAVE',
                description: '',
                start_date: '',
                end_date: ''
            });
            setInviteAll(false);
            setFile(null);
        }
    }, [isOpen, initialData]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            // Validate dates
            if (new Date(formData.end_date) < new Date(formData.start_date)) {
                setError('Ngày kết thúc phải sau ngày bắt đầu');
                setLoading(false);
                return;
            }

            // Prepare data
            // Force UTC noon to avoid timezone shifts
            const startStr = `${formData.start_date}T12:00:00Z`;
            const endStr = `${formData.end_date}T12:00:00Z`;

            const eventData = {
                ...formData,
                start_date: new Date(startStr).toISOString(),
                end_date: new Date(endStr).toISOString(),
                invite_all: inviteAll // Include invitation flag
            };

            let response;
            if (initialData) {
                // Update existing
                response = await api.put(`/office-events/${initialData.id}`, eventData);
            } else {
                // Create new
                response = await api.post('/office-events/', eventData);
            }

            // Upload/Update file if selected
            if (file && response.data.id) {
                const fileFormData = new FormData();
                fileFormData.append('file', file);
                await api.post(`/office-events/${response.data.id}/upload`, fileFormData, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });
            }

            setFormData({
                title: '',
                event_type: 'LEAVE',
                description: '',
                start_date: '',
                end_date: ''
            });
            setFile(null);

            onSuccess();
            onClose();
        } catch (err) {
            setError(err.response?.data?.detail || 'Có lỗi xảy ra');
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
            <div className="bg-white w-full max-w-2xl rounded-xl shadow-xl overflow-hidden animate-in zoom-in-95">
                {/* Header */}
                <div className="p-6 border-b border-gray-200 bg-gradient-to-r from-primary/5 to-primary/10">
                    <div className="flex justify-between items-center">
                        <div className="flex items-center gap-3">
                            <Calendar className="text-primary" size={24} />
                            <h2 className="text-xl font-bold text-gray-900">
                                {initialData ? 'Cập nhật sự kiện' : 'Tạo sự kiện mới'}
                            </h2>
                        </div>
                        <button
                            onClick={onClose}
                            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                        >
                            <X size={20} />
                        </button>
                    </div>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="p-6 space-y-6">
                    {error && (
                        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                            {error}
                        </div>
                    )}

                    {/* Event Type */}
                    <div>
                        <label className="block text-sm font-bold text-gray-700 mb-2">
                            Loại sự kiện <span className="text-red-500">*</span>
                        </label>
                        <select
                            value={formData.event_type}
                            onChange={(e) => setFormData({ ...formData, event_type: e.target.value })}
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                            required
                        >
                            {eventTypes.map(type => (
                                <option key={type.value} value={type.value}>{type.label}</option>
                            ))}
                        </select>
                    </div>

                    {/* Title */}
                    <div>
                        <label className="block text-sm font-bold text-gray-700 mb-2">
                            Tiêu đề <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={formData.title}
                            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                            placeholder="VD: Xin nghỉ phép năm"
                            required
                        />
                    </div>

                    {/* Dates */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-bold text-gray-700 mb-2">
                                Từ ngày <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="date"
                                value={formData.start_date}
                                onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-bold text-gray-700 mb-2">
                                Đến ngày <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="date"
                                value={formData.end_date}
                                onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                                required
                            />
                        </div>
                    </div>

                    {/* Description */}
                    <div>
                        <label className="block text-sm font-bold text-gray-700 mb-2">
                            Mô tả / Lý do
                        </label>
                        <textarea
                            value={formData.description}
                            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                            rows={3}
                            placeholder="Mô tả chi tiết về sự kiện..."
                        />
                    </div>

                    {/* Invite Option (Director Only) */}
                    {isAdmin && !initialData && (
                        <div className="flex items-center gap-3 p-3 bg-blue-50 rounded-lg border border-blue-100">
                            <input
                                type="checkbox"
                                id="inviteAll"
                                checked={inviteAll}
                                onChange={(e) => setInviteAll(e.target.checked)}
                                className="w-5 h-5 text-primary border-gray-300 rounded focus:ring-primary cursor-pointer"
                            />
                            <label htmlFor="inviteAll" className="flex items-center gap-2 cursor-pointer select-none">
                                <Users size={18} className="text-blue-600" />
                                <span className="font-bold text-gray-700">Mời toàn bộ nhân viên tham gia</span>
                            </label>
                        </div>
                    )}

                    {/* File Upload */}
                    <div>
                        <label className="block text-sm font-bold text-gray-700 mb-2">
                            File đính kèm
                        </label>
                        <div className="flex items-center gap-3">
                            <label className="flex-1 flex items-center gap-2 px-4 py-2 border-2 border-dashed border-gray-300 rounded-lg hover:border-primary cursor-pointer transition-colors">
                                <Upload size={20} className="text-gray-400" />
                                <span className="text-sm text-gray-600">
                                    {file ? file.name : (initialData?.attachment_url ? 'Thay đổi file đính kèm' : 'Chọn file (đơn xin nghỉ, giấy khám...)')}
                                </span>
                                <input
                                    type="file"
                                    onChange={(e) => setFile(e.target.files[0])}
                                    className="hidden"
                                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                                />
                            </label>
                            {file && (
                                <button
                                    type="button"
                                    onClick={() => setFile(null)}
                                    className="px-3 py-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                >
                                    Xóa
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="flex gap-3 pt-4 border-t border-gray-200">
                        <button
                            type="button"
                            onClick={onClose}
                            className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg font-bold hover:bg-gray-50 transition-colors"
                        >
                            Hủy
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className="flex-1 px-4 py-2 bg-primary text-white rounded-lg font-bold hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {loading ? 'Đang gửi...' : (initialData ? 'Cập nhật' : 'Gửi yêu cầu')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default CreateEventModal;
