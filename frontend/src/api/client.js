import axios from 'axios';

const client = axios.create({
    baseURL: '/api',
    timeout: 30000, // 30 second timeout
    headers: {
        'Content-Type': 'application/json',
    },
});

// Request counter for retry logic
let requestRetryCount = new Map();

// Add access token to requests
client.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('access_token');
        // Do not add token for login or refresh requests
        if (token && !config.url.includes('/login') && !config.url.includes('/refresh')) {
            config.headers['Authorization'] = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        console.error('Request error:', error);
        return Promise.reject(error);
    }
);

// Handle 401 and refresh token
client.interceptors.response.use(
    (response) => {
        // Clear retry count on successful response
        const requestKey = `${response.config.method}-${response.config.url}`;
        requestRetryCount.delete(requestKey);
        return response;
    },
    async (error) => {
        const originalRequest = error.config;
        const requestKey = `${originalRequest?.method}-${originalRequest?.url}`;

        // Handle network errors
        if (!error.response) {
            // Network error or timeout
            if (error.code === 'ECONNABORTED') {
                error.message = 'Yêu cầu hết thời gian chờ. Vui lòng thử lại.';
            } else if (error.message === 'Network Error') {
                error.message = 'Lỗi kết nối mạng. Vui lòng kiểm tra kết nối internet.';
            }

            // Retry logic for network errors
            const retryCount = requestRetryCount.get(requestKey) || 0;
            if (retryCount < 2) {
                requestRetryCount.set(requestKey, retryCount + 1);
                // Wait before retrying (exponential backoff)
                await new Promise(resolve => setTimeout(resolve, Math.pow(2, retryCount) * 1000));
                return client(originalRequest);
            }

            return Promise.reject(error);
        }

        // If error is 401 and we haven't tried to refresh yet
        if (error.response?.status === 401 && !originalRequest._retry) {
            originalRequest._retry = true;
            const refreshToken = localStorage.getItem('refresh_token');

            if (refreshToken) {
                try {
                    const response = await axios.post('/api/refresh', null, {
                        params: { refresh_token: refreshToken }
                    });

                    const { access_token } = response.data;
                    localStorage.setItem('access_token', access_token);

                    // Retry original request with new token
                    originalRequest.headers['Authorization'] = `Bearer ${access_token}`;
                    return client(originalRequest);
                } catch (refreshError) {
                    // If refresh fails, logout
                    console.error('Token refresh failed:', refreshError);
                    localStorage.removeItem('access_token');
                    localStorage.removeItem('refresh_token');
                    window.location.href = '/login';
                    return Promise.reject(refreshError);
                }
            } else {
                // No refresh token available
                localStorage.removeItem('access_token');
                localStorage.removeItem('refresh_token');
                window.location.href = '/login';
            }
        }

        // Enhance error messages
        if (error.response) {
            const status = error.response.status;
            const data = error.response.data;

            // Create user-friendly error messages
            switch (status) {
                case 400:
                    error.message = data?.detail || 'Dữ liệu không hợp lệ. Vui lòng kiểm tra lại.';
                    break;
                case 403:
                    error.message = 'Bạn không có quyền thực hiện thao tác này.';
                    break;
                case 404:
                    error.message = 'Không tìm thấy dữ liệu yêu cầu.';
                    break;
                case 409:
                    error.message = data?.detail || 'Dữ liệu đã tồn tại hoặc xung đột.';
                    break;
                case 422:
                    // Validation errors
                    if (Array.isArray(data?.detail)) {
                        const errors = data.detail.map(err => err.msg).join(', ');
                        error.message = `Lỗi xác thực: ${errors}`;
                    } else {
                        error.message = data?.detail || 'Dữ liệu không hợp lệ.';
                    }
                    break;
                case 500:
                    error.message = 'Lỗi máy chủ. Vui lòng thử lại sau.';
                    break;
                case 503:
                    error.message = 'Dịch vụ tạm thời không khả dụng. Vui lòng thử lại sau.';
                    break;
                default:
                    error.message = data?.detail || `Lỗi không xác định (${status})`;
            }
        }

        return Promise.reject(error);
    }
);

export default client;

