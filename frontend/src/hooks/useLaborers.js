import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import client from '../api/client';

// Query Keys
export const laborerKeys = {
    all: ['laborers'],
    lists: () => [...laborerKeys.all, 'list'],
    list: (filters) => [...laborerKeys.lists(), filters],
    details: () => [...laborerKeys.all, 'detail'],
    detail: (id) => [...laborerKeys.details(), id],
};

// Fetch laborers with filters
export const useLaborers = (params = {}) => {
    return useQuery({
        queryKey: laborerKeys.list(params),
        queryFn: async () => {
            const { data } = await client.get('/laborers/', { params });
            return data;
        },
        keepPreviousData: true, // Keep previous data while fetching new data
        staleTime: 30 * 1000, // Consider data fresh for 30 seconds
    });
};

// Fetch single laborer
export const useLaborer = (id) => {
    return useQuery({
        queryKey: laborerKeys.detail(id),
        queryFn: async () => {
            const { data } = await client.get(`/laborers/${id}`);
            return data;
        },
        enabled: !!id, // Only run query if id exists
    });
};

// Create laborer mutation
export const useCreateLaborer = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (laborerData) => {
            const { data } = await client.post('/laborers/', laborerData);
            return data;
        },
        onSuccess: () => {
            // Invalidate and refetch laborers list
            queryClient.invalidateQueries({ queryKey: laborerKeys.lists() });
        },
    });
};

// Update laborer mutation
export const useUpdateLaborer = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ id, ...laborerData }) => {
            const { data } = await client.put(`/laborers/${id}`, laborerData);
            return data;
        },
        onSuccess: (data, variables) => {
            // Invalidate lists
            queryClient.invalidateQueries({ queryKey: laborerKeys.lists() });
            // Update the specific laborer in cache
            queryClient.setQueryData(laborerKeys.detail(variables.id), data);
        },
    });
};

// Delete laborer mutation
export const useDeleteLaborer = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (id) => {
            await client.delete(`/laborers/${id}`);
            return id;
        },
        onSuccess: () => {
            // Invalidate laborers list
            queryClient.invalidateQueries({ queryKey: laborerKeys.lists() });
        },
    });
};

// Upload laborer image
export const useUploadLaborerImage = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ id, file }) => {
            const formData = new FormData();
            formData.append('file', file);
            const { data } = await client.post(`/laborers/${id}/upload-image`, formData);
            return data;
        },
        onSuccess: (data, variables) => {
            // Invalidate the specific laborer
            queryClient.invalidateQueries({ queryKey: laborerKeys.detail(variables.id) });
            // Also invalidate lists to update thumbnails
            queryClient.invalidateQueries({ queryKey: laborerKeys.lists() });
        },
    });
};

// Upload laborer photos
export const useUploadLaborerPhotos = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ id, files }) => {
            const formData = new FormData();
            files.forEach(file => {
                formData.append('files', file);
            });
            const { data } = await client.post(`/laborers/${id}/upload-photos`, formData);
            return data;
        },
        onSuccess: (data, variables) => {
            // Invalidate the specific laborer
            queryClient.invalidateQueries({ queryKey: laborerKeys.detail(variables.id) });
        },
    });
};

// Delete laborer photo
export const useDeleteLaborerPhoto = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (photoId) => {
            await client.delete(`/laborers/photos/${photoId}`);
            return photoId;
        },
        onSuccess: () => {
            // Invalidate all laborer details (we don't know which laborer this photo belongs to)
            queryClient.invalidateQueries({ queryKey: laborerKeys.details() });
        },
    });
};

// Export laborers
export const useExportLaborers = () => {
    return useMutation({
        mutationFn: async () => {
            const response = await client.get('/laborers/export', { responseType: 'blob' });
            return response.data;
        },
    });
};

// Import laborers
export const useImportLaborers = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (file) => {
            const formData = new FormData();
            formData.append('file', file);
            const { data } = await client.post('/laborers/import', formData);
            return data;
        },
        onSuccess: () => {
            // Invalidate all laborers data
            queryClient.invalidateQueries({ queryKey: laborerKeys.all });
        },
    });
};
