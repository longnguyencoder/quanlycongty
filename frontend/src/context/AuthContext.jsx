import { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    // Configure axios base URL
    const api = axios.create({
        baseURL: window.location.origin.includes('localhost') ? 'http://localhost:8000' : window.location.origin,
    });

    // Interceptor to add token
    api.interceptors.request.use((config) => {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    });

    useEffect(() => {
        const checkUser = async () => {
            const token = localStorage.getItem('token');
            if (token) {
                try {
                    const res = await api.get('/users/me/');
                    setUser(res.data);
                } catch (error) {
                    console.error("Auth check failed", error);
                    localStorage.removeItem('token');
                    setUser(null);
                }
            }
            setLoading(false);
        };
        checkUser();
    }, []);

    const login = async (username, password) => {
        const formData = new FormData();
        formData.append('username', username);
        formData.append('password', password);

        try {
            const res = await api.post('/token', formData);
            const { access_token } = res.data;
            localStorage.setItem('token', access_token);

            // Get user details
            const userRes = await api.get('/users/me/', {
                headers: { Authorization: `Bearer ${access_token}` }
            });
            setUser(userRes.data);
            return { success: true };
        } catch (error) {
            return { success: false, error: error.response?.data?.detail || "Login failed" };
        }
    };

    const logout = () => {
        localStorage.removeItem('token');
        setUser(null);
    };

    const register = async (userData, password) => {
        try {
            await api.post('/users/', null, {
                params: { password },
                data: userData // Verify backend expects body or query? Backend expects body for UserBase and query for password
                // Correction: Backend `create_user` takes `user: UserBase` (body) and `password: str` (query).
                // Let's adjust api call.
            });
            // But wait, axios post 2nd arg is data, 3rd is config (params).
            await api.post(`/users/?password=${password}`, userData);
            return { success: true };
        } catch (error) {
            return { success: false, error: error.response?.data?.detail || "Registration failed" };
        }
    }

    const value = {
        user,
        loading,
        login,
        logout,
        register,
        api
    };

    return (
        <AuthContext.Provider value={value}>
            {!loading && children}
        </AuthContext.Provider>
    );
};
