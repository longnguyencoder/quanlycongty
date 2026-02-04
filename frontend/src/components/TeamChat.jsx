import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useWebSocket } from '../hooks/useWebSocket';
import client from '../api/client';
import { Send, Users, MessageCircle, X, Plus, Search } from 'lucide-react';

const TeamChat = () => {
    const { user } = useAuth();
    const { isConnected, messages: wsMessages, sendMessage, clearMessages } = useWebSocket(user?.id);

    const [rooms, setRooms] = useState([]);
    const [activeRoom, setActiveRoom] = useState(null);
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [isOpen, setIsOpen] = useState(false);
    const [showNewChat, setShowNewChat] = useState(false);
    const [availableUsers, setAvailableUsers] = useState([]);
    const [totalUnread, setTotalUnread] = useState(0);
    const [mobileView, setMobileView] = useState('list'); // 'list' or 'chat'

    const messagesEndRef = useRef(null);

    useEffect(() => {
        if (user) {
            fetchRooms();
            fetchUsers();
        }
    }, [user]);

    // Auto-select first room if none selected
    useEffect(() => {
        if (rooms.length > 0 && !activeRoom) {
            setActiveRoom(rooms[0]);
        }
    }, [rooms]);

    useEffect(() => {
        if (activeRoom) {
            fetchMessages(activeRoom.id);
            clearMessages();
        }
    }, [activeRoom]);

    useEffect(() => {
        // Xử lý tin nhắn thực tế từ WebSocket
        if (wsMessages.length > 0) {
            const latestMsg = wsMessages[wsMessages.length - 1];

            // Nếu tin nhắn thuộc phòng đang mở
            if (latestMsg.room_id === activeRoom?.id) {
                // Nếu là tin nhắn của người khác, hoặc tin nhắn của mình đã quay lại
                // (Xóa bỏ tin nhắn "sending" tạm thời nếu có cùng nội dung/thời điểm - đơn giản là lọc)
                setMessages(prev => {
                    // Loại bỏ tin nhắn tạm thời nếu tin nhắn thực tế đã về
                    const filtered = prev.filter(m => !m.isSending || m.message !== latestMsg.message);
                    return [...filtered, latestMsg];
                });
                scrollToBottom();
            } else {
                // Nếu tin nhắn ở phòng khác, fetch lại danh sách phòng để hiện thông báo chưa đọc
                fetchRooms();
            }
        }
    }, [wsMessages]);

    const fetchRooms = async () => {
        try {
            const { data } = await client.get('/chat/rooms');
            setRooms(data);

            // Calculate total unread
            const unread = data.reduce((sum, room) => sum + (room.unread_count || 0), 0);
            setTotalUnread(unread);

            if (data.length > 0 && !activeRoom) {
                setActiveRoom(data[0]);
            }
            return data;
        } catch (error) {
            console.error('Failed to fetch rooms', error);
        }
    };

    const fetchMessages = async (roomId) => {
        try {
            const { data } = await client.get(`/chat/rooms/${roomId}/messages`);
            setMessages(data);
            scrollToBottom();
        } catch (error) {
            console.error('Failed to fetch messages', error);
        }
    };

    const fetchUsers = async () => {
        try {
            const { data } = await client.get('/chat/users');
            setAvailableUsers(data);
        } catch (error) {
            console.error('Failed to fetch users', error);
        }
    };

    const handleSend = () => {
        if (!input.trim() || !activeRoom) return;

        // Optimistic UI: Thêm tin nhắn vào danh sách ngay lập tức để tạo cảm giác nhanh
        const tempMsg = {
            id: Date.now(),
            room_id: activeRoom.id,
            user_id: user.id,
            user_name: user.full_name,
            message: input,
            created_at: new Date().toISOString(),
            isSending: true
        };

        setMessages(prev => [...prev, tempMsg]);
        scrollToBottom();

        const success = sendMessage(activeRoom.id, input);
        if (success) {
            setInput('');
        }
    };

    const handleCreateRoom = async (userId) => {
        try {
            console.log('Creating room with user:', userId);
            const { data } = await client.post('/chat/rooms', {
                member_ids: [userId]
            });
            console.log('Room created/retrieved:', data);

            const updatedRooms = await fetchRooms();
            setShowNewChat(false);

            // Find the room in the freshly fetched data
            const newRoom = updatedRooms?.find(r => r.id === data.id);
            if (newRoom) {
                setActiveRoom(newRoom);
            } else if (data.id) {
                // Fallback: use the name of the user we just started chatting with
                const selectedUser = availableUsers.find(u => u.id === userId);
                setActiveRoom({
                    id: data.id,
                    name: selectedUser?.full_name || 'Cuộc trò chuyện mới'
                });
            }
        } catch (error) {
            console.error('Failed to create room', error);
        }
    };

    const scrollToBottom = () => {
        setTimeout(() => {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 100);
    };

    const formatTime = (dateString) => {
        const date = new Date(dateString);
        return date.toLocaleTimeString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    if (!user) return null;

    return (
        <>
            {/* Floating button */}
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="fixed bottom-6 right-6 w-16 h-16 bg-primary text-white rounded-full shadow-2xl hover:scale-110 transition-all z-50 flex items-center justify-center"
            >
                <MessageCircle size={28} />
                {totalUnread > 0 && (
                    <span className="absolute -top-1 -right-1 w-6 h-6 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center animate-pulse">
                        {totalUnread > 9 ? '9+' : totalUnread}
                    </span>
                )}
            </button>

            {/* Chat window */}
            {isOpen && (
                <div className="fixed inset-0 md:inset-auto md:bottom-24 md:right-6 w-full h-[100dvh] md:w-[85vw] md:h-[75vh] lg:w-[900px] lg:h-[650px] bg-white md:rounded-2xl shadow-2xl border border-gray-200 z-[100] flex overflow-hidden animate-in slide-in-from-bottom-4 duration-300">
                    {/* Sidebar - Room list */}
                    <div className={`${mobileView === 'chat' ? 'hidden md:flex' : 'flex'} w-full md:w-80 bg-white border-r border-gray-100 flex-col transition-all`}>
                        <div className="p-5 border-b border-primary/20 bg-primary">
                            <div className="flex items-center justify-between mb-3">
                                <h3 className="font-bold text-lg text-white">Tin nhắn</h3>
                                <button
                                    onClick={() => setShowNewChat(!showNewChat)}
                                    className="p-2 hover:bg-white/20 rounded-lg transition-all text-white"
                                >
                                    <Plus size={20} strokeWidth={2.5} />
                                </button>
                            </div>

                            {showNewChat && (
                                <div className="mb-4 p-3 bg-white rounded-2xl border border-gray-200 max-h-48 overflow-y-auto">
                                    <p className="text-xs font-bold text-gray-400 uppercase mb-2">Bắt đầu chat</p>
                                    {availableUsers.map(u => (
                                        <div
                                            key={u.id}
                                            onClick={() => handleCreateRoom(u.id)}
                                            className="flex items-center gap-2 p-2 hover:bg-gray-50 rounded-xl cursor-pointer"
                                        >
                                            <div className="w-8 h-8 bg-primary/10 text-primary rounded-full flex items-center justify-center font-bold">
                                                {u.full_name[0]}
                                            </div>
                                            <div className="flex-1">
                                                <p className="text-sm font-bold">{u.full_name}</p>
                                                <p className="text-xs text-gray-400">{u.role}</p>
                                            </div>
                                            {u.is_online && (
                                                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="flex-1 overflow-y-auto p-2 space-y-1">
                            {rooms.map(room => (
                                <div
                                    key={room.id}
                                    onClick={() => {
                                        setActiveRoom(room);
                                        setMobileView('chat');
                                    }}
                                    className={`p-3.5 rounded-xl cursor-pointer transition-all border ${activeRoom?.id === room.id
                                        ? 'bg-primary text-white shadow-md border-primary'
                                        : 'hover:bg-gray-50 border-transparent hover:border-gray-200'
                                        }`}
                                >
                                    <div className="flex items-start justify-between">
                                        <p className="font-bold text-sm truncate flex-1">
                                            {room.name || (room.is_group ? `Nhóm ${room.member_count} người` : 'Chat 1-1')}
                                        </p>
                                        {room.unread_count > 0 && (
                                            <span className={`text-xs font-black px-2 py-0.5 rounded-full ${activeRoom?.id === room.id ? 'bg-white text-primary' : 'bg-red-500 text-white'
                                                }`}>
                                                {room.unread_count}
                                            </span>
                                        )}
                                    </div>
                                    {room.last_message && (
                                        <p className="text-xs opacity-60 truncate mt-1">
                                            {room.last_message}
                                        </p>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Main chat area */}
                    <div className={`${mobileView === 'list' ? 'hidden md:flex' : 'flex'} flex-1 flex-col h-full bg-white`}>
                        {/* Header */}
                        <div className="bg-primary text-white p-4 flex items-center gap-3 shadow-sm">
                            {/* Mobile Back Button */}
                            <button
                                onClick={() => setMobileView('list')}
                                className="md:hidden p-2 -ml-2 hover:bg-white/20 rounded-full transition-all"
                            >
                                <Users size={20} />
                            </button>

                            <div className="flex-1 min-w-0">
                                <h3 className="font-bold text-base md:text-lg truncate text-white">
                                    {activeRoom?.name || 'Đang tải...'}
                                </h3>
                                <p className="text-[10px] md:text-xs opacity-80 flex items-center gap-1">
                                    <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-400' : 'bg-red-400'}`}></span>
                                    {isConnected ? 'Đã kết nối' : 'Đang thử lại...'}
                                </p>
                            </div>

                            <div className="flex items-center gap-1">
                                <button
                                    onClick={() => setIsOpen(false)}
                                    className="p-2 hover:bg-white/20 rounded-xl transition-all"
                                >
                                    <X size={24} />
                                </button>
                            </div>
                        </div>

                        {/* Messages */}
                        <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-3 bg-gradient-to-b from-gray-50 to-white">
                            {!activeRoom ? (
                                <div className="flex items-center justify-center h-full text-gray-400">
                                    <div className="text-center p-8">
                                        <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                            <Users size={40} className="opacity-50 text-primary" />
                                        </div>
                                        <p className="font-black text-xl text-gray-800 mb-2">Sẵn sàng trò chuyện?</p>
                                        <p className="text-sm mb-6 max-w-xs mx-auto">Hãy chọn một thành viên từ danh sách bên cạnh hoặc bắt đầu cuộc hội thoại mới!</p>
                                        <button
                                            onClick={() => setShowNewChat(true)}
                                            className="px-8 py-3 bg-primary text-white rounded-2xl font-black shadow-xl hover:scale-105 transition-all flex items-center gap-2 mx-auto animate-bounce"
                                        >
                                            <Plus size={20} />
                                            Chọn người để Chat ngay
                                        </button>
                                    </div>
                                </div>
                            ) : messages.length === 0 ? (
                                <div className="flex items-center justify-center h-full text-gray-400">
                                    <div className="text-center">
                                        <MessageCircle size={48} className="mx-auto mb-2 opacity-30 text-primary" />
                                        <p className="font-bold text-gray-600">Đang bắt đầu cuộc trò chuyện...</p>
                                        <p className="text-sm">Hãy gửi tin nhắn đầu tiên để chào hỏi!</p>
                                    </div>
                                </div>
                            ) : messages.map((msg, i) => {
                                const isOwn = msg.user_id === user?.id;
                                return (
                                    <div key={i} className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}>
                                        <div className={`max-w-[85%] md:max-w-[70%]`}>
                                            {!isOwn && (
                                                <p className="text-xs text-gray-500 font-bold mb-1 ml-2">
                                                    {msg.user_name}
                                                </p>
                                            )}
                                            <div className={`p-3 sm:p-4 rounded-2xl ${isOwn
                                                ? 'bg-primary text-white rounded-br-sm shadow-md'
                                                : 'bg-white text-gray-900 rounded-bl-sm shadow-sm border border-gray-100'
                                                }`}>
                                                <p className="text-sm md:text-base break-words">{msg.message}</p>
                                                <p className={`text-[10px] mt-1 ${isOwn ? 'opacity-70' : 'opacity-50'}`}>
                                                    {formatTime(msg.created_at)}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })
                            }
                            <div ref={messagesEndRef} />
                        </div>

                        {/* Input */}
                        <div className="p-4 border-t border-gray-100 bg-white shadow-sm">
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    value={input}
                                    onChange={e => setInput(e.target.value)}
                                    onKeyPress={e => e.key === 'Enter' && handleSend()}
                                    placeholder={!activeRoom ? "Chọn phòng..." : isConnected ? "Nhập tin nhắn..." : "Đang kết nối..."}
                                    disabled={!isConnected || !activeRoom}
                                    className={`flex-1 p-3.5 border-2 rounded-xl outline-none transition-all text-sm md:text-base font-medium ${!activeRoom ? 'bg-gray-50 border-gray-200 cursor-not-allowed' :
                                        isConnected ? 'border-gray-200 focus:border-primary focus:ring-2 focus:ring-primary/20 bg-white' :
                                            'bg-red-50 border-red-200 cursor-wait'
                                        }`}
                                />
                                <button
                                    onClick={handleSend}
                                    disabled={!isConnected || !input.trim() || !activeRoom}
                                    className={`px-5 md:px-6 py-3 rounded-xl font-bold transition-all flex items-center justify-center gap-2 ${!isConnected || !input.trim() || !activeRoom
                                        ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                                        : 'bg-primary text-white hover:bg-primary-dark shadow-md active:scale-95'
                                        }`}
                                >
                                    <Send size={20} />
                                    <span className="hidden md:inline">Gửi</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default TeamChat;
