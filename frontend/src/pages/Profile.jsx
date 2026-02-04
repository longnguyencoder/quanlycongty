import React, { useEffect, useState } from 'react';
import client from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import { User, Phone, MapPin, Mail, Save } from 'lucide-react';

const Profile = () => {
    const { user: authUser } = useAuth();
    const [profile, setProfile] = useState({
        full_name: '',
        email: '',
        phone: '',
        address: ''
    });
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState('');

    useEffect(() => {
        fetchProfile();
    }, []);

    const fetchProfile = async () => {
        try {
            const { data } = await client.get('/users/me/');
            setProfile(data);
        } catch (error) {
            console.error("Failed to fetch profile", error);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setMessage('');
        try {
            // Send update
            await client.put('/users/me/', profile);
            setMessage('Cập nhật thông tin thành công!');
        } catch (error) {
            setMessage('Lỗi khi cập nhật: ' + (error.response?.data?.detail || error.message));
        }
    };

    if (loading) return <div className="p-8">Đang tải...</div>;

    return (
        <div className="p-6 max-w-2xl mx-auto pb-24 font-sans focus-within:outline-none">
            <header className="mb-8">
                <h1 className="text-2xl font-bold text-gray-900 tracking-tight mb-1">Thiết lập Tài khoản</h1>
                <p className="text-gray-500 font-medium text-sm">Quản lý thông tin cá nhân và thiết lập bảo mật.</p>
            </header>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="p-8 border-b border-gray-100 bg-gray-50/50 flex flex-col md:flex-row items-center gap-6">
                    <div className="h-20 w-20 bg-primary/10 rounded-xl flex items-center justify-center text-primary shadow-inner">
                        <User size={36} />
                    </div>
                    <div className="text-center md:text-left">
                        <h2 className="text-xl font-bold text-gray-900 mb-1">{profile.full_name || 'Họ tên chưa cập nhật'}</h2>
                        <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
                            <span className="px-2 py-0.5 bg-primary/10 text-primary text-[10px] rounded font-bold uppercase tracking-wider">
                                {authUser?.role || 'User'}
                            </span>
                            <span className="text-xs text-gray-400 font-medium">{profile.email}</span>
                        </div>
                    </div>
                </div>

                {message && (
                    <div className={`mx-8 mt-6 p-4 rounded-lg flex items-center gap-3 animate-in fade-in slide-in-from-top-4 ${message.includes('thành công') ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-red-50 text-red-700 border border-red-100'}`}>
                        <div className={`w-1.5 h-1.5 rounded-full ${message.includes('thành công') ? 'bg-emerald-500' : 'bg-red-500'}`}></div>
                        <span className="text-sm font-bold">{message}</span>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="p-8 space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="col-span-1 md:col-span-2">
                            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Địa chỉ Email (Định danh)</label>
                            <div className="relative">
                                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                                <input
                                    type="email"
                                    disabled={authUser?.role !== 'SUPER_ADMIN'}
                                    className={`w-full pl-10 pr-4 py-2 border rounded-lg text-sm font-medium transition-all ${authUser?.role !== 'SUPER_ADMIN' ? 'bg-gray-50 border-gray-200 text-gray-500 cursor-not-allowed' : 'bg-white border-gray-300 focus:border-primary text-gray-900'}`}
                                    value={profile.email}
                                    onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Họ và tên *</label>
                            <div className="relative">
                                <User className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                                <input
                                    type="text"
                                    required
                                    placeholder="Nhập họ tên đầy đủ..."
                                    className="w-full pl-10 pr-4 py-2 bg-white border border-gray-300 focus:border-primary rounded-lg outline-none transition-all text-sm font-bold"
                                    value={profile.full_name}
                                    onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Số điện thoại *</label>
                            <div className="relative">
                                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                                <input
                                    type="text"
                                    required
                                    placeholder="09xx xxx xxx"
                                    className="w-full pl-10 pr-4 py-2 bg-white border border-gray-300 focus:border-primary rounded-lg outline-none transition-all text-sm font-bold tabular-nums"
                                    value={profile.phone}
                                    onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                                />
                            </div>
                        </div>

                        <div className="col-span-1 md:col-span-2">
                            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Địa chỉ thường chú</label>
                            <div className="relative">
                                <MapPin className="absolute left-3 top-4 text-gray-400" size={16} />
                                <textarea
                                    placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành..."
                                    className="w-full pl-10 pr-4 py-2 bg-white border border-gray-300 focus:border-primary rounded-lg outline-none transition-all h-24 text-sm font-medium resize-none"
                                    value={profile.address || ''}
                                    onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                                />
                            </div>
                        </div>
                    </div>

                    <div className="pt-6 border-t border-gray-100 flex justify-end">
                        <button
                            type="submit"
                            className="bg-primary hover:bg-primary-dark text-white px-6 py-2.5 rounded-lg flex items-center justify-center gap-2 transition-all font-bold text-xs uppercase tracking-widest shadow-md hover:shadow-lg active:scale-95"
                        >
                            <Save size={16} />
                            <span>LƯU THAY ĐỔI</span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default Profile;
