import React from 'react';
import { NavLink } from 'react-router-dom';
import {
    LayoutDashboard,
    Users,
    Briefcase,
    FileText,
    DollarSign,
    BarChart3,
    LogOut,
    UserCheck,
    Contact,
    HardHat,
    Tag,
    Calendar,
    Settings
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const Sidebar = ({ className = '', onClose }) => {
    const { user, logout } = useAuth(); // Need user to check role

    const navItems = [
        { icon: LayoutDashboard, label: 'Tổng quan', path: '/' },
        // Only show Accounts for Admin
        ...((user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN') ? [
            { icon: Users, label: 'Tài khoản', path: '/users' },
            { icon: Tag, label: 'Lĩnh vực', path: '/categories' },
            { icon: Settings, label: 'Mẫu Hợp đồng', path: '/templates' }
        ] : []),

        // Hide Laborers for Customer Dept
        ...((!user?.department || user?.department === 'LABORER') ? [
            { icon: HardHat, label: 'Lao động', path: '/laborers' }
        ] : []),

        // Hide Customers for Laborer Dept
        ...((!user?.department || user?.department === 'CUSTOMER') ? [
            { icon: Contact, label: 'Khách hàng', path: '/customers' }
        ] : []),
        { icon: FileText, label: 'Hợp đồng', path: '/contracts' },
        { icon: DollarSign, label: 'Hóa đơn', path: '/invoices' },
        { icon: Calendar, label: 'Lịch công ty', path: '/calendar' },
        { icon: FileText, label: 'Quản lý sự kiện', path: '/office-events' },
        { icon: BarChart3, label: 'Báo cáo', path: '/reports' },
    ];

    return (
        <div className={`h-screen w-64 bg-primary-dark text-white flex flex-col shadow-2xl ${className}`}>
            <div className="p-6 border-b border-white/10 flex justify-between items-center">
                <NavLink to="/" className="block">
                    <img src="/api/static/images/logo.jpg" alt="Giúp Việc Gia Hoàng" className="h-20 w-auto object-contain brightness-110 filter hover:scale-105 transition-transform" />
                </NavLink>
                {/* Close button for mobile */}
                {onClose && (
                    <button onClick={onClose} className="md:hidden text-white/70 hover:text-white">
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18" /><path d="m6 6 18 18" /></svg>
                    </button>
                )}
            </div>

            <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
                {navItems.map((item) => (
                    <NavLink
                        key={item.path}
                        to={item.path}
                        onClick={onClose} // Auto close on mobile nav
                        className={({ isActive }) =>
                            `flex items-center space-x-3 px-4 py-3 rounded-lg transition-all font-medium ${isActive
                                ? 'bg-white/15 text-white font-bold shadow-sm border-l-4 border-white'
                                : 'hover:bg-white/10 text-white/70 hover:text-white border-l-4 border-transparent'
                            }`
                        }
                    >
                        <item.icon size={20} strokeWidth={2.5} />
                        <span className="text-[15px]">{item.label}</span>
                    </NavLink>
                ))}
            </nav>

            <div className="p-4 border-t border-white/10">
                <button
                    onClick={logout}
                    className="flex items-center space-x-3 px-4 py-3 w-full rounded-xl hover:bg-red-500/20 text-red-200 hover:text-red-100 transition-colors"
                >
                    <LogOut size={20} />
                    <span>Đăng xuất</span>
                </button>
            </div>
        </div>
    );
};

export default Sidebar;
