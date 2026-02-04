import React from 'react';

export const SkeletonCard = () => {
    return (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden animate-pulse">
            {/* Image Skeleton */}
            <div className="h-48 bg-gray-200"></div>

            {/* Content Skeleton */}
            <div className="p-5">
                {/* Title and Price */}
                <div className="flex justify-between items-start mb-3">
                    <div className="h-6 bg-gray-200 rounded w-2/3"></div>
                    <div className="h-5 bg-gray-200 rounded w-20"></div>
                </div>

                {/* Address */}
                <div className="h-4 bg-gray-200 rounded w-full mb-4"></div>

                {/* Tags */}
                <div className="flex gap-2 mb-5">
                    <div className="h-5 bg-gray-200 rounded w-16"></div>
                    <div className="h-5 bg-gray-200 rounded w-20"></div>
                </div>

                {/* Buttons */}
                <div className="flex gap-2">
                    <div className="flex-1 h-10 bg-gray-200 rounded-lg"></div>
                    <div className="h-10 w-10 bg-gray-200 rounded-lg"></div>
                    <div className="h-10 w-10 bg-gray-200 rounded-lg"></div>
                </div>
            </div>
        </div>
    );
};

export const SkeletonTable = ({ rows = 5 }) => {
    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                        <th className="px-6 py-4">
                            <div className="h-3 bg-gray-200 rounded w-20 animate-pulse"></div>
                        </th>
                        <th className="px-6 py-4">
                            <div className="h-3 bg-gray-200 rounded w-32 animate-pulse"></div>
                        </th>
                        <th className="px-6 py-4">
                            <div className="h-3 bg-gray-200 rounded w-24 animate-pulse"></div>
                        </th>
                        <th className="px-6 py-4">
                            <div className="h-3 bg-gray-200 rounded w-20 animate-pulse"></div>
                        </th>
                        <th className="px-6 py-4">
                            <div className="h-3 bg-gray-200 rounded w-16 animate-pulse"></div>
                        </th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                    {Array.from({ length: rows }).map((_, index) => (
                        <tr key={index} className="animate-pulse">
                            <td className="px-6 py-4">
                                <div className="flex items-center gap-4">
                                    <div className="w-10 h-10 bg-gray-200 rounded-lg"></div>
                                    <div className="space-y-2">
                                        <div className="h-4 bg-gray-200 rounded w-32"></div>
                                        <div className="h-3 bg-gray-200 rounded w-24"></div>
                                    </div>
                                </div>
                            </td>
                            <td className="px-6 py-4">
                                <div className="space-y-2">
                                    <div className="h-4 bg-gray-200 rounded w-20"></div>
                                    <div className="h-3 bg-gray-200 rounded w-40"></div>
                                </div>
                            </td>
                            <td className="px-6 py-4">
                                <div className="h-4 bg-gray-200 rounded w-24"></div>
                            </td>
                            <td className="px-6 py-4">
                                <div className="h-6 bg-gray-200 rounded w-16"></div>
                            </td>
                            <td className="px-6 py-4">
                                <div className="flex justify-end gap-2">
                                    <div className="h-8 w-8 bg-gray-200 rounded"></div>
                                    <div className="h-8 w-8 bg-gray-200 rounded"></div>
                                    <div className="h-8 w-8 bg-gray-200 rounded"></div>
                                </div>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

export const SkeletonList = ({ count = 6 }) => {
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: count }).map((_, index) => (
                <SkeletonCard key={index} />
            ))}
        </div>
    );
};

export const SkeletonText = ({ lines = 3, className = '' }) => {
    return (
        <div className={`space-y-3 ${className}`}>
            {Array.from({ length: lines }).map((_, index) => (
                <div
                    key={index}
                    className="h-4 bg-gray-200 rounded animate-pulse"
                    style={{ width: `${100 - (index * 10)}%` }}
                ></div>
            ))}
        </div>
    );
};

export const SkeletonForm = () => {
    return (
        <div className="space-y-6 animate-pulse">
            {Array.from({ length: 4 }).map((_, index) => (
                <div key={index}>
                    <div className="h-4 bg-gray-200 rounded w-24 mb-2"></div>
                    <div className="h-10 bg-gray-200 rounded w-full"></div>
                </div>
            ))}
            <div className="flex gap-3 pt-4">
                <div className="h-10 bg-gray-200 rounded flex-1"></div>
                <div className="h-10 bg-gray-200 rounded w-24"></div>
            </div>
        </div>
    );
};

// Generic Skeleton Component
export const Skeleton = ({ className = '', width, height }) => {
    const style = {};
    if (width) style.width = width;
    if (height) style.height = height;

    return (
        <div
            className={`bg-gray-200 rounded animate-pulse ${className}`}
            style={style}
        ></div>
    );
};

export default {
    Card: SkeletonCard,
    Table: SkeletonTable,
    List: SkeletonList,
    Text: SkeletonText,
    Form: SkeletonForm,
    Skeleton
};
