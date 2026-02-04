import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import client from '../api/client';
import { User, Mail, Phone, Lock, ArrowRight, CheckCircle, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const Register = () => {
    const [formData, setFormData] = useState({
        email: '',
        password: '',
        confirmPassword: '',
        full_name: '',
        phone: '',
        address: ''
    });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();
    const { login } = useAuth(); // We'll auto-login after register

    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
        // Clear error on type
        if (error) setError('');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        if (formData.password !== formData.confirmPassword) {
            setError('Mật khẩu nhập lại không khớp');
            setLoading(false);
            return;
        }

        try {
            // Register
            const registerRes = await client.post('/users/', {
                email: formData.email,
                password: formData.password,
                full_name: formData.full_name,
                phone: formData.phone,
                address: formData.address,
                role: 'USER'
            });

            if (registerRes.data) {
                // Auto Login
                await login(formData.email, formData.password);
                navigate('/');
            }
        } catch (err) {
            console.error(err);
            if (err.response && err.response.data && err.response.data.detail) {
                const detail = err.response.data.detail;
                if (Array.isArray(detail)) {
                    // Pydantic validation error: [{loc, msg, type}, ...]
                    setError(detail.map(e => e.msg).join(', '));
                } else if (typeof detail === 'object') {
                    setError(JSON.stringify(detail));
                } else {
                    setError(detail);
                }
            } else {
                setError('Đăng ký thất bại. Vui lòng thử lại.');
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#0f172a] bg-[url('https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&q=80')] bg-cover bg-center flex items-center justify-center p-4">
            {/* Overlay */}
            <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-sm"></div>

            <div className="relative w-full max-w-5xl bg-white/10 backdrop-blur-xl rounded-[2.5rem] shadow-2xl border border-white/20 overflow-hidden flex flex-col md:flex-row">

                {/* Left Side: Welcome / Info */}
                <div className="hidden md:flex md:w-5/12 bg-gradient-to-br from-emerald-500/80 to-teal-700/80 p-12 flex-col justify-between text-white relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-full h-full bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div>

                    <div className="relative z-10">
                        <div className="flex items-center mb-8">
                            <img src="/api/static/images/logo.jpg" alt="Giúp Việc Gia Hoàng" className="h-20 w-auto object-contain brightness-110 filter hover:scale-105 transition-transform" />
                        </div>

                        <h2 className="text-4xl font-bold leading-tight mb-6">Bắt đầu quản lý công việc hiệu quả hơn.</h2>
                        <ul className="space-y-4">
                            <li className="flex items-center space-x-3 text-emerald-50">
                                <CheckCircle size={20} />
                                <span>Quản lý hồ sơ nhân viên dễ dàng</span>
                            </li>
                            <li className="flex items-center space-x-3 text-emerald-50">
                                <CheckCircle size={20} />
                                <span>Theo dõi hợp đồng & hóa đơn</span>
                            </li>
                            <li className="flex items-center space-x-3 text-emerald-50">
                                <CheckCircle size={20} />
                                <span>Báo cáo thống kê trực quan</span>
                            </li>
                        </ul>
                    </div>

                    <div className="relative z-10 text-sm text-emerald-100/60">
                        © 2026 Giúp Việc Gia Hoàng. All rights reserved.
                    </div>
                </div>

                {/* Right Side: Form */}
                <div className="md:w-7/12 p-8 md:p-12 bg-white/5">
                    <div className="mb-8">
                        <h2 className="text-3xl font-bold text-white mb-2">Đăng ký tài khoản</h2>
                        <p className="text-slate-400">Điền thông tin bên dưới để tạo tài khoản mới.</p>
                    </div>

                    {error && (
                        <div className="bg-red-500/10 border border-red-500/50 text-red-200 p-4 rounded-2xl mb-6 text-sm flex items-center gap-3">
                            <div className="w-2 h-2 rounded-full bg-red-400 animate-pulse"></div>
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-5">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">Họ và tên</label>
                                <div className="relative">
                                    <User className="absolute left-4 top-3.5 text-slate-500" size={18} />
                                    <input
                                        type="text"
                                        name="full_name"
                                        required
                                        className="w-full bg-slate-800/50 border border-slate-700/50 rounded-xl py-3 pl-12 pr-4 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition-all"
                                        placeholder="Nguyễn Văn A"
                                        value={formData.full_name}
                                        onChange={handleChange}
                                    />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">Số điện thoại</label>
                                <div className="relative">
                                    <Phone className="absolute left-4 top-3.5 text-slate-500" size={18} />
                                    <input
                                        type="tel"
                                        name="phone"
                                        required
                                        className="w-full bg-slate-800/50 border border-slate-700/50 rounded-xl py-3 pl-12 pr-4 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition-all"
                                        placeholder="0912..."
                                        value={formData.phone}
                                        onChange={handleChange}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">Email</label>
                            <div className="relative">
                                <Mail className="absolute left-4 top-3.5 text-slate-500" size={18} />
                                <input
                                    type="email"
                                    name="email"
                                    required
                                    className="w-full bg-slate-800/50 border border-slate-700/50 rounded-xl py-3 pl-12 pr-4 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition-all"
                                    placeholder="email@example.com"
                                    value={formData.email}
                                    onChange={handleChange}
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">Mật khẩu</label>
                            <div className="relative">
                                <Lock className="absolute left-4 top-3.5 text-slate-500" size={18} />
                                <input
                                    type="password"
                                    name="password"
                                    required
                                    className="w-full bg-slate-800/50 border border-slate-700/50 rounded-xl py-3 pl-12 pr-4 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition-all"
                                    placeholder="••••••••"
                                    value={formData.password}
                                    onChange={handleChange}
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">Xác nhận mật khẩu</label>
                            <div className="relative">
                                <Lock className="absolute left-4 top-3.5 text-slate-500" size={18} />
                                <input
                                    type="password"
                                    name="confirmPassword"
                                    required
                                    className="w-full bg-slate-800/50 border border-slate-700/50 rounded-xl py-3 pl-12 pr-4 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition-all"
                                    placeholder="••••••••"
                                    value={formData.confirmPassword}
                                    onChange={handleChange}
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-emerald-500 hover:bg-emerald-400 text-white font-bold py-4 rounded-xl shadow-lg shadow-emerald-500/30 transition-all transform hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center space-x-2 mt-4"
                        >
                            {loading ? (
                                <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            ) : (
                                <>
                                    <span>Đăng ký tài khoản</span>
                                    <ArrowRight size={20} />
                                </>
                            )}
                        </button>
                    </form>

                    <div className="mt-8 text-center text-slate-400">
                        Đã có tài khoản?{' '}
                        <Link to="/login" className="text-emerald-400 hover:text-emerald-300 font-bold transition-colors">
                            Đăng nhập ngay
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Register;
