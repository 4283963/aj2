import { useEffect, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import type { Notification } from '../types';

export function useSocket(userId: string) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);

  useEffect(() => {
    const newSocket = io('ws://localhost:3003', {
      transports: ['websocket', 'polling']
    });

    newSocket.on('connect', () => {
      console.log('WebSocket 已连接');
      setIsConnected(true);
      newSocket.emit('register', userId);
    });

    newSocket.on('disconnect', () => {
      console.log('WebSocket 已断开');
      setIsConnected(false);
    });

    newSocket.on('notification', (notification: Notification) => {
      console.log('收到通知:', notification);
      setNotifications(prev => [notification, ...prev]);
      
      if (notification.type === 'emergency') {
        if ('vibrate' in navigator) {
          navigator.vibrate([200, 100, 200, 100, 200]);
        }
      }
    });

    setSocket(newSocket);

    return () => {
      newSocket.close();
    };
  }, [userId]);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  return {
    socket,
    isConnected,
    notifications,
    clearNotifications
  };
}
