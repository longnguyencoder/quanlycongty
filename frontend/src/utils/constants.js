// Status mapping for laborers
export const LABORER_STATUS = {
    AVAILABLE: 'available',
    WORKING: 'working',
    LEAVE: 'leave',
};

export const LABORER_STATUS_MAP = {
    [LABORER_STATUS.AVAILABLE]: {
        label: 'Sẵn sàng',
        color: 'bg-green-100 text-green-800',
        icon: 'CheckCircle',
    },
    [LABORER_STATUS.WORKING]: {
        label: 'Đang làm',
        color: 'bg-blue-100 text-blue-800',
        icon: 'Clock',
    },
    [LABORER_STATUS.LEAVE]: {
        label: 'Nghỉ phép',
        color: 'bg-red-100 text-red-800',
        icon: 'XCircle',
    },
};

// Gender options
export const GENDER_OPTIONS = ['Nam', 'Nữ'];

// Default categories (fallback)
export const DEFAULT_CATEGORIES = [
    'Chăm bé',
    'Chăm người già',
    'Giúp việc nhà',
];

// Pagination
export const DEFAULT_PAGE_SIZE = 6;
export const PAGE_SIZE_OPTIONS = [6, 12, 24, 48];

// API endpoints
export const API_ENDPOINTS = {
    LABORERS: '/laborers/',
    CUSTOMERS: '/customers/',
    CONTRACTS: '/contracts/',
    CATEGORIES: '/categories/',
    USERS: '/users/',
    INVOICES: '/invoices/',
};

// Date formats
export const DATE_FORMAT = 'YYYY-MM-DD';
export const DISPLAY_DATE_FORMAT = 'DD/MM/YYYY';

// File upload limits
export const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
export const MAX_PHOTOS = 10;

// Cache times (in milliseconds)
export const CACHE_TIME = {
    SHORT: 30 * 1000, // 30 seconds
    MEDIUM: 2 * 60 * 1000, // 2 minutes
    LONG: 5 * 60 * 1000, // 5 minutes
};

// Retry configuration
export const RETRY_CONFIG = {
    MAX_RETRIES: 2,
    RETRY_DELAY: 1000, // 1 second
};
