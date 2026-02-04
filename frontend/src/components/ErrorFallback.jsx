import React from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';

const ErrorFallback = ({ error, resetError }) => {
    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
            <div className="max-w-lg w-full bg-white rounded-xl shadow-lg p-8">
                <div className="flex flex-col items-center text-center">
                    {/* Icon */}
                    <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mb-6">
                        <AlertTriangle className="w-10 h-10 text-red-600" />
                    </div>

                    {/* Title */}
                    <h1 className="text-3xl font-bold text-gray-900 mb-3">
                        Oops! Có lỗi xảy ra
                    </h1>

                    {/* Description */}
                    <p className="text-gray-600 mb-6 max-w-md">
                        Rất tiếc, ứng dụng đã gặp phải một lỗi không mong muốn.
                        Chúng tôi đã ghi nhận vấn đề và sẽ khắc phục sớm nhất.
                    </p>

                    {/* Error Details (Development Only) */}
                    {process.env.NODE_ENV === 'development' && error && (
                        <details className="w-full mb-6">
                            <summary className="cursor-pointer text-sm font-medium text-gray-700 mb-3 hover:text-gray-900">
                                🔍 Xem chi tiết lỗi (Development Mode)
                            </summary>
                            <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-left">
                                <p className="text-sm font-bold text-red-800 mb-2">Error Message:</p>
                                <pre className="text-xs text-red-700 overflow-auto max-h-32 mb-3 whitespace-pre-wrap">
                                    {error.message || error.toString()}
                                </pre>
                                {error.stack && (
                                    <>
                                        <p className="text-sm font-bold text-red-800 mb-2">Stack Trace:</p>
                                        <pre className="text-xs text-red-700 overflow-auto max-h-48 whitespace-pre-wrap">
                                            {error.stack}
                                        </pre>
                                    </>
                                )}
                            </div>
                        </details>
                    )}

                    {/* Action Buttons */}
                    <div className="flex flex-col sm:flex-row gap-3 w-full">
                        {resetError && (
                            <button
                                onClick={resetError}
                                className="flex-1 bg-primary hover:bg-primary-dark text-white px-6 py-3 rounded-lg font-bold transition-all flex items-center justify-center gap-2"
                            >
                                <RefreshCw size={18} />
                                Thử lại
                            </button>
                        )}
                        <button
                            onClick={() => window.location.href = '/'}
                            className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 px-6 py-3 rounded-lg font-bold transition-all flex items-center justify-center gap-2"
                        >
                            <Home size={18} />
                            Về trang chủ
                        </button>
                    </div>

                    {/* Support Info */}
                    <p className="text-sm text-gray-500 mt-6">
                        Nếu vấn đề vẫn tiếp diễn, vui lòng liên hệ bộ phận hỗ trợ.
                    </p>
                </div>
            </div>
        </div>
    );
};

export default ErrorFallback;
