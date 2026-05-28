import { useState, useEffect } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { Home, QrCode, ClipboardList, User, Bell, Users } from 'lucide-react';
import HomePage from './pages/HomePage';
import ScanPage from './pages/ScanPage';
import OrdersPage from './pages/OrdersPage';
import ProfilePage from './pages/ProfilePage';
import OrderDetailPage from './pages/OrderDetailPage';
import DeviceDetailPage from './pages/DeviceDetailPage';
import TempAuthListPage from './pages/parent/TempAuthListPage';
import CreateTempAuthPage from './pages/parent/CreateTempAuthPage';
import TempAuthDetailPage from './pages/parent/TempAuthDetailPage';
import { useSocket } from './hooks/useSocket';
import { CURRENT_USER } from './services/api';
import type { Notification } from './types';

function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const [showNotification, setShowNotification] = useState(false);
  const [latestNotification, setLatestNotification] = useState<Notification | null>(null);
  
  const { isConnected, notifications } = useSocket(CURRENT_USER.id);

  useEffect(() => {
    if (notifications.length > 0) {
      setLatestNotification(notifications[0]);
      setShowNotification(true);
      const timer = setTimeout(() => setShowNotification(false), 5000);
      return () => clearTimeout(timer);
    }
  }, [notifications]);

  const hideTabBar = ['/scan', '/orders/', '/devices/', '/temp-auth/'].some(path => 
    location.pathname.startsWith(path) && location.pathname !== '/temp-auth'
  );

  const tabs = [
    { path: '/', icon: Home, label: '首页' },
    { path: '/temp-auth', icon: Users, label: '接送' },
    { path: '/scan', icon: QrCode, label: '扫码' },
    { path: '/orders', icon: ClipboardList, label: '工单' },
    { path: '/profile', icon: User, label: '我的' }
  ];

  return (
    <div className="h-full flex flex-col bg-gray-50">
      {showNotification && latestNotification && (
        <div 
          className={`fixed top-0 left-0 right-0 z-50 p-4 ${
            latestNotification.type === 'emergency' ? 'bg-red-500' : 'bg-primary'
          } text-white shadow-lg transform transition-all duration-300`}
          onClick={() => {
            setShowNotification(false);
            if (latestNotification.orderId) {
              navigate(`/orders/${latestNotification.orderId}`);
            }
          }}
        >
          <div className="flex items-center gap-3">
            <Bell className="w-5 h-5 animate-pulse" />
            <div className="flex-1">
              <div className="font-semibold">{latestNotification.title}</div>
              <div className="text-sm opacity-90">{latestNotification.content}</div>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-auto pb-20">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/temp-auth" element={<TempAuthListPage />} />
          <Route path="/temp-auth/create" element={<CreateTempAuthPage />} />
          <Route path="/temp-auth/:id" element={<TempAuthDetailPage />} />
          <Route path="/scan" element={<ScanPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/orders/:id" element={<OrderDetailPage />} />
          <Route path="/devices/:id" element={<DeviceDetailPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Routes>
      </div>

      {!hideTabBar && (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 safe-bottom z-40">
          <div className="flex items-center justify-around py-2">
            {tabs.map(tab => {
              const isActive = location.pathname === tab.path;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.path}
                  onClick={() => navigate(tab.path)}
                  className={`flex flex-col items-center gap-1 px-4 py-1 min-w-[60px] ${
                    isActive ? 'text-primary' : 'text-gray-500'
                  }`}
                >
                  <Icon className="w-6 h-6" />
                  <span className="text-xs">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {isConnected && (
        <div className="fixed top-3 right-3 z-30">
          <div className="flex items-center gap-1 bg-green-500 text-white text-xs px-2 py-1 rounded-full">
            <span className="w-2 h-2 bg-white rounded-full animate-pulse" />
            在线
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
