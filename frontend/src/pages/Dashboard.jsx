import React, { useEffect, useState } from 'react';
import client from '../api/client';
import {
    DollarSign,
    Users,
    FileText,
    UserPlus,
    TrendingUp,
    ArrowUpRight,
    Layout,
    Activity,
    CreditCard,
    Briefcase,
    PieChart as PieChartIcon
} from 'lucide-react';
import {
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    PieChart,
    Pie,
    Cell
} from 'recharts';

const StatCard = ({ title, value, icon: Icon, color, trend }) => (
    <div className="bg-white rounded-xl p-5 border border-gray-200 shadow-sm hover:border-primary/20 transition-all group">
        <div className="flex justify-between items-start mb-4">
            <div className={`p-2.5 rounded-lg ${color} text-white shadow-sm`}>
                <Icon size={20} />
            </div>
            {trend && (
                <div className="flex items-center gap-1 text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded text-[10px] uppercase tracking-wider">
                    <ArrowUpRight size={12} />
                    {trend}%
                </div>
            )}
        </div>
        <div>
            <h3 className="text-gray-400 text-[10px] font-bold uppercase tracking-widest mb-1">{title}</h3>
            <p className="text-2xl font-bold text-gray-900 tracking-tight leading-none">
                {value}
                {title.toLowerCase().includes('doanh thu') && <span className="text-xs font-medium text-gray-400 ml-1">đ</span>}
            </p>
        </div>
    </div>
);

const ChartCard = ({ title, children }) => (
    <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm">
        <div className="flex justify-between items-center mb-6">
            <h3 className="text-lg font-bold text-gray-900 tracking-tight">{title}</h3>
            <div className="bg-gray-50 p-1.5 rounded-lg border border-gray-100">
                <Activity size={16} className="text-gray-400" />
            </div>
        </div>
        {children}
    </div>
);

const Dashboard = () => {
    const [stats, setStats] = useState({
        total_workers: 0,
        active_workers: 0,
        active_contracts: 0,
        revenue: 0
    });
    const [loading, setLoading] = useState(true);

    // Mock data for charts
    const revenueData = [
        { name: 'T1', value: 4000000 },
        { name: 'T2', value: 3000000 },
        { name: 'T3', value: 2000000 },
        { name: 'T4', value: 2780000 },
        { name: 'T5', value: 1890000 },
        { name: 'T6', value: 2390000 },
        { name: 'T7', value: 3490000 },
    ];

    const workerData = [
        { name: 'Sẵn sàng', value: stats.total_workers - stats.active_workers, color: '#10b981' }, // Primary Green
        { name: 'Đang làm', value: stats.active_workers, color: '#f59e0b' }, // Secondary Amber
    ];

    useEffect(() => {
        let isMounted = true;
        const fetchStats = async () => {
            try {
                const { data } = await client.get('/reports/dashboard');
                if (isMounted) setStats(data);
            } catch (error) {
                console.error("Failed to fetch dashboard stats", error);
            } finally {
                if (isMounted) setLoading(false);
            }
        };
        fetchStats();
        return () => { isMounted = false; };
    }, []);

    if (loading) {
        return (
            <div className="min-h-[80vh] flex flex-col items-center justify-center space-y-4">
                <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin"></div>
                <span className="text-xs font-bold text-gray-400 uppercase tracking-widest animate-pulse">Đang nạp dữ liệu...</span>
            </div>
        );
    }

    return (
        <div className="p-6 max-w-[1600px] mx-auto pb-24 font-sans focus-within:outline-none">
            <header className="mb-8">
                <h1 className="text-2xl font-bold text-gray-900 tracking-tight mb-1 flex items-center gap-2">
                    <Layout size={24} className="text-primary" />
                    Tổng quan Hệ thống
                </h1>
                <p className="text-gray-500 font-medium text-sm">Theo dõi hiệu suất hoạt động thời gian thực.</p>
            </header>

            {/* Stat Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                <StatCard
                    title="Doanh thu"
                    value={stats.revenue.toLocaleString()}
                    icon={CreditCard}
                    color="bg-indigo-500"
                    trend="15"
                />
                <StatCard
                    title="Tổng lao động"
                    value={stats.total_workers}
                    icon={Users}
                    color="bg-emerald-500"
                    trend="8"
                />
                <StatCard
                    title="Đang hoạt động"
                    value={stats.active_workers}
                    icon={Briefcase}
                    color="bg-amber-500"
                />
                <StatCard
                    title="Hợp đồng mới"
                    value={stats.active_contracts}
                    icon={FileText}
                    color="bg-fuchsia-500"
                    trend="5"
                />
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
                {/* Revenue Trend Chart */}
                <div className="lg:col-span-2">
                    <ChartCard title="Xu hướng doanh thu">
                        <div className="h-[320px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={revenueData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.1} />
                                            <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11, fontWeight: 500 }} dy={10} />
                                    <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                                    <Tooltip
                                        contentStyle={{ backgroundColor: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                                        itemStyle={{ color: '#0f172a', fontWeight: 'bold' }}
                                    />
                                    <Area type="monotone" dataKey="value" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorRevenue)" />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </ChartCard>
                </div>

                {/* Laborer Allocation Chat */}
                <div>
                    <ChartCard title="Phân bổ nhân sự">
                        <div className="h-[280px] w-full relative">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={workerData}
                                        cx="50%"
                                        cy="50%"
                                        innerRadius={70}
                                        outerRadius={90}
                                        paddingAngle={4}
                                        dataKey="value"
                                        stroke="none"
                                    >
                                        {workerData.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={entry.color} />
                                        ))}
                                    </Pie>
                                    <Tooltip />
                                </PieChart>
                            </ResponsiveContainer>
                            {/* Center Text */}
                            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                                <span className="text-3xl font-bold text-gray-900">{stats.total_workers}</span>
                                <span className="text-xs text-gray-400 font-bold uppercase tracking-widest">Tổng số</span>
                            </div>
                        </div>
                        <div className="flex flex-col gap-3 mt-6">
                            {workerData.map((item, index) => (
                                <div key={index} className="flex items-center justify-between p-2 rounded-lg bg-gray-50 border border-gray-100">
                                    <div className="flex items-center gap-2">
                                        <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }}></div>
                                        <span className="text-xs font-bold text-gray-600 uppercase tracking-wider">{item.name}</span>
                                    </div>
                                    <span className="text-sm font-bold text-gray-900">{item.value}</span>
                                </div>
                            ))}
                        </div>
                    </ChartCard>
                </div>
            </div>

            {/* Quick Actions */}
            <h2 className="text-xs font-bold text-gray-400 uppercase tracking-[0.2em] mb-4">Thao tác nhanh</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[
                    { title: "Thêm nhân sự mới", icon: UserPlus, color: "text-blue-500", bg: "bg-blue-50" },
                    { title: "Tạo hợp đồng", icon: FileText, color: "text-emerald-500", bg: "bg-emerald-50" },
                    { title: "Phát hành hóa đơn", icon: TrendingUp, color: "text-purple-500", bg: "bg-purple-50" },
                ].map((action, i) => (
                    <button key={i} className="bg-white rounded-xl p-5 border border-gray-200 shadow-sm hover:border-primary/30 hover:shadow-md transition-all flex items-center gap-4 group text-left">
                        <div className={`p-3 rounded-lg ${action.bg} ${action.color} group-hover:scale-105 transition-transform`}>
                            <action.icon size={20} />
                        </div>
                        <span className="font-bold text-gray-900 text-sm group-hover:text-primary transition-colors">{action.title}</span>
                    </button>
                ))}
            </div>
        </div>
    );
};

export default Dashboard;
