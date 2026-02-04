import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Bell, User, Menu } from 'lucide-react';
import { Link } from 'react-router-dom';
import NotificationBell from './NotificationBell';

const Header = ({ toggleSidebar }) => {
    const { user } = useAuth();

    return (
        <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-6 shadow-sm">
            <div className="flex items-center gap-4">
                <button
                    onClick={toggleSidebar}
                    className="md:hidden p-2 -ml-2 rounded-lg text-gray-600 hover:bg-gray-100"
                >
                    <Menu size={24} />
                </button>
                <h2 className="text-xl font-semibold text-gray-800">Overview</h2>
            </div>

            <div className="flex items-center space-x-4">
                <NotificationBell />

                <div className="flex items-center space-x-4">
                    <div className="text-right">
                        <Link to="/profile" className="block text-sm font-bold text-gray-800 hover:text-primary transition-colors">
                            {user?.sub || 'User'}
                        </Link>
                        <span className="text-xs text-gray-500 uppercase">{user?.role || 'Guest'}</span>
                    </div>
                    <Link to="/profile" className="h-10 w-10 bg-green-100 rounded-full flex items-center justify-center text-primary font-bold hover:bg-green-200 transition-colors">
                        <User size={20} />
                    </Link>
                </div>
            </div>
        </header>
    );
};

export default Header;
