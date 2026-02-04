import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import client from '../api/client';
import { Mail, ArrowRight, ShieldCheck } from 'lucide-react';

const ForgotPassword = () => {
    const [email, setEmail] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        setLoading(true);

        try {
            const res = await client.post('/forgot-password', { email });
            // Even if email not found, we show success for security, unless backend throws specific error
            setSuccess('Đã gửi mã OTP đến email của bạn.');
            // Navigate to verify page after short delay or immediately
            setTimeout(() => {
                navigate('/verify-otp', { state: { email } });
            }, 1000);
        } catch (err) {
            console.error(err);
            setError('Có lỗi xảy ra. Vui lòng thử lại.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#0f172a] bg-[url('https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&q=80')] bg-cover bg-center flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-sm"></div>

            <div className="relative w-full max-w-md bg-white/10 backdrop-blur-xl rounded-[2.5rem] shadow-2xl border border-white/20 p-8 md:p-12">
                <div className="text-center mb-8">
                    <div className="bg-emerald-500/20 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6 backdrop-blur-md">
                        <ShieldCheck size={32} className="text-emerald-400" />
                    </div>
                    <h2 className="text-3xl font-bold text-white mb-2">Quên mật khẩu?</h2>
                    <p className="text-slate-400">Nhập email của bạn để nhận mã xác thực.</p>
                </div>

                {error && (
                    <div className="bg-red-500/10 border border-red-500/50 text-red-200 p-4 rounded-2xl mb-6 text-sm">
                        {error}
                    </div>
                )}
                {success && (
                    <div className="bg-emerald-500/10 border border-emerald-500/50 text-emerald-200 p-4 rounded-2xl mb-6 text-sm">
                        {success}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">Email đăng ký</label>
                        <div className="relative">
                            <Mail className="absolute left-4 top-3.5 text-slate-500" size={18} />
                            <input
                                type="email"
                                required
                                className="w-full bg-slate-800/50 border border-slate-700/50 rounded-xl py-3 pl-12 pr-4 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition-all"
                                placeholder="email@example.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-emerald-500 hover:bg-emerald-400 text-white font-bold py-4 rounded-xl shadow-lg shadow-emerald-500/30 transition-all transform hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center space-x-2"
                    >
                        {loading ? (
                            <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                            <>
                                <span>Gửi mã OTP</span>
                                <ArrowRight size={20} />
                            </>
                        )}
                    </button>

                    <div className="text-center">
                        <Link to="/login" className="text-slate-400 hover:text-white text-sm font-medium transition-colors">
                            Quay lại đăng nhập
                        </Link>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default ForgotPassword;
