import { useEffect, useRef, useState } from 'react';

export const useWebSocket = (userId) => {
    const ws = useRef(null);
    const [isConnected, setIsConnected] = useState(false);
    const [messages, setMessages] = useState([]);
    const reconnectTimeout = useRef(null);

    useEffect(() => {
        if (!userId) return;

        const connect = () => {
            // Connect to WebSocket via Vite Proxy
            const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
            const wsUrl = `${protocol}//${window.location.host}/chat/ws/${userId}`;

            ws.current = new WebSocket(wsUrl);

            ws.current.onopen = () => {
                console.log('WebSocket connected to:', wsUrl);
                setIsConnected(true);
            };

            ws.current.onmessage = (event) => {
                const data = JSON.parse(event.data);
                console.log('Received message:', data);

                if (data.type === 'message') {
                    setMessages(prev => [...prev, data]);
                }
            };

            ws.current.onclose = (event) => {
                console.log('WebSocket disconnected. Code:', event.code, 'Reason:', event.reason);
                setIsConnected(false);

                // Auto-reconnect after 3 seconds
                reconnectTimeout.current = setTimeout(() => {
                    console.log('Attempting to reconnect...');
                    connect();
                }, 3000);
            };

            ws.current.onerror = (error) => {
                console.error('WebSocket error details:', error);
            };
        };

        connect();

        return () => {
            if (reconnectTimeout.current) {
                clearTimeout(reconnectTimeout.current);
            }
            ws.current?.close();
        };
    }, [userId]);

    const sendMessage = (roomId, message) => {
        if (ws.current && ws.current.readyState === 1) { // 1 = OPEN
            ws.current.send(JSON.stringify({
                room_id: roomId,
                message: message
            }));
            return true;
        }
        console.warn('Cannot send message: WebSocket is not open (state: ' + (ws.current?.readyState ?? 'null') + ')');
        return false;
    };

    const clearMessages = () => {
        setMessages([]);
    };

    return { isConnected, messages, sendMessage, clearMessages };
};
