import React, { useEffect, useState } from 'react';
import client from '../api/client';
import {
    BarChart3,
    TrendingUp,
    Users,
    Calendar,
    ArrowUpRight,
    ArrowDownLeft,
    Activity,
    CreditCard,
    Briefcase,
    ChevronRight,
    Filter
} from 'lucide-react';

const ReportStat = ({ title, value, icon: Icon, color, trend }) => (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 hover:border-primary/20 transition-all group">
        <div className="flex justify-between items-start mb-4">
            <div className={`p-2.5 rounded-lg ${color} text-white shadow-sm`}>
                <Icon size={20} />
            </div>
            {trend && (
                <div className="flex items-center gap-1 text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded text-[10px] uppercase tracking-wider">
                    <TrendingUp size={12} />
                    {trend}%
                </div>
            )}
        </div>
        <div>
            <p className="text-gray-400 text-[10px] font-bold uppercase tracking-widest mb-1">{title}</p>
            <h3 className="text-2xl font-bold text-gray-900 tracking-tight">{value}</h3>
        </div>
    </div>
);

const Reports = () => {
    const [stats, setStats] = useState(null);
    const [transactions, setTransactions] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchReportData = async () => {
            try {
                const [statsRes, transRes] = await Promise.all([
                    client.get('/reports/dashboard'),
                    client.get('/transactions/')
                ]);
                setStats(statsRes.data);
                setTransactions(transRes.data);
            } catch (error) {
                console.error("Failed to fetch report data", error);
            } finally {
                setLoading(false);
            }
        };
        fetchReportData();
    }, []);

    if (loading) {
        return (
            <div className="min-h-[80vh] flex flex-col items-center justify-center space-y-4">
                <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin"></div>
                <p className="text-gray-400 font-bold tracking-widest uppercase text-xs animate-pulse">Đang nạp dữ liệu báo cáo...</p>
            </div>
        );
    }

    const productivity = stats?.total_workers > 0 ? Math.round((stats.active_workers / stats.total_workers) * 100) : 0;

    return (
        <div className="p-6 max-w-[1600px] mx-auto pb-24 font-sans">
            <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
                <div className="space-y-1">
                    <h1 className="text-2xl font-bold text-gray-900 tracking-tight flex items-center gap-2">
                        <BarChart3 className="text-primary" size={24} />
                        Báo cáo & Phân tích
                    </h1>
                    <p className="text-gray-500 font-medium text-sm">Theo dõi doanh thu, hợp đồng và hiệu suất vận hành.</p>
                </div>

                <div className="flex items-center gap-3 bg-white p-1.5 rounded-lg shadow-sm border border-gray-200">
                    <div className="p-2 text-gray-400 border-r border-gray-100">
                        <Filter size={18} />
                    </div>
                    <p className="text-xs font-bold text-gray-700 px-2 uppercase tracking-wide">
                        {new Date().toLocaleString('vi-VN', { month: 'long', year: 'numeric' })}
                    </p>
                </div>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
                <ReportStat
                    title="Doanh thu thực nhận"
                    value={`${stats?.revenue?.toLocaleString()} đ`}
                    icon={CreditCard}
                    color="bg-indigo-500"
                    trend="12"
                />
                <ReportStat
                    title="Hợp đồng thực thi"
                    value={stats?.active_contracts}
                    icon={Briefcase}
                    color="bg-emerald-500"
                    trend="5"
                />
                <ReportStat
                    title="Hiệu suất nhân sự"
                    value={`${productivity}%`}
                    icon={Activity}
                    color="bg-amber-500"
                />
            </div>

            <div className="space-y-4">
                <div className="flex items-center justify-between px-2">
                    <h2 className="text-base font-bold text-gray-900 uppercase tracking-widest">Lịch sử giao dịch mới nhất</h2>
                    <button className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary hover:text-primary-dark transition-colors flex items-center gap-1">
                        XEM TẤT CẢ <ChevronRight size={14} />
                    </button>
                </div>

                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-gray-50/50 border-b border-gray-100">
                                    <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-gray-400">Nội dung giao dịch</th>
                                    <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-gray-400">Thời gian</th>
                                    <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-gray-400">Đối tượng liên quan</th>
                                    <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-gray-400 text-right">Giá trị (VNĐ)</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {transactions.length === 0 ? (
                                    <tr>
                                        <td colSpan="4" className="px-6 py-12 text-center">
                                            <div className="flex flex-col items-center opacity-30">
                                                <Activity size={40} className="mb-2" />
                                                <p className="font-bold uppercase tracking-widest text-[10px]">Chưa có dữ liệu giao dịch phát sinh</p>
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    transactions.slice(0, 10).map(t => (
                                        <tr key={t.id} className="group hover:bg-gray-50 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-9 h-9 bg-emerald-50 text-emerald-500 rounded-lg flex items-center justify-center group-hover:bg-emerald-500 group-hover:text-white transition-all">
                                                        <ArrowDownLeft size={18} />
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-bold text-gray-900">Thu tiền hóa đơn</p>
                                                        <p className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">Mã GD: #TRNS-{t.id}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="text-xs font-medium text-gray-600 flex items-center gap-2">
                                                    <Calendar size={14} className="text-gray-400" />
                                                    {new Date(t.transaction_date).toLocaleString('vi-VN')}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex gap-2">
                                                    <span className="px-2 py-0.5 bg-gray-100 rounded text-[9px] font-bold text-gray-500 uppercase tracking-tighter">KH-{t.customer_id}</span>
                                                    <span className="px-2 py-0.5 bg-primary/10 rounded text-[9px] font-bold text-primary uppercase tracking-tighter">HĐ-{t.contract_id || 'N/A'}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="text-sm font-bold text-emerald-600 tabular-nums">
                                                    +{t.amount.toLocaleString()}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Reports;
