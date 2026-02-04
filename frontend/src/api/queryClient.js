import { QueryClient } from '@tanstack/react-query';

// Create a client with default options
export const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            // Retry failed requests
            retry: (failureCount, error) => {
                // Don't retry on 4xx errors (client errors)
                if (error?.response?.status >= 400 && error?.response?.status < 500) {
                    return false;
                }
                // Retry up to 2 times for other errors
                return failureCount < 2;
            },
            // Refetch on window focus
            refetchOnWindowFocus: true,
            // Stale time: data is considered fresh for 30 seconds
            staleTime: 30 * 1000,
            // Cache time: unused data stays in cache for 5 minutes
            cacheTime: 5 * 60 * 1000,
            // Refetch on reconnect
            refetchOnReconnect: true,
            // Show cached data while refetching
            refetchOnMount: true,
        },
        mutations: {
            // Retry failed mutations once
            retry: 1,
            // Default error handler for mutations
            onError: (error) => {
                console.error('Mutation error:', error);
                // You can add global error handling here
                // For example, show a toast notification
            },
        },
    },
});

export default queryClient;
