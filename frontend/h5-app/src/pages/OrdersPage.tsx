import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Clock, CheckCircle, AlertCircle, MapPin, Wrench } from 'lucide-react';
import { dispatchApi, CURRENT_USER } from '../services/api';
import type { Order } from '../types';

const tabs = [
  { key: 'all', label: '全部' },
  { key: 'pending', label: '待处理' },
  { key: 'processing', label: '处理中' },
  { key: 'completed', label: '已完成' }
];

export default function OrdersPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('all');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadOrders();
  }, [activeTab]);

  async function loadOrders() {
    try {
      setLoading(true);
      const params: any = { assigneeId: CURRENT_USER.id };
      if (activeTab !== 'all') {
        params.status = activeTab === 'pending' ? 'dispatched' : activeTab;
      }
      const res = await dispatchApi.getOrders(params);
      if (res.data.code === 0) {
        setOrders(res.data.data);
      }
    } catch (err) {
      console.error('加载工单失败:', err);
    } finally {
      setLoading(false);
    }
  }

  function getStatusConfig(status: string) {
    const map: Record<string, { text: string; color: string; bg: string }> = {
      pending: { text: '待接单', color: 'text-orange-500', bg: 'bg-orange-50' },
      dispatched: { text: '已派单', color: 'text-blue-500', bg: 'bg-blue-50' },
      accepted: { text: '已接单', color: 'text-purple-500', bg: 'bg-purple-50' },
      processing: { text: '处理中', color: 'text-yellow-600', bg: 'bg-yellow-50' },
      completed: { text: '已完成', color: 'text-green-500', bg: 'bg-green-50' },
      cancelled: { text: '已取消', color: 'text-gray-500', bg: 'bg-gray-50' }
    };
    return map[status] || { text: status, color: 'text-gray-500', bg: 'bg-gray-50' };
  }

  function getLevelConfig(level: string) {
    const map: Record<string, { text: string; color: string }> = {
      urgent: { text: '紧急', color: 'text-red-500' },
      normal: { text: '普通', color: 'text-gray-500' },
      low: { text: '低', color: 'text-gray-400' }
    };
    return map[level] || { text: level, color: 'text-gray-500' };
  }

  return (
    <div className="h-full flex flex-col bg-gray-50">
      <div className="bg-white border-b">
        <div className="flex items-center p-4">
          <button onClick={() => navigate(-1)} className="p-2 -ml-2">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="flex-1 text-center text-lg font-semibold">我的工单</h1>
          <div className="w-9" />
        </div>
        
        <div className="flex">
          {tabs.map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex-1 py-3 text-sm font-medium relative ${
                activeTab === tab.key ? 'text-primary' : 'text-gray-500'
              }`}
            >
              {tab.label}
              {activeTab === tab.key && (
                <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-primary rounded-full" />
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4">
        {loading ? (
          <div className="text-center py-12 text-gray-400">加载中...</div>
        ) : orders.length === 0 ? (
          <div className="text-center py-12">
            <Wrench className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-400">暂无工单</p>
          </div>
        ) : (
          <div className="space-y-3">
            {orders.map(order => {
              const statusConfig = getStatusConfig(order.status);
              const levelConfig = getLevelConfig(order.level);
              return (
                <div
                  key={order.id}
                  onClick={() => navigate(`/orders/${order.id}`)}
                  className={`bg-white rounded-xl shadow-sm p-4 active:bg-gray-50 ${
                    order.type === 'emergency' ? 'border-l-4 border-red-500' : ''
                  }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-medium text-gray-800">{order.title}</h3>
                        {order.type === 'emergency' && (
                          <span className="text-xs bg-red-100 text-red-500 px-2 py-0.5 rounded">
                            紧急
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 text-sm text-gray-500">
                        <MapPin className="w-4 h-4" />
                        {order.location}
                      </div>
                    </div>
                    <span className={`text-xs px-2 py-1 rounded ${statusConfig.bg} ${statusConfig.color}`}>
                      {statusConfig.text}
                    </span>
                  </div>
                  
                  <div className="flex items-center justify-between text-xs text-gray-400">
                    <div className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(order.createTime).toLocaleString()}
                    </div>
                    <span className={levelConfig.color}>{levelConfig.text}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
