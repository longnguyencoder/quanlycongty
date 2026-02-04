import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import {
    Calendar,
    Plus,
    Check,
    X,
    Clock,
    User,
    Filter,
    FileText,
    Download,
    Edit // Import Edit icon
} from 'lucide-react';
import CreateEventModal from '../components/CreateEventModal';

const OfficeEvents = () => {
    const { user } = useAuth();
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [filter, setFilter] = useState('all');
    const [showCreateModal, setShowCreateModal] = useState(false); // Add state for modal
    const [editingEvent, setEditingEvent] = useState(null); // Add state for editing

    // ... (existing code)

    const handleEdit = (event) => {
        setEditingEvent(event);
        setShowCreateModal(true);
    };



    const userRole = user?.role || '';
    const isAdmin = userRole === 'SUPER_ADMIN';

    const fetchEvents = async () => {
        try {
            setLoading(true);
            let endpoint = '/office-events/my-events';
            const params = {};

            // Super Admin sees all events or pending
            if (userRole === 'SUPER_ADMIN') {
                if (filter === 'pending') {
                    endpoint = '/office-events/pending';
                } else if (filter !== 'all') {
                    endpoint = '/office-events/';
                    params.status = filter.toUpperCase();
                } else {
                    endpoint = '/office-events/';
                }
            } else {
                // User/Admin sees own events filtered by status
                if (filter !== 'all') {
                    params.status = filter.toUpperCase();
                }
            }

            const { data } = await api.get(endpoint, { params });
            setEvents(data);
            setError(null);
        } catch (error) {
            console.error('Failed to fetch events', error);
            setError('Không thể tải danh sách sự kiện');
        } finally {
            setLoading(false);
        }
    };

    // Initial fetch
    useEffect(() => {
        if (user) {
            fetchEvents();
        }
    }, [filter, userRole, user]);

    // Polling for realtime updates (every 10 seconds)
    useEffect(() => {
        if (!user) return;

        const interval = setInterval(() => {
            const silentFetch = async () => {
                try {
                    let endpoint = '/office-events/my-events';
                    const params = {};
                    if (userRole === 'SUPER_ADMIN') {
                        if (filter === 'pending') endpoint = '/office-events/pending';
                        else if (filter !== 'all') { endpoint = '/office-events/'; params.status = filter.toUpperCase(); }
                        else endpoint = '/office-events/';
                    } else {
                        if (filter !== 'all') params.status = filter.toUpperCase();
                    }
                    const { data } = await api.get(endpoint, { params });
                    setEvents(data);
                } catch (err) { console.error("Silent refresh failed", err); }
            };
            silentFetch();
        }, 10000);

        return () => clearInterval(interval);
    }, [filter, userRole, user]);

    const handleApprove = async (eventId) => {
        try {
            await api.post(`/office-events/${eventId}/approve`, {
                admin_note: 'Đã duyệt'
            });
            fetchEvents();
        } catch (error) {
            alert(error.response?.data?.detail || 'Có lỗi xảy ra');
        }
    };

    const handleReject = async (eventId) => {
        const reason = prompt('Nhập lý do từ chối:');
        if (!reason) return;

        try {
            await api.post(`/office-events/${eventId}/reject`, {
                admin_note: reason
            });
            fetchEvents();
        } catch (error) {
            alert(error.response?.data?.detail || 'Có lỗi xảy ra');
        }
    };

    const handleCancel = async (eventId) => {
        if (!confirm('Bạn có chắc muốn hủy sự kiện này?')) return;

        try {
            await api.delete(`/office-events/${eventId}`);
            fetchEvents();
        } catch (error) {
            alert(error.response?.data?.detail || 'Có lỗi xảy ra');
        }
    };

    const getStatusBadge = (status) => {
        const badges = {
            PENDING: { bg: 'bg-yellow-100', text: 'text-yellow-700', label: 'Chờ duyệt' },
            APPROVED: { bg: 'bg-green-100', text: 'text-green-700', label: 'Đã duyệt' },
            REJECTED: { bg: 'bg-red-100', text: 'text-red-700', label: 'Từ chối' },
            CANCELLED: { bg: 'bg-gray-100', text: 'text-gray-700', label: 'Đã hủy' }
        };
        const badge = badges[status] || badges.PENDING;
        return (
            <span className={`px-2 py-1 rounded text-xs font-bold ${badge.bg} ${badge.text}`}>
                {badge.label}
            </span>
        );
    };

    const getEventTypeLabel = (type) => {
        const types = {
            LEAVE: 'Nghỉ phép',
            SICK_LEAVE: 'Nghỉ ốm',
            BUSINESS_TRIP: 'Công tác',
            REMOTE_WORK: 'Làm từ xa',
            TRAINING: 'Đào tạo',
            OTHER: 'Khác'
        };
        return types[type] || type;
    };

    return (
        <div className="p-6 max-w-7xl mx-auto">
            {/* Header */}
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                        <FileText className="text-primary" size={24} />
                        Quản lý Sự kiện Văn phòng
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">
                        {isAdmin ? 'Xem và duyệt sự kiện' : 'Xem sự kiện của bạn'}
                    </p>
                </div>
                <button
                    onClick={() => {
                        setEditingEvent(null);
                        setShowCreateModal(true);
                    }}
                    className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors flex items-center gap-2 font-bold shadow-md"
                >
                    <Plus size={20} />
                    Tạo sự kiện
                </button>
            </div>

            {/* DEBUG INFO - REMOVE LATER */}
            <div className="bg-yellow-50 p-2 mb-4 text-xs font-mono border border-yellow-200 rounded">
                DEBUG: Role="{userRole}" | IsAdmin={isAdmin.toString()} | Events={events.length} | UserID={user?.id}
                {error && <div className="text-red-500 font-bold mt-1">ERROR: {typeof error === 'string' ? error : JSON.stringify(error)}</div>}
            </div>


            {/* Filters */}
            <div className="flex gap-2 mb-6">
                <button
                    onClick={() => setFilter('all')}
                    className={`px-4 py-2 rounded-lg font-bold text-sm transition-colors ${filter === 'all'
                        ? 'bg-primary text-white'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                >
                    Tất cả
                </button>
                {isAdmin && (
                    <button
                        onClick={() => setFilter('pending')}
                        className={`px-4 py-2 rounded-lg font-bold text-sm transition-colors ${filter === 'pending'
                            ? 'bg-yellow-500 text-white'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                            }`}
                    >
                        Chờ duyệt
                    </button>
                )}
                <button
                    onClick={() => setFilter('approved')}
                    className={`px-4 py-2 rounded-lg font-bold text-sm transition-colors ${filter === 'approved'
                        ? 'bg-green-500 text-white'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                >
                    Đã duyệt
                </button>
                <button
                    onClick={() => setFilter('rejected')}
                    className={`px-4 py-2 rounded-lg font-bold text-sm transition-colors ${filter === 'rejected'
                        ? 'bg-red-500 text-white'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                >
                    Từ chối
                </button>
            </div>

            {/* Events List */}
            {loading ? (
                <div className="flex justify-center items-center py-12">
                    <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin"></div>
                </div>
            ) : events.length === 0 ? (
                <div className="text-center py-12 bg-gray-50 rounded-lg">
                    <Calendar className="mx-auto text-gray-400 mb-3" size={48} />
                    <p className="text-gray-500">Không có sự kiện nào</p>
                </div>
            ) : (
                <div className="space-y-4">
                    {events.map((event) => (
                        <div
                            key={event.id}
                            className="bg-white border border-gray-200 rounded-lg p-6 hover:shadow-md transition-shadow"
                        >
                            <div className="flex justify-between items-start mb-4">
                                <div className="flex-1">
                                    <div className="flex items-center gap-3 mb-2">
                                        <h3 className="text-lg font-bold text-gray-900">{event.title}</h3>
                                        {getStatusBadge(event.status)}
                                    </div>
                                    <div className="flex items-center gap-4 text-sm text-gray-600">
                                        <span className="flex items-center gap-1">
                                            <User size={16} />
                                            {event.creator_name}
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <Calendar size={16} />
                                            {getEventTypeLabel(event.event_type)}
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <Clock size={16} />
                                            {new Date(event.start_date).toLocaleDateString('vi-VN')} - {new Date(event.end_date).toLocaleDateString('vi-VN')}
                                        </span>
                                    </div>
                                </div>

                                {/* Actions */}
                                {/* Super Admin Actions - Status Based */}
                                {isAdmin && (
                                    <div className="flex gap-2 mb-2">
                                        {/* Status: PENDING - Show both */}
                                        {event.status === 'PENDING' && (
                                            <>
                                                <button
                                                    onClick={() => handleApprove(event.id)}
                                                    className="px-3 py-1 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors flex items-center gap-1 text-sm font-bold"
                                                >
                                                    <Check size={16} />
                                                    Duyệt
                                                </button>
                                                <button
                                                    onClick={() => handleReject(event.id)}
                                                    className="px-3 py-1 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors flex items-center gap-1 text-sm font-bold"
                                                >
                                                    <X size={16} />
                                                    Từ chối
                                                </button>
                                            </>
                                        )}

                                        {/* Status: APPROVED - Show Reject (Revoke) */}
                                        {event.status === 'APPROVED' && (
                                            <button
                                                onClick={() => handleReject(event.id)}
                                                className="px-3 py-1 bg-gray-500 text-white rounded-lg hover:bg-red-500 hover:text-white transition-colors flex items-center gap-1 text-sm font-bold shadow-sm border border-gray-200"
                                                title="Hủy duyệt / Từ chối"
                                            >
                                                <X size={16} />
                                                Hủy duyệt
                                            </button>
                                        )}

                                        {/* Status: REJECTED or CANCELLED - Show Approve (Reconsider) */}
                                        {(event.status === 'REJECTED' || event.status === 'CANCELLED') && (
                                            <button
                                                onClick={() => handleApprove(event.id)}
                                                className="px-3 py-1 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors flex items-center gap-1 text-sm font-bold"
                                                title="Duyệt lại"
                                            >
                                                <Check size={16} />
                                                Duyệt lại
                                            </button>
                                        )}
                                    </div>
                                )}

                                {!isAdmin && event.status === 'PENDING' && (
                                    <button
                                        onClick={() => handleCancel(event.id)}
                                        className="px-3 py-1 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors text-sm font-bold"
                                    >
                                        Hủy
                                    </button>
                                )}

                                {/* Super Admin Actions - Always Show */}
                                {isAdmin && (
                                    <div className="flex gap-2 ml-2">
                                        <button
                                            onClick={() => handleEdit(event)}
                                            className="p-1 bg-gray-200 text-gray-600 rounded-lg hover:bg-blue-500 hover:text-white transition-colors"
                                            title="Sửa sự kiện"
                                        >
                                            <Edit size={16} />
                                        </button>
                                        <button
                                            onClick={() => handleCancel(event.id)}
                                            className="p-1 bg-gray-200 text-gray-600 rounded-lg hover:bg-red-500 hover:text-white transition-colors"
                                            title="Xóa sự kiện"
                                        >
                                            <X size={16} />
                                        </button>
                                    </div>
                                )}
                            </div>

                            {event.description && (
                                <p className="text-sm text-gray-700 mb-3">{event.description}</p>
                            )}

                            {event.admin_note && (
                                <div className="mt-3 p-3 bg-gray-50 rounded-lg">
                                    <p className="text-xs font-bold text-gray-500 mb-1">Ghi chú từ Admin:</p>
                                    <p className="text-sm text-gray-700">{event.admin_note}</p>
                                </div>
                            )}

                            {event.attachment_url && (
                                <a
                                    href={event.attachment_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-2 mt-3 text-sm text-primary hover:underline"
                                >
                                    <Download size={16} />
                                    Xem file đính kèm
                                </a>
                            )}
                        </div>
                    ))}
                </div>
            )}

            <CreateEventModal
                isOpen={showCreateModal}
                onClose={() => {
                    setShowCreateModal(false);
                    setEditingEvent(null);
                }}
                onSuccess={() => {
                    fetchEvents();
                    setEditingEvent(null);
                }}
                initialData={editingEvent}
            />
        </div>
    );
};

export default OfficeEvents;
