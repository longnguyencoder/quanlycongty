import React, { useState, useRef, useEffect } from 'react';
import { Search, ChevronDown } from 'lucide-react';

const SearchableSelect = ({
    options,
    value,
    onChange,
    placeholder = "-- Chọn --",
    label,
    required = false,
    className = "",
    disabled = false
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const dropdownRef = useRef(null);

    // Normalize value to string for comparison
    const currentValue = value?.toString() || '';

    const filteredOptions = options.filter(option =>
        option.label.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (option.subLabel && option.subLabel.toLowerCase().includes(searchTerm.toLowerCase()))
    );

    const selectedOption = options.find(opt => opt.value?.toString() === currentValue);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleToggle = () => {
        if (!disabled) {
            setIsOpen(!isOpen);
            if (!isOpen) setSearchTerm('');
        }
    };

    return (
        <div className={`relative ${className}`} ref={dropdownRef}>
            {label && (
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                    {label}
                </label>
            )}
            <div
                onClick={handleToggle}
                className={`w-full bg-white border ${isOpen ? 'border-primary ring-2 ring-primary/10' : 'border-gray-300'} ${disabled ? 'bg-gray-50 cursor-not-allowed opacity-70' : 'cursor-pointer'} rounded-lg p-3 font-bold flex justify-between items-center transition-all min-h-[50px]`}
            >
                <span className={selectedOption ? "text-gray-900 truncate pr-2" : "text-gray-400"}>
                    {selectedOption ? selectedOption.label : placeholder}
                </span>
                <ChevronDown size={18} className={`text-gray-400 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </div>

            {isOpen && (
                <div className="absolute z-[100] w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-xl animate-in fade-in zoom-in-95 duration-100 overflow-hidden">
                    <div className="p-2 border-b border-gray-100 bg-gray-50">
                        <div className="relative">
                            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input
                                autoFocus
                                type="text"
                                className="w-full pl-9 pr-3 py-2 bg-white border border-gray-200 rounded-md text-sm outline-none focus:ring-1 focus:ring-primary/30 font-medium"
                                placeholder="Gõ để tìm kiếm..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                onClick={(e) => e.stopPropagation()}
                            />
                        </div>
                    </div>
                    <div className="max-h-60 overflow-y-auto scrollbar-thin scrollbar-thumb-gray-200 scrollbar-track-transparent">
                        {filteredOptions.length > 0 ? (
                            filteredOptions.map((option) => (
                                <div
                                    key={option.value}
                                    className={`px-4 py-2.5 text-sm cursor-pointer hover:bg-primary/5 transition-colors flex flex-col gap-0.5 ${currentValue === option.value?.toString() ? 'bg-primary/10 text-primary font-bold border-l-4 border-primary' : 'text-gray-700 border-l-4 border-transparent'}`}
                                    onClick={() => {
                                        onChange({ target: { value: option.value } });
                                        setIsOpen(false);
                                        setSearchTerm('');
                                    }}
                                >
                                    <span className="truncate">{option.label}</span>
                                    {option.subLabel && <span className="text-[10px] opacity-60 font-normal truncate italic">{option.subLabel}</span>}
                                </div>
                            ))
                        ) : (
                            <div className="px-4 py-6 text-center text-sm text-gray-400 italic">
                                Không tìm thấy kết quả cho "{searchTerm}"
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Native hidden select for form validation/accessibility */}
            <select
                required={required}
                value={value || ''}
                onChange={() => { }}
                className="sr-only"
                tabIndex="-1"
                aria-hidden="true"
            >
                <option value="">{placeholder}</option>
                {options.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
            </select>
        </div>
    );
};

export default SearchableSelect;
