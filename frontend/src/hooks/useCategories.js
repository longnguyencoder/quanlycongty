import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import client from '../api/client';

// Query Keys
export const categoryKeys = {
    all: ['categories'],
    lists: () => [...categoryKeys.all, 'list'],
    list: (filters) => [...categoryKeys.lists(), filters],
};

// Fetch all categories
export const useCategories = (params = {}) => {
    return useQuery({
        queryKey: categoryKeys.list(params),
        queryFn: async () => {
            const { data } = await client.get('/categories/', { params });
            return data;
        },
        staleTime: 5 * 60 * 1000, // Categories don't change often, cache for 5 minutes
    });
};

// Create category mutation
export const useCreateCategory = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (categoryData) => {
            const { data } = await client.post('/categories/', categoryData);
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: categoryKeys.all });
        },
    });
};

// Update category mutation
export const useUpdateCategory = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ id, ...categoryData }) => {
            const { data } = await client.put(`/categories/${id}`, categoryData);
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: categoryKeys.all });
        },
    });
};

// Delete category mutation
export const useDeleteCategory = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (id) => {
            await client.delete(`/categories/${id}`);
            return id;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: categoryKeys.all });
        },
    });
};
