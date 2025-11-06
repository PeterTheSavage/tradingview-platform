'use client';

import { createContext, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { io, Socket } from 'socket.io-client';

interface WebSocketContextValue {
  marketSocket: Socket | null;
  userSocket: Socket | null;
  marketConnected: boolean;
  userConnected: boolean;
  subscribeMarket: (event: string, callback: (data: any) => void) => void;
  unsubscribeMarket: (event: string, callback: (data: any) => void) => void;
  emitMarket: (event: string, data?: any) => void;
  subscribeUser: (event: string, callback: (data: any) => void) => void;
  unsubscribeUser: (event: string, callback: (data: any) => void) => void;
  emitUser: (event: string, data?: any) => void;
}

const WebSocketContext = createContext<WebSocketContextValue>({
  marketSocket: null,
  userSocket: null,
  marketConnected: false,
  userConnected: false,
  subscribeMarket: () => {},
  unsubscribeMarket: () => {},
  emitMarket: () => {},
  subscribeUser: () => {},
  unsubscribeUser: () => {},
  emitUser: () => {},
});

export const useWebSocket = () => useContext(WebSocketContext);

interface WebSocketProviderProps {
  children: ReactNode;
  token?: string;
}

export function WebSocketProvider({ children, token }: WebSocketProviderProps) {
  const [marketConnected, setMarketConnected] = useState(false);
  const [userConnected, setUserConnected] = useState(false);
  const marketSocketRef = useRef<Socket | null>(null);
  const userSocketRef = useRef<Socket | null>(null);

  // Market data socket (public, no auth)
  useEffect(() => {
    const wsUrl = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:3001';
    const marketUrl = `${wsUrl}/market`;
    console.log('🔌 Connecting to Market WebSocket:', marketUrl);
    
    const socket = io(marketUrl, {
      transports: ['polling', 'websocket'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      timeout: 5000,
    });

    marketSocketRef.current = socket;

    socket.on('connect', () => {
      console.log('✅ Market WebSocket connected');
      setMarketConnected(true);
    });

    socket.on('disconnect', (reason) => {
      console.log('Market WebSocket disconnected:', reason);
      setMarketConnected(false);
    });

    socket.on('connect_error', (error) => {
      console.error('Market WebSocket connection error:', error.message);
      setMarketConnected(false);
    });

    socket.on('error', (error) => {
      console.error('Market WebSocket error:', error);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  // User data socket (private, requires JWT)
  useEffect(() => {
    if (!token) {
      console.log('⚠️ No token provided, skipping user WebSocket connection');
      return;
    }

    const wsUrl = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:3001';
    const userUrl = `${wsUrl}/user`;
    console.log('🔌 Connecting to User WebSocket:', userUrl);
    
    const socket = io(userUrl, {
      auth: { token },
      extraHeaders: {
        Authorization: `Bearer ${token}`,
      },
      transports: ['polling', 'websocket'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      timeout: 5000,
    });

    userSocketRef.current = socket;

    socket.on('connect', () => {
      console.log('✅ User WebSocket connected');
      setUserConnected(true);
    });

    socket.on('disconnect', (reason) => {
      console.log('User WebSocket disconnected:', reason);
      setUserConnected(false);
    });

    socket.on('connect_error', (error) => {
      console.error('User WebSocket connection error:', error.message);
      setUserConnected(false);
    });

    socket.on('error', (error) => {
      console.error('User WebSocket error:', error);
    });

    // Heartbeat
    const heartbeatInterval = setInterval(() => {
      if (socket.connected) {
        socket.emit('ping');
      }
    }, 30000);

    return () => {
      clearInterval(heartbeatInterval);
      socket.disconnect();
    };
  }, [token]); // Reinitialize when token changes

  const subscribeMarket = (event: string, callback: (data: any) => void) => {
    if (marketSocketRef.current) {
      marketSocketRef.current.on(event, callback);
    }
  };

  const unsubscribeMarket = (event: string, callback: (data: any) => void) => {
    if (marketSocketRef.current) {
      marketSocketRef.current.off(event, callback);
    }
  };

  const emitMarket = (event: string, data?: any) => {
    if (marketSocketRef.current?.connected) {
      marketSocketRef.current.emit(event, data);
    } else {
      console.warn('Cannot emit to market socket, not connected');
    }
  };

  const subscribeUser = (event: string, callback: (data: any) => void) => {
    if (userSocketRef.current) {
      userSocketRef.current.on(event, callback);
    }
  };

  const unsubscribeUser = (event: string, callback: (data: any) => void) => {
    if (userSocketRef.current) {
      userSocketRef.current.off(event, callback);
    }
  };

  const emitUser = (event: string, data?: any) => {
    if (userSocketRef.current?.connected) {
      userSocketRef.current.emit(event, data);
    } else {
      console.warn('Cannot emit to user socket, not connected');
    }
  };

  const value: WebSocketContextValue = {
    marketSocket: marketSocketRef.current,
    userSocket: userSocketRef.current,
    marketConnected,
    userConnected,
    subscribeMarket,
    unsubscribeMarket,
    emitMarket,
    subscribeUser,
    unsubscribeUser,
    emitUser,
  };

  return (
    <WebSocketContext.Provider value={value}>
      {children}
    </WebSocketContext.Provider>
  );
}
