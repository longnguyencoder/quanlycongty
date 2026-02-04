import React, { useEffect, useState } from 'react';
import client from '../api/client';
import {
    Plus,
    Trash2,
    Search,
    User as UserIcon,
    Shield,
    Mail,
    Phone,
    MapPin,
    X,
    MoreVertical,
    ShieldCheck,
    UserCircle,
    UserCheck,
    Star,
    LayoutGrid,
    List as ListIcon
} from 'lucide-react';

const UserCard = ({ user, onDelete }) => {
    const isSuper = user.role === 'SUPER_ADMIN';
    const isAdmin = user.role === 'ADMIN';

    return (
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 relative overflow-hidden group hover:border-primary/30 transition-all">
            <div className="flex justify-between items-start mb-4">
                <div className={`w-12 h-12 rounded-lg flex items-center justify-center shadow-sm relative ${isSuper ? 'bg-purple-100 text-purple-600' : isAdmin ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 text-gray-400'}`}>
                    {isSuper ? <ShieldCheck size={24} /> : isAdmin ? <Shield size={24} /> : <UserIcon size={24} />}
                    <div className="absolute -bottom-0.5 -right-0.5 bg-white p-0.5 rounded-full shadow-sm border border-gray-100">
                        <div className={`w-2.5 h-2.5 rounded-full ${isSuper ? 'bg-purple-500' : isAdmin ? 'bg-blue-500' : 'bg-emerald-500'}`}></div>
                    </div>
                </div>

                {!isSuper && (
                    <button
                        onClick={() => onDelete(user.id)}
                        className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                        title="Xóa tài khoản"
                    >
                        <Trash2 size={16} />
                    </button>
                )}
            </div>

            <div className="space-y-4">
                <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${isSuper ? 'bg-purple-100 text-purple-700' : isAdmin ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'}`}>
                        {user.role}
                    </span>
                    {user.department && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-orange-100 text-orange-700">
                            {user.department === 'LABORER' ? 'P. Lao động' : 'P. Khách hàng'}
                        </span>
                    )}
                    {isSuper && <Star size={12} className="text-yellow-500" fill="currentColor" />}
                </div>

                <div>
                    <h3 className="text-lg font-bold text-gray-900 leading-tight group-hover:text-primary transition-colors">{user.full_name || 'Staff User'}</h3>
                    <p className="text-gray-500 text-xs font-medium mt-1">{user.email}</p>
                </div>

                <div className="pt-4 border-t border-gray-100 space-y-2">
                    <div className="flex items-center text-gray-600 font-medium text-xs">
                        <Phone size={14} className="mr-2 text-gray-400" />
                        {user.phone || 'Chưa cập nhật'}
                    </div>
                    <div className="flex items-center text-gray-500 font-medium text-xs">
                        <MapPin size={14} className="mr-2 text-gray-400" />
                        <span className="truncate">{user.address || 'Chưa cập nhật'}</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

const Users = () => {
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [showModal, setShowModal] = useState(false);
    const [viewMode, setViewMode] = useState('grid');

    const [formData, setFormData] = useState({
        email: '',
        password: '',
        full_name: '',
        phone: '',
        address: '',
        role: 'USER',
        department: ''
    });

    useEffect(() => {
        fetchUsers();
    }, []);

    const fetchUsers = async () => {
        try {
            const { data } = await client.get('/users/');
            setUsers(data);
        } catch (error) {
            console.error("Failed to fetch users", error);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            await client.post('/users/', formData);
            setShowModal(false);
            setFormData({ email: '', password: '', full_name: '', phone: '', address: '', role: 'USER', department: '' });
            fetchUsers();
        } catch (error) {
            alert('Lỗi: ' + (error.response?.data?.detail || error.message));
        }
    };

    const handleDelete = async (id) => {
        if (window.confirm('Bạn có chắc chắn muốn xóa tài khoản này?')) {
            try {
                await client.delete(`/users/${id}`);
                fetchUsers();
            } catch (error) {
                alert('Có lỗi xảy ra khi xóa: ' + (error.response?.data?.detail || error.message));
            }
        }
    };

    const filteredUsers = users.filter(u =>
        (u.full_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (u.email || '').toLowerCase().includes(searchTerm.toLowerCase())
    );

    if (loading) {
        return (
            <div className="min-h-[80vh] flex flex-col items-center justify-center space-y-4">
                <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin"></div>
                <p className="text-gray-400 font-bold tracking-widest uppercase text-xs animate-pulse">Đang truy xuất danh sách nhân sự...</p>
            </div>
        );
    }

    return (
        <div className="p-6 max-w-[1600px] mx-auto pb-24 font-sans">
            <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
                <div className="space-y-1">
                    <h1 className="text-2xl font-bold text-gray-900 tracking-tight flex items-center gap-2">
                        <UserCheck size={24} className="text-primary" />
                        Quản lý Tài khoản
                    </h1>
                    <p className="text-gray-500 font-medium text-sm">
                        Quản lý nhân sự và phân quyền hệ thống.
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full md:w-auto">
                    <div className="flex items-center gap-4">
                        <div className="hidden md:flex gap-1 bg-white p-1 rounded-lg border border-gray-200">
                            <button
                                onClick={() => setViewMode('grid')}
                                className={`p-1.5 rounded-md transition-all ${viewMode === 'grid' ? 'bg-primary text-white shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
                                title="Lưới"
                            >
                                <LayoutGrid size={18} />
                            </button>
                            <button
                                onClick={() => setViewMode('list')}
                                className={`p-1.5 rounded-md transition-all ${viewMode === 'list' ? 'bg-primary text-white shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
                                title="Danh sách"
                            >
                                <ListIcon size={18} />
                            </button>
                        </div>
                        <div className="text-right flex flex-col">
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Nhân sự</span>
                            <span className="text-lg font-bold text-gray-900 leading-none">{users.length}</span>
                        </div>
                    </div>

                    <div className="relative flex-1 sm:flex-none">
                        <Search className="absolute left-3 top-1/2 -track-y-1/2 -translate-y-1/2 text-gray-400" size={16} />
                        <input
                            type="text"
                            placeholder="Tìm kiếm..."
                            className="bg-white border border-gray-300 focus:border-primary rounded-lg py-2 pl-10 pr-4 outline-none w-full sm:w-64 transition-all text-sm font-medium"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>

                    <button
                        onClick={() => setShowModal(true)}
                        className="bg-primary hover:bg-primary-dark text-white px-5 py-2.5 rounded-lg flex items-center justify-center gap-2 transition-all font-bold text-sm shadow-sm"
                    >
                        <Plus size={18} />
                        <span>THÊM NHÂN SỰ</span>
                    </button>
                </div>
            </header>

            {/* User Content */}
            {viewMode === 'grid' || window.innerWidth < 768 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {filteredUsers.map((user) => (
                        <UserCard key={user.id} user={user} onDelete={handleDelete} />
                    ))}
                </div>
            ) : (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                    <table className="w-full text-left">
                        <thead className="bg-gray-50 border-b border-gray-200">
                            <tr>
                                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider text-gray-400">Nhân viên</th>
                                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider text-gray-400">Liên hệ</th>
                                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider text-gray-400">Vai trò</th>
                                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider text-gray-400 text-right">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-sm">
                            {filteredUsers.map((user) => {
                                const isSuper = user.role === 'SUPER_ADMIN';
                                const isAdmin = user.role === 'ADMIN';
                                return (
                                    <tr key={user.id} className="hover:bg-gray-50/50 transition-all">
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className={`w-10 h-10 rounded-lg flex items-center justify-center shadow-sm ${isSuper ? 'bg-purple-100 text-purple-600' : isAdmin ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 text-gray-400'}`}>
                                                    {isSuper ? <ShieldCheck size={20} /> : isAdmin ? <Shield size={20} /> : <UserIcon size={20} />}
                                                </div>
                                                <div>
                                                    <div className="font-bold text-gray-900">{user.full_name}</div>
                                                    <div className="text-[10px] font-medium text-gray-400 flex items-center mt-0.5">
                                                        <MapPin size={10} className="mr-1" />
                                                        {user.address || '...'}
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="space-y-1">
                                                <div className="flex items-center text-gray-600 font-medium text-xs">
                                                    <Mail size={12} className="mr-2 text-primary/60" />
                                                    {user.email}
                                                </div>
                                                <div className="flex items-center text-gray-600 font-medium text-xs">
                                                    <Phone size={12} className="mr-2 text-primary/60" />
                                                    {user.phone}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${isSuper ? 'bg-purple-100 text-purple-700' : isAdmin ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'}`}>
                                                {user.role}
                                            </span>
                                            {user.department && (
                                                <span className="ml-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-orange-100 text-orange-700">
                                                    {user.department === 'LABORER' ? 'P.LĐ' : 'P.KH'}
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            {!isSuper && (
                                                <button onClick={() => handleDelete(user.id)} className="p-2 text-gray-400 hover:text-red-500 rounded-lg transition-all" title="Xóa">
                                                    <Trash2 size={16} />
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Modal Form */}
            {showModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4 animate-in fade-in duration-200">
                    <div className="bg-white rounded-xl shadow-xl max-w-xl w-full p-8 relative animate-in zoom-in-95 duration-200">
                        <div className="flex items-center gap-4 mb-8">
                            <div className="w-12 h-12 bg-primary/10 text-primary rounded-xl flex items-center justify-center border border-primary/20">
                                <Plus size={24} />
                            </div>
                            <div>
                                <h2 className="text-xl font-bold text-gray-900 tracking-tight">Thêm Tài khoản Mới</h2>
                                <p className="text-gray-500 text-xs font-medium">Cấp quyền truy cập hệ thống cho nhân sự</p>
                            </div>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Email</label>
                                    <input
                                        type="email" required
                                        className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 text-sm font-bold outline-none transition-all placeholder:font-normal"
                                        value={formData.email}
                                        onChange={e => setFormData({ ...formData, email: e.target.value })}
                                        placeholder="user@example.com"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Mật khẩu</label>
                                    <input
                                        type="password" required
                                        className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 text-sm font-bold outline-none transition-all"
                                        value={formData.password}
                                        onChange={e => setFormData({ ...formData, password: e.target.value })}
                                        placeholder="••••••••"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Họ và tên</label>
                                <input
                                    type="text" required
                                    className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 text-sm font-bold outline-none transition-all"
                                    value={formData.full_name}
                                    onChange={e => setFormData({ ...formData, full_name: e.target.value })}
                                    placeholder="Nguyễn Văn A"
                                />
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Số điện thoại</label>
                                    <input
                                        type="text" required
                                        className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 text-sm font-bold outline-none transition-all"
                                        value={formData.phone}
                                        onChange={e => setFormData({ ...formData, phone: e.target.value })}
                                        placeholder="09xx..."
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Vai trò</label>
                                        <select
                                            className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 text-sm font-bold outline-none appearance-none cursor-pointer"
                                            value={formData.role}
                                            onChange={e => setFormData({ ...formData, role: e.target.value })}
                                        >
                                            <option value="USER">Nhân viên</option>
                                            <option value="ADMIN">Trưởng phòng</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Phòng ban</label>
                                        <select
                                            className="w-full bg-white border border-gray-300 focus:border-primary rounded-lg p-3 text-sm font-bold outline-none appearance-none cursor-pointer"
                                            value={formData.department || ''}
                                            onChange={e => setFormData({ ...formData, department: e.target.value })}
                                        >
                                            <option value="">-- Chọn --</option>
                                            <option value="LABORER">Lao động</option>
                                            <option value="CUSTOMER">Khách hàng</option>
                                        </select>
                                    </div>
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    className="px-5 py-2 text-xs font-bold uppercase tracking-wider text-gray-400 hover:text-gray-900 transition-colors"
                                >
                                    Đóng
                                </button>
                                <button
                                    type="submit"
                                    className="bg-primary hover:bg-primary-dark text-white px-8 py-2.5 rounded-lg font-bold text-xs uppercase tracking-wider shadow-md transition-all"
                                >
                                    Khởi tạo tài khoản
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Users;
