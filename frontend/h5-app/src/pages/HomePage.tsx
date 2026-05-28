import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { QrCode, ClipboardList, AlertTriangle, CheckCircle, Clock, Wrench, MapPin } from 'lucide-react';
import { dispatchApi, inspectionApi, CURRENT_USER } from '../services/api';
import type { Order } from '../types';

export default function HomePage() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({ todayTotal: 0, completed: 0, processing: 0, pending: 0 });
  const [inspectionStats, setInspectionStats] = useState({ todayCheckins: 0, todayRecords: 0, abnormalCount: 0 });
  const [urgentOrders, setUrgentOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 30000);
    return () => clearInterval(interval);
  }, []);

  async function loadData() {
    try {
      const [orderRes, inspectionRes, ordersRes] = await Promise.all([
        dispatchApi.getWorkerStats(CURRENT_USER.id),
        inspectionApi.getMyTasksStats(CURRENT_USER.id),
        dispatchApi.getOrders({ assigneeId: CURRENT_USER.id, type: 'emergency' })
      ]);
      
      if (orderRes.data.code === 0) setStats(orderRes.data.data);
      if (inspectionRes.data.code === 0) setInspectionStats(inspectionRes.data.data);
      if (ordersRes.data.code === 0) {
        setUrgentOrders(ordersRes.data.data.filter(o => o.status !== 'completed').slice(0, 3));
      }
    } catch (err) {
      console.error('加载数据失败:', err);
    } finally {
      setLoading(false);
    }
  }

  const quickActions = [
    { icon: QrCode, label: '扫码签到', color: 'bg-primary', action: () => navigate('/scan') },
    { icon: ClipboardList, label: '我的工单', color: 'bg-green-500', action: () => navigate('/orders') },
    { icon: Wrench, label: '故障上报', color: 'bg-orange-500', action: () => navigate('/scan?mode=report') }
  ];

  return (
    <div className="pb-4">
      <div className="bg-gradient-to-r from-primary to-blue-600 text-white p-6 pb-12">
        <div className="flex items-center gap-3">
          <div className="w-14 h-14 bg-white/20 rounded-full flex items-center justify-center text-2xl">
            👨‍🔧
          </div>
          <div>
            <h1 className="text-xl font-bold">{CURRENT_USER.name}</h1>
            <p className="text-white/80 text-sm">设备维修工程师</p>
          </div>
        </div>
      </div>

      <div className="px-4 -mt-8">
        <div className="bg-white rounded-xl shadow-lg p-4">
          <div className="grid grid-cols-4 gap-3 text-center">
            <div>
              <div className="text-2xl font-bold text-primary">{stats.todayTotal}</div>
              <div className="text-xs text-gray-500">今日工单</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-green-500">{stats.completed}</div>
              <div className="text-xs text-gray-500">已完成</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-orange-500">{stats.processing}</div>
              <div className="text-xs text-gray-500">处理中</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-red-500">{stats.pending}</div>
              <div className="text-xs text-gray-500">待处理</div>
            </div>
          </div>
        </div>
      </div>

      <div className="px-4 mt-6">
        <h2 className="text-lg font-semibold mb-3">快捷操作</h2>
        <div className="grid grid-cols-3 gap-3">
          {quickActions.map((action, idx) => {
            const Icon = action.icon;
            return (
              <button
                key={idx}
                onClick={action.action}
                className="bg-white rounded-xl p-4 shadow-sm flex flex-col items-center gap-2 active:scale-95 transition-transform"
              >
                <div className={`w-12 h-12 ${action.color} rounded-full flex items-center justify-center text-white`}>
                  <Icon className="w-6 h-6" />
                </div>
                <span className="text-sm font-medium">{action.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {inspectionStats.todayCheckins > 0 && (
        <div className="px-4 mt-6">
          <h2 className="text-lg font-semibold mb-3">今日巡检</h2>
          <div className="bg-white rounded-xl shadow-sm p-4">
            <div className="flex items-center justify-around">
              <div className="text-center">
                <CheckCircle className="w-6 h-6 text-green-500 mx-auto mb-1" />
                <div className="text-xl font-bold">{inspectionStats.todayCheckins}</div>
                <div className="text-xs text-gray-500">已签到</div>
              </div>
              <div className="text-center">
                <ClipboardList className="w-6 h-6 text-blue-500 mx-auto mb-1" />
                <div className="text-xl font-bold">{inspectionStats.todayRecords}</div>
                <div className="text-xs text-gray-500">记录数</div>
              </div>
              <div className="text-center">
                <AlertTriangle className="w-6 h-6 text-red-500 mx-auto mb-1" />
                <div className="text-xl font-bold">{inspectionStats.abnormalCount}</div>
                <div className="text-xs text-gray-500">异常数</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {urgentOrders.length > 0 && (
        <div className="px-4 mt-6">
          <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-500" />
            紧急工单
          </h2>
          <div className="space-y-3">
            {urgentOrders.map(order => (
              <div
                key={order.id}
                onClick={() => navigate(`/orders/${order.id}`)}
                className="bg-white rounded-xl shadow-sm p-4 border-l-4 border-red-500 active:bg-gray-50"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="font-semibold text-gray-800">{order.title}</div>
                    <div className="flex items-center gap-1 text-sm text-gray-500 mt-1">
                      <MapPin className="w-4 h-4" />
                      {order.location}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-orange-500 bg-orange-50 px-2 py-1 rounded">
                    <Clock className="w-3 h-3" />
                    紧急
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
