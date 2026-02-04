import React, { useEffect, useState, useRef } from 'react';
import client from '../api/client';
import { Clock, User, Edit, Trash2, Plus, FileText, RefreshCw } from 'lucide-react';

const AuditTimeline = ({ entityType, entityId, autoRefresh = true, refreshInterval = 10000 }) => {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [newLogsCount, setNewLogsCount] = useState(0);
    const [lastRefresh, setLastRefresh] = useState(new Date());
    const previousLogsRef = useRef([]);

    useEffect(() => {
        fetchLogs();

        // Auto-refresh if enabled
        if (autoRefresh) {
            const interval = setInterval(() => {
                fetchLogs(true);
            }, refreshInterval);

            return () => clearInterval(interval);
        }
    }, [entityType, entityId, autoRefresh, refreshInterval]);

    const fetchLogs = async (isAutoRefresh = false) => {
        try {
            const { data } = await client.get(`/audit/${entityType}/${entityId}`);

            // Check for new logs
            if (isAutoRefresh && previousLogsRef.current.length > 0) {
                const newLogs = data.filter(log =>
                    !previousLogsRef.current.some(prevLog => prevLog.id === log.id)
                );
                if (newLogs.length > 0) {
                    setNewLogsCount(newLogs.length);
                    // Reset count after 3 seconds
                    setTimeout(() => setNewLogsCount(0), 3000);
                }
            }

            previousLogsRef.current = data;
            setLogs(data);
            setLastRefresh(new Date());
        } catch (error) {
            console.error('Failed to fetch audit logs', error);
        } finally {
            setLoading(false);
        }
    };

    const getActionIcon = (action) => {
        switch (action) {
            case 'create':
                return <Plus size={16} className="text-green-600" />;
            case 'update':
                return <Edit size={16} className="text-blue-600" />;
            case 'delete':
                return <Trash2 size={16} className="text-red-600" />;
            default:
                return <FileText size={16} className="text-gray-600" />;
        }
    };

    const getActionLabel = (action) => {
        switch (action) {
            case 'create':
                return 'Tạo mới';
            case 'update':
                return 'Cập nhật';
            case 'delete':
                return 'Xóa';
            case 'login':
                return 'Đăng nhập';
            case 'logout':
                return 'Đăng xuất';
            default:
                return action;
        }
    };

    const formatDate = (dateString) => {
        const date = new Date(dateString);
        return date.toLocaleString('vi-VN', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const getTimeAgo = (dateString) => {
        const date = new Date(dateString);
        const now = new Date();
        const seconds = Math.floor((now - date) / 1000);

        if (seconds < 60) return 'Vừa xong';
        if (seconds < 3600) return `${Math.floor(seconds / 60)} phút trước`;
        if (seconds < 86400) return `${Math.floor(seconds / 3600)} giờ trước`;
        return `${Math.floor(seconds / 86400)} ngày trước`;
    };

    if (loading) {
        return (
            <div className="flex justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
        );
    }

    if (logs.length === 0) {
        return (
            <div className="text-center py-12 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200">
                <Clock size={48} className="mx-auto text-gray-300 mb-4" />
                <p className="text-gray-400 font-bold">Chưa có lịch sử thay đổi</p>
            </div>
        );
    }

    return (
        <div>
            {/* Header with refresh indicator */}
            <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                    <h3 className="text-sm font-black text-gray-400 uppercase tracking-widest">
                        Lịch sử thay đổi
                    </h3>
                    {newLogsCount > 0 && (
                        <span className="px-2 py-1 bg-green-500 text-white text-xs font-black rounded-full animate-pulse">
                            +{newLogsCount} mới
                        </span>
                    )}
                </div>
                <div className="flex items-center gap-2 text-xs text-gray-400">
                    <RefreshCw size={12} className="animate-spin-slow" />
                    <span>Cập nhật {getTimeAgo(lastRefresh)}</span>
                </div>
            </div>

            {/* Timeline */}
            <div className="space-y-4">
                {logs.map((log, index) => {
                    const isNew = index === 0 && newLogsCount > 0;

                    return (
                        <div
                            key={log.id}
                            className={`relative pl-8 pb-6 border-l-2 border-gray-200 last:border-0 transition-all ${isNew ? 'animate-in slide-in-from-top-2 duration-500' : ''
                                }`}
                        >
                            {/* Timeline dot */}
                            <div className={`absolute left-0 top-0 -translate-x-[9px] w-4 h-4 rounded-full bg-white border-2 transition-all ${isNew ? 'border-green-500 ring-4 ring-green-100' : 'border-primary'
                                }`}></div>

                            {/* Content */}
                            <div className={`bg-gray-50 p-4 rounded-2xl border transition-all ${isNew ? 'border-green-200 bg-green-50' : 'border-gray-100 hover:border-primary/20'
                                }`}>
                                <div className="flex items-start justify-between mb-2">
                                    <div className="flex items-center gap-2">
                                        <div className="w-8 h-8 rounded-full bg-white border border-gray-200 flex items-center justify-center">
                                            {getActionIcon(log.action)}
                                        </div>
                                        <div>
                                            <p className="font-black text-gray-900 text-sm">
                                                {getActionLabel(log.action)}
                                            </p>
                                            <p className="text-xs text-gray-500 font-bold">
                                                <Clock size={12} className="inline mr-1" />
                                                {formatDate(log.created_at)} • {getTimeAgo(log.created_at)}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {log.changes && (
                                    <div className="mt-3 pt-3 border-t border-gray-200">
                                        <p className="text-xs text-gray-600 font-mono bg-white p-2 rounded max-h-32 overflow-auto">
                                            {JSON.stringify(JSON.parse(log.changes), null, 2)}
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default AuditTimeline;

