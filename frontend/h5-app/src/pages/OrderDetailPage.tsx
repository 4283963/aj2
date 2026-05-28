import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, Clock, User, Phone, AlertTriangle, CheckCircle, Camera, FileText } from 'lucide-react';
import { dispatchApi, CURRENT_USER } from '../services/api';
import type { Order } from '../types';

export default function OrderDetailPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState('');
  const [showCompleteForm, setShowCompleteForm] = useState(false);

  useEffect(() => {
    if (id) loadOrder();
  }, [id]);

  async function loadOrder() {
    try {
      const res = await dispatchApi.getOrder(id!);
      if (res.data.code === 0) {
        setOrder(res.data.data);
      }
    } catch (err) {
      console.error('加载工单详情失败:', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleAccept() {
    if (!order) return;
    try {
      const res = await dispatchApi.acceptOrder(order.id);
      if (res.data.code === 0) {
        setOrder(res.data.data);
      }
    } catch (err) {
      alert('接单失败，请重试');
    }
  }

  async function handleComplete() {
    if (!order || !result.trim()) return;
    try {
      const res = await dispatchApi.completeOrder(order.id, { result });
      if (res.data.code === 0) {
        setOrder(res.data.data);
        setShowCompleteForm(false);
        alert('工单已完成');
      }
    } catch (err) {
      alert('提交失败，请重试');
    }
  }

  function getStatusConfig(status: string) {
    const map: Record<string, { text: string; color: string }> = {
      pending: { text: '待接单', color: 'text-orange-500' },
      dispatched: { text: '已派单', color: 'text-blue-500' },
      accepted: { text: '已接单', color: 'text-purple-500' },
      processing: { text: '处理中', color: 'text-yellow-600' },
      completed: { text: '已完成', color: 'text-green-500' },
      cancelled: { text: '已取消', color: 'text-gray-500' }
    };
    return map[status] || { text: status, color: 'text-gray-500' };
  }

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-gray-400">加载中...</div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8">
        <AlertTriangle className="w-16 h-16 text-gray-300 mb-4" />
        <p className="text-gray-500 mb-4">工单不存在</p>
        <button onClick={() => navigate(-1)} className="text-primary">
          返回
        </button>
      </div>
    );
  }

  const statusConfig = getStatusConfig(order.status);
  const canAccept = order.status === 'dispatched' || order.status === 'pending';
  const canComplete = order.status === 'accepted' || order.status === 'processing';
  const isCompleted = order.status === 'completed';

  return (
    <div className="h-full flex flex-col bg-gray-50">
      <div className="bg-white border-b">
        <div className="flex items-center p-4">
          <button onClick={() => navigate(-1)} className="p-2 -ml-2">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="flex-1 text-center text-lg font-semibold">工单详情</h1>
          <div className="w-9" />
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        {order.type === 'emergency' && (
          <div className="bg-red-500 text-white p-4 flex items-center gap-3">
            <AlertTriangle className="w-6 h-6 animate-pulse" />
            <div>
              <div className="font-semibold">紧急抢修</div>
              <div className="text-sm opacity-90">请立即处理</div>
            </div>
          </div>
        )}

        <div className="bg-white p-4 mb-3">
          <div className="flex items-start justify-between mb-4">
            <h2 className="text-lg font-semibold">{order.title}</h2>
            <span className={`text-sm px-2 py-1 rounded bg-gray-100 ${statusConfig.color}`}>
              {statusConfig.text}
            </span>
          </div>
          <p className="text-gray-600 text-sm">{order.description}</p>
        </div>

        <div className="bg-white p-4 mb-3 space-y-3">
          <h3 className="font-medium text-gray-700 mb-3">设备信息</h3>
          <div 
            className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg"
            onClick={() => navigate(`/devices/${order.deviceId}`)}
          >
            <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center text-xl">
              🔧
            </div>
            <div className="flex-1">
              <div className="font-medium">{order.deviceName}</div>
              <div className="text-sm text-gray-500">{order.location}</div>
            </div>
            <ArrowLeft className="w-4 h-4 text-gray-400 rotate-180" />
          </div>
        </div>

        <div className="bg-white p-4 mb-3 space-y-3">
          <h3 className="font-medium text-gray-700 mb-3">工单信息</h3>
          
          <div className="flex items-center gap-3 text-sm">
            <User className="w-4 h-4 text-gray-400" />
            <span className="text-gray-500 w-20">报修人</span>
            <span className="text-gray-800">{order.reporterName}</span>
          </div>
          
          <div className="flex items-center gap-3 text-sm">
            <Clock className="w-4 h-4 text-gray-400" />
            <span className="text-gray-500 w-20">派单时间</span>
            <span className="text-gray-800">{new Date(order.createTime).toLocaleString()}</span>
          </div>
          
          {order.acceptTime && (
            <div className="flex items-center gap-3 text-sm">
              <CheckCircle className="w-4 h-4 text-gray-400" />
              <span className="text-gray-500 w-20">接单时间</span>
              <span className="text-gray-800">{new Date(order.acceptTime).toLocaleString()}</span>
            </div>
          )}
          
          {order.completeTime && (
            <div className="flex items-center gap-3 text-sm">
              <CheckCircle className="w-4 h-4 text-green-500" />
              <span className="text-gray-500 w-20">完成时间</span>
              <span className="text-gray-800">{new Date(order.completeTime).toLocaleString()}</span>
            </div>
          )}
        </div>

        {isCompleted && order.result && (
          <div className="bg-white p-4 mb-3">
            <h3 className="font-medium text-gray-700 mb-3">处理结果</h3>
            <div className="p-3 bg-green-50 rounded-lg text-sm text-gray-700">
              {order.result}
            </div>
          </div>
        )}

        {showCompleteForm && (
          <div className="fixed inset-0 bg-black/50 flex items-end z-50" onClick={() => setShowCompleteForm(false)}>
            <div className="bg-white w-full rounded-t-2xl p-6" onClick={e => e.stopPropagation()}>
              <h3 className="text-lg font-semibold mb-4">完成工单</h3>
              <textarea
                value={result}
                onChange={(e) => setResult(e.target.value)}
                placeholder="请填写处理结果..."
                className="w-full h-32 p-3 border rounded-lg resize-none mb-4"
              />
              <div className="flex gap-3">
                <button
                  onClick={() => setShowCompleteForm(false)}
                  className="flex-1 py-3 border rounded-lg text-gray-600"
                >
                  取消
                </button>
                <button
                  onClick={handleComplete}
                  disabled={!result.trim()}
                  className="flex-1 py-3 bg-primary text-white rounded-lg disabled:opacity-50"
                >
                  提交
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {!isCompleted && (
        <div className="bg-white border-t p-4 safe-bottom">
          {canAccept && (
            <button
              onClick={handleAccept}
              className="w-full py-3 bg-primary text-white rounded-lg font-medium"
            >
              立即接单
            </button>
          )}
          {canComplete && (
            <button
              onClick={() => setShowCompleteForm(true)}
              className="w-full py-3 bg-green-500 text-white rounded-lg font-medium"
            >
              完成工单
            </button>
          )}
        </div>
      )}
    </div>
  );
}
