import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, Calendar, AlertTriangle, Wrench, QrCode } from 'lucide-react';
import { assetApi } from '../services/api';
import type { Device } from '../types';

export default function DeviceDetailPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [device, setDevice] = useState<Device | null>(null);
  const [loading, setLoading] = useState(true);
  const [qrCodeUrl, setQrCodeUrl] = useState('');

  useEffect(() => {
    if (id) loadDevice();
  }, [id]);

  async function loadDevice() {
    try {
      const res = await assetApi.getDevice(id!);
      if (res.data.code === 0) {
        setDevice(res.data.data);
      }
    } catch (err) {
      console.error('加载设备详情失败:', err);
    } finally {
      setLoading(false);
    }
  }

  async function showQRCode() {
    if (!device) return;
    try {
      const res = await assetApi.getDeviceQRCode(device.id);
      if (res.data.code === 0) {
        setQrCodeUrl(res.data.data.qrCodeUrl);
      }
    } catch (err) {
      alert('获取二维码失败');
    }
  }

  function getStatusConfig(status: string) {
    const map: Record<string, { text: string; color: string; bg: string }> = {
      normal: { text: '正常', color: 'text-green-500', bg: 'bg-green-50' },
      warning: { text: '预警', color: 'text-yellow-500', bg: 'bg-yellow-50' },
      fault: { text: '故障', color: 'text-red-500', bg: 'bg-red-50' },
      maintenance: { text: '维护中', color: 'text-blue-500', bg: 'bg-blue-50' }
    };
    return map[status] || { text: status, color: 'text-gray-500', bg: 'bg-gray-50' };
  }

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-gray-400">加载中...</div>
      </div>
    );
  }

  if (!device) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8">
        <AlertTriangle className="w-16 h-16 text-gray-300 mb-4" />
        <p className="text-gray-500 mb-4">设备不存在</p>
        <button onClick={() => navigate(-1)} className="text-primary">
          返回
        </button>
      </div>
    );
  }

  const statusConfig = getStatusConfig(device.status);

  return (
    <div className="h-full flex flex-col bg-gray-50">
      <div className="bg-white border-b">
        <div className="flex items-center p-4">
          <button onClick={() => navigate(-1)} className="p-2 -ml-2">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="flex-1 text-center text-lg font-semibold">设备详情</h1>
          <button onClick={showQRCode} className="p-2 -mr-2">
            <QrCode className="w-5 h-5 text-primary" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        <div className="bg-white p-6 mb-3">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h2 className="text-xl font-semibold mb-1">{device.name}</h2>
              <p className="text-gray-500 text-sm">{device.category?.name || '未分类'}</p>
            </div>
            <span className={`px-3 py-1 rounded-full text-sm ${statusConfig.bg} ${statusConfig.color}`}>
              {statusConfig.text}
            </span>
          </div>
          
          {device.status === 'fault' && (
            <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm mb-4">
              ⚠️ 设备当前处于故障状态，请及时处理
            </div>
          )}
        </div>

        <div className="bg-white p-4 mb-3 space-y-4">
          <h3 className="font-medium text-gray-700">基本信息</h3>
          
          <div className="flex items-center gap-3 text-sm">
            <MapPin className="w-4 h-4 text-gray-400" />
            <span className="text-gray-500 w-20">位置</span>
            <span className="text-gray-800">{device.location}</span>
          </div>
          
          <div className="flex items-center gap-3 text-sm">
            <div className="w-4 h-4 text-gray-400 text-center">🏢</div>
            <span className="text-gray-500 w-20">楼层</span>
            <span className="text-gray-800">{device.floor}</span>
          </div>
          
          <div className="flex items-center gap-3 text-sm">
            <Wrench className="w-4 h-4 text-gray-400" />
            <span className="text-gray-500 w-20">型号</span>
            <span className="text-gray-800">{device.model}</span>
          </div>
          
          <div className="flex items-center gap-3 text-sm">
            <div className="w-4 h-4 text-gray-400 text-center">🏭</div>
            <span className="text-gray-500 w-20">厂商</span>
            <span className="text-gray-800">{device.manufacturer}</span>
          </div>
        </div>

        <div className="bg-white p-4 mb-3 space-y-4">
          <h3 className="font-medium text-gray-700">维护信息</h3>
          
          <div className="flex items-center gap-3 text-sm">
            <Calendar className="w-4 h-4 text-gray-400" />
            <span className="text-gray-500 w-20">安装日期</span>
            <span className="text-gray-800">{device.installDate}</span>
          </div>
          
          <div className="flex items-center gap-3 text-sm">
            <Calendar className="w-4 h-4 text-gray-400" />
            <span className="text-gray-500 w-20">上次维护</span>
            <span className="text-gray-800">{device.lastMaintenance}</span>
          </div>
          
          <div className="flex items-center gap-3 text-sm">
            <Calendar className="w-4 h-4 text-gray-400" />
            <span className="text-gray-500 w-20">下次维护</span>
            <span className="text-gray-800">{device.nextMaintenance}</span>
          </div>
        </div>

        {device.description && (
          <div className="bg-white p-4">
            <h3 className="font-medium text-gray-700 mb-2">设备描述</h3>
            <p className="text-sm text-gray-600">{device.description}</p>
          </div>
        )}
      </div>

      {qrCodeUrl && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setQrCodeUrl('')}>
          <div className="bg-white rounded-2xl p-6 mx-8" onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-semibold text-center mb-4">{device.name}</h3>
            <img src={qrCodeUrl} alt="设备二维码" className="w-64 h-64" />
            <p className="text-center text-sm text-gray-500 mt-4">扫描二维码进行设备签到</p>
          </div>
        </div>
      )}
    </div>
  );
}
