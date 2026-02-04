import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import TeamChat from '../components/TeamChat';

const DashboardLayout = () => {
    // Mặc định đóng sidebar trên mobile (màn hình < 768px)
    const [sidebarOpen, setSidebarOpen] = useState(window.innerWidth >= 768);


    return (
        <div className="flex h-screen bg-gray-100">
            {/* Backdrop for mobile */}
            {sidebarOpen && (
                <div
                    className="fixed inset-0 bg-black/50 z-40 md:hidden backdrop-blur-sm transition-opacity"
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            {/* Sidebar with mobile responsive classes */}
            <Sidebar
                className={`fixed md:relative z-50 transition-transform duration-300 ease-in-out ${sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
                    }`}
                onClose={() => setSidebarOpen(false)}
            />

            <div className="flex-1 flex flex-col w-full">
                <Header toggleSidebar={() => setSidebarOpen(!sidebarOpen)} />
                <main className="flex-1 overflow-x-hidden overflow-y-auto bg-gray-50 p-4 md:p-6">
                    <Outlet />
                </main>
            </div>

            {/* Team Chat - Floating */}
            <TeamChat />
        </div>
    );
};

export default DashboardLayout;
