import React, { useState, useEffect } from 'react';
import api from '../api/client';
import {
    Calendar as CalendarIcon,
    ChevronLeft,
    ChevronRight,
    Plus,
    Clock,
    User,
    Briefcase,
    Search,
    Filter
} from 'lucide-react';
import CreateEventModal from '../components/CreateEventModal';
import { useAuth } from '../contexts/AuthContext';


const CalendarView = () => {
    const { user } = useAuth();
    const [currentDate, setCurrentDate] = useState(new Date());
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(false);
    const [selectedEvent, setSelectedEvent] = useState(null);
    const [showCreateModal, setShowCreateModal] = useState(false);

    const handleRespond = async (eventId, status) => {
        try {
            await api.post(`/office-events/${eventId}/respond`, null, {
                params: { status }
            });
            // Refresh events and update selected event to reflect changes
            fetchEvents();
            // Optimistically update selected event
            setSelectedEvent(prev => ({
                ...prev,
                participant_info: prev.participant_info.map(p =>
                    p.user_id === user.id ? { ...p, status } : p
                )
            }));
        } catch (error) {
            console.error("Response failed", error);
            alert("Có lỗi khi gửi phản hồi: " + (error.response?.data?.detail || error.message));
        }
    };

    const monthNames = [
        "Tháng 1", "Tháng 2", "Tháng 3", "Tháng 4", "Tháng 5", "Tháng 6",
        "Tháng 7", "Tháng 8", "Tháng 9", "Tháng 10", "Tháng 11", "Tháng 12"
    ];

    const daysOfWeek = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

    useEffect(() => {
        fetchEvents();
    }, [currentDate]);

    const fetchEvents = async () => {
        setLoading(true);
        try {
            const firstDay = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
            const lastDay = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);

            const response = await api.get('/calendar/events', {
                params: {
                    start: firstDay.toISOString(),
                    end: lastDay.toISOString()
                }
            });
            setEvents(response.data);
        } catch (error) {
            console.error("Failed to fetch calendar events", error);
        } finally {
            setLoading(false);
        }
    };

    // Polling for calendar updates (every 30 seconds)
    useEffect(() => {
        const interval = setInterval(() => {
            const silentFetch = async () => {
                try {
                    const firstDay = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
                    const lastDay = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);

                    const response = await api.get('/calendar/events', {
                        params: {
                            start: firstDay.toISOString(),
                            end: lastDay.toISOString()
                        }
                    });
                    setEvents(response.data);
                } catch (err) { console.error("Calendar silent refresh failed", err); }
            };
            silentFetch();
        }, 30000);

        return () => clearInterval(interval);
    }, [currentDate]);


    const getDaysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();
    const getFirstDayOfMonth = (year, month) => {
        const day = new Date(year, month, 1).getDay();
        return day === 0 ? 6 : day - 1; // Adjust for T2 start
    };

    const prevMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
    const nextMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));

    const days = [];
    const daysInMonth = getDaysInMonth(currentDate.getFullYear(), currentDate.getMonth());
    const firstDay = getFirstDayOfMonth(currentDate.getFullYear(), currentDate.getMonth());

    // Padding for previous month
    for (let i = 0; i < firstDay; i++) {
        days.push({ day: '', currentMonth: false });
    }

    // Days of current month
    for (let i = 1; i <= daysInMonth; i++) {
        // Create date object for the specific day
        const d = new Date(currentDate.getFullYear(), currentDate.getMonth(), i);
        // Format as YYYY-MM-DD using local time to avoid UTC shift
        const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const dayEvents = events.filter(e => {
            const start = e.start.split('T')[0];
            const end = e.end ? e.end.split('T')[0] : '9999-12-31';
            return dateStr >= start && dateStr <= end;
        });
        days.push({ day: i, currentMonth: true, date: dateStr, events: dayEvents });
    }

    return (
        <div className="p-6 max-w-7xl mx-auto pb-24 font-sans focus-within:outline-none">
            {/* Header Section */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
                <div className="space-y-1">
                    <h1 className="text-2xl font-bold text-gray-900 tracking-tight flex items-center gap-2">
                        <CalendarIcon className="text-primary" size={24} />
                        Lịch Văn phòng
                    </h1>
                    <p className="text-gray-500 font-medium text-sm text-[10px] uppercase tracking-widest">Quản lý sự kiện & Nghỉ phép</p>
                </div>

                <div className="flex items-center gap-3">
                    <button
                        onClick={() => setShowCreateModal(true)}
                        className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg font-bold text-xs uppercase tracking-widest hover:bg-primary/90 transition-all shadow-md"
                    >
                        <Plus size={18} />
                        Tạo sự kiện
                    </button>

                    <div className="flex items-center gap-2 bg-white p-1 rounded-lg shadow-sm border border-gray-200">
                        <button onClick={prevMonth} className="p-2 hover:bg-gray-50 rounded text-gray-600 transition-all">
                            <ChevronLeft size={20} />
                        </button>
                        <div className="px-4 py-1 text-sm font-bold text-gray-900 min-w-[140px] text-center uppercase tracking-wide">
                            {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
                        </div>
                        <button onClick={nextMonth} className="p-2 hover:bg-gray-50 rounded text-gray-600 transition-all">
                            <ChevronRight size={20} />
                        </button>
                    </div>
                </div>
            </div>

            {/* Calendar Grid Container */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden relative">
                {loading && (
                    <div className="absolute inset-0 bg-white/60 backdrop-blur-[1px] z-10 flex flex-col items-center justify-center gap-3">
                        <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin"></div>
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest animate-pulse">Đang cập nhật lịch...</span>
                    </div>
                )}

                {/* Weekdays Header */}
                <div className="grid grid-cols-7 border-b border-gray-100 bg-gray-50/50">
                    {daysOfWeek.map(day => (
                        <div key={day} className="p-4 text-center text-[10px] font-bold text-gray-400 uppercase tracking-[0.2em]">{day}</div>
                    ))}
                </div>

                {/* Days Grid */}
                <div className="grid grid-cols-7">
                    {days.map((d, i) => (
                        <div
                            key={i}
                            className={`min-h-[140px] p-3 border-r border-b border-gray-100 transition-all hover:bg-gray-50 group flex flex-col overflow-hidden ${!d.currentMonth ? 'bg-gray-50/30' : 'bg-white'}`}
                        >
                            <div className="flex justify-between items-start mb-2">
                                <span className={`text-base font-bold ${d.currentMonth ? 'text-gray-900' : 'text-gray-300'}`}>
                                    {d.day}
                                </span>
                                {d.date === new Date().toISOString().split('T')[0] && (
                                    <span className="w-1.5 h-1.5 bg-primary rounded-full shadow-[0_0_8px_rgba(var(--primary-rgb),0.6)] animate-pulse"></span>
                                )}
                            </div>

                            <div className="space-y-1">
                                {d.events?.map((e, idx) => (
                                    <div
                                        key={idx}
                                        onClick={() => setSelectedEvent(e)}
                                        className={`px-2 py-1 rounded border-l-2 text-[9px] font-bold uppercase tracking-tight cursor-pointer transition-all hover:opacity-80 active:scale-95 shadow-sm truncate ${e.status === 'APPROVED'
                                            ? 'bg-green-50 text-green-700 border-green-400'
                                            : e.status === 'PENDING'
                                                ? 'bg-yellow-50 text-yellow-700 border-yellow-400'
                                                : e.status === 'REJECTED'
                                                    ? 'bg-red-50 text-red-700 border-red-400'
                                                    : 'bg-gray-50 text-gray-700 border-gray-400'
                                            }`}
                                    >
                                        {e.title}
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Event Detail Modal */}
            {selectedEvent && (
                <div
                    className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300"
                    onClick={() => setSelectedEvent(null)}
                >
                    <div
                        className="bg-white w-full max-w-lg rounded-xl shadow-xl overflow-hidden animate-in zoom-in-95"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className={`p-8 border-b border-gray-100 ${selectedEvent.status === 'APPROVED' ? 'bg-green-50/30' :
                            selectedEvent.status === 'PENDING' ? 'bg-yellow-50/30' :
                                selectedEvent.status === 'REJECTED' ? 'bg-red-50/30' : 'bg-gray-50/30'
                            }`}>
                            <div className="flex justify-between items-start mb-4">
                                <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-widest ${selectedEvent.status === 'APPROVED' ? 'bg-green-100 text-green-700' :
                                    selectedEvent.status === 'PENDING' ? 'bg-yellow-100 text-yellow-700' :
                                        selectedEvent.status === 'REJECTED' ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-700'
                                    }`}>
                                    {selectedEvent.status === 'APPROVED' ? 'Đã duyệt' :
                                        selectedEvent.status === 'PENDING' ? 'Chờ duyệt' :
                                            selectedEvent.status === 'REJECTED' ? 'Từ chối' : 'Đã hủy'}
                                </span>
                                <button onClick={() => setSelectedEvent(null)} className="p-2 text-gray-400 hover:text-gray-900 transition-colors">
                                    <Plus size={20} className="rotate-45" />
                                </button>
                            </div>
                            <h2 className="text-xl font-bold text-gray-900 leading-tight tracking-tight">{selectedEvent.title}</h2>
                        </div>

                        <div className="p-8 space-y-6">
                            <div className="grid grid-cols-2 gap-6">
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block">Người tạo</label>
                                    <div className="flex items-center gap-2 font-bold text-gray-800 text-sm">
                                        <User size={16} className="text-primary" />
                                        {selectedEvent.creator_name}
                                    </div>
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block">Loại sự kiện</label>
                                    <div className="flex items-center gap-2 font-bold text-gray-800 text-sm">
                                        <Briefcase size={16} className="text-secondary" />
                                        {selectedEvent.type === 'LEAVE' ? 'Nghỉ phép' :
                                            selectedEvent.type === 'SICK_LEAVE' ? 'Nghỉ ốm' :
                                                selectedEvent.type === 'BUSINESS_TRIP' ? 'Công tác' :
                                                    selectedEvent.type === 'REMOTE_WORK' ? 'Làm từ xa' :
                                                        selectedEvent.type === 'TRAINING' ? 'Đào tạo' :
                                                            selectedEvent.type === 'PARTY' ? 'Tiệc / Liên hoan' :
                                                                selectedEvent.type === 'MEETING' ? 'Họp công ty' : 'Khác'}
                                    </div>
                                </div>
                            </div>

                            {/* Participant Stats */}
                            {selectedEvent.participant_info && selectedEvent.participant_info.length > 0 && (
                                <div className="pt-4 border-t border-gray-100">
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-2">Thống kê tham gia</label>
                                    <div className="flex gap-4">
                                        <div className="flex items-center gap-2 text-green-600 bg-green-50 px-3 py-1.5 rounded-lg border border-green-100">
                                            <span className="text-xs font-bold">Tham gia</span>
                                            <span className="text-sm font-black">{selectedEvent.participant_info.filter(p => p.status === 'APPROVED').length}</span>
                                        </div>
                                        <div className="flex items-center gap-2 text-red-600 bg-red-50 px-3 py-1.5 rounded-lg border border-red-100">
                                            <span className="text-xs font-bold">Từ chối</span>
                                            <span className="text-sm font-black">{selectedEvent.participant_info.filter(p => p.status === 'REJECTED').length}</span>
                                        </div>
                                        <div className="flex items-center gap-2 text-yellow-600 bg-yellow-50 px-3 py-1.5 rounded-lg border border-yellow-100">
                                            <span className="text-xs font-bold">Chưa phản hồi</span>
                                            <span className="text-sm font-black">{selectedEvent.participant_info.filter(p => p.status === 'PENDING').length}</span>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Invitation Response Actions */}
                            {/* Only show if user is a participant and status is PENDING or Response allowed */}
                            {user && selectedEvent.participant_info &&
                                selectedEvent.participant_info.find(p => p.user_id === user.id) && (
                                    <div className="pt-4 border-t border-gray-100">
                                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-2">Phản hồi của bạn</label>

                                        {(() => {
                                            const myParticipant = selectedEvent.participant_info.find(p => p.user_id === user.id);
                                            if (!myParticipant) return null;

                                            return (
                                                <div className="flex items-center gap-3">
                                                    <span className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2
                                                    ${myParticipant.status === 'APPROVED' ? 'bg-green-100 text-green-800' :
                                                            myParticipant.status === 'REJECTED' ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800'}`}>
                                                        TRẠNG THÁI: {myParticipant.status === 'APPROVED' ? 'ĐÃ ĐỒNG Ý' : myParticipant.status === 'REJECTED' ? 'ĐÃ TỪ CHỐI' : 'CHƯA PHẢN HỒI'}
                                                    </span>

                                                    <div className="flex gap-2 ml-auto">
                                                        <button
                                                            onClick={() => handleRespond(selectedEvent.id, 'APPROVED')}
                                                            className="px-3 py-1.5 bg-green-500 hover:bg-green-600 text-white rounded-lg text-xs font-bold transition-colors"
                                                        >
                                                            Tham gia
                                                        </button>
                                                        <button
                                                            onClick={() => handleRespond(selectedEvent.id, 'REJECTED')}
                                                            className="px-3 py-1.5 bg-red-500 hover:bg-red-600 text-white rounded-lg text-xs font-bold transition-colors"
                                                        >
                                                            Từ chối
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })()}
                                    </div>
                                )}

                            <div className="space-y-4 pt-4 border-t border-gray-100">
                                <div className="flex items-center gap-3 text-gray-600 font-bold text-xs">
                                    <Clock size={16} className="text-gray-400" />
                                    <span>{new Date(selectedEvent.start).toLocaleDateString('vi-VN')} — {new Date(selectedEvent.end).toLocaleDateString('vi-VN')}</span>
                                </div>
                                {selectedEvent.description && (
                                    <div className="pt-2">
                                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Mô tả</label>
                                        <p className="text-sm text-gray-700">{selectedEvent.description}</p>
                                    </div>
                                )}
                                {selectedEvent.admin_note && (
                                    <div className="pt-2">
                                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Ghi chú từ Admin</label>
                                        <p className="text-sm text-gray-700">{selectedEvent.admin_note}</p>
                                    </div>
                                )}
                            </div>

                            <div className="pt-4 flex items-center gap-3 border-t border-gray-100">
                                <button
                                    onClick={() => setSelectedEvent(null)}
                                    className="w-full py-2.5 bg-gray-900 text-white rounded-lg font-bold text-xs uppercase tracking-widest hover:bg-black transition-all shadow-md"
                                >
                                    ĐÓNG LẠI
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Create Event Modal */}
            <CreateEventModal
                isOpen={showCreateModal}
                onClose={() => setShowCreateModal(false)}
                onSuccess={fetchEvents}
            />
        </div>

    );
};

export default CalendarView;
