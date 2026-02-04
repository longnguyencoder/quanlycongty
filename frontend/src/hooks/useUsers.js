import { useQuery } from '@tanstack/react-query';
import client from '../api/client';

// Query Keys
export const userKeys = {
    all: ['users'],
    lists: () => [...userKeys.all, 'list'],
    list: (filters) => [...userKeys.lists(), filters],
    details: () => [...userKeys.all, 'detail'],
    detail: (id) => [...userKeys.details(), id],
    me: () => [...userKeys.all, 'me'],
};

// Fetch all users (for admin)
export const useUsers = (params = {}) => {
    return useQuery({
        queryKey: userKeys.list(params),
        queryFn: async () => {
            const { data } = await client.get('/users/', { params });
            return data;
        },
        staleTime: 2 * 60 * 1000, // Cache for 2 minutes
    });
};

// Fetch current user
export const useCurrentUser = () => {
    return useQuery({
        queryKey: userKeys.me(),
        queryFn: async () => {
            const { data } = await client.get('/users/me/');
            return data;
        },
        staleTime: 5 * 60 * 1000, // Cache current user for 5 minutes
        retry: false, // Don't retry if unauthorized
    });
};

// Fetch single user
export const useUser = (id) => {
    return useQuery({
        queryKey: userKeys.detail(id),
        queryFn: async () => {
            const { data } = await client.get(`/users/${id}`);
            return data;
        },
        enabled: !!id,
    });
};
