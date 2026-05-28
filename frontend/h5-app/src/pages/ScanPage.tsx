import { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, QrCode, CheckCircle, AlertTriangle } from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';
import { assetApi, inspectionApi, CURRENT_USER } from '../services/api';
import type { Device } from '../types';

export default function ScanPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const mode = searchParams.get('mode') || 'checkin';
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [scanning, setScanning] = useState(true);
  const [scannedDevice, setScannedDevice] = useState<Device | null>(null);
  const [checkinSuccess, setCheckinSuccess] = useState(false);
  const [showReportForm, setShowReportForm] = useState(false);
  const [abnormalDesc, setAbnormalDesc] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    startScanner();
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  async function startScanner() {
    try {
      const html5QrCode = new Html5Qrcode('scanner-container');
      scannerRef.current = html5QrCode;
      
      await html5QrCode.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        async (decodedText) => {
          await html5QrCode.stop();
          setScanning(false);
          handleScanResult(decodedText);
        },
        () => {}
      );
    } catch (err) {
      console.error('启动摄像头失败:', err);
      setError('无法访问摄像头，请检查权限设置');
    }
  }

  async function handleScanResult(decodedText: string) {
    try {
      const data = JSON.parse(decodedText);
      if (data.deviceId) {
        const res = await assetApi.getDevice(data.deviceId);
        if (res.data.code === 0) {
          setScannedDevice(res.data.data);
          if (mode === 'checkin') {
            await handleCheckin(data.deviceId);
          }
        }
      } else {
        setError('无效的设备二维码');
      }
    } catch (err) {
      setError('二维码解析失败');
    }
  }

  async function handleCheckin(deviceId: string) {
    try {
      const res = await assetApi.checkin(deviceId, {
        userId: CURRENT_USER.id,
        userName: CURRENT_USER.name
      });
      if (res.data.code === 0) {
        setCheckinSuccess(true);
      }
    } catch (err) {
      setError('签到失败，请重试');
    }
  }

  async function handleSubmitReport() {
    if (!scannedDevice || !abnormalDesc.trim()) return;
    
    try {
      await inspectionApi.submitRecord({
        deviceId: scannedDevice.id,
        deviceName: scannedDevice.name,
        userId: CURRENT_USER.id,
        userName: CURRENT_USER.name,
        status: 'abnormal',
        abnormalDesc
      });
      
      setShowReportForm(false);
      alert('故障已上报，将尽快派单处理');
      navigate(-1);
    } catch (err) {
      setError('上报失败，请重试');
    }
  }

  function handleRescan() {
    setScannedDevice(null);
    setCheckinSuccess(false);
    setShowReportForm(false);
    setError('');
    setScanning(true);
    startScanner();
  }

  return (
    <div className="h-full flex flex-col bg-black">
      <div className="flex items-center justify-between p-4 bg-black text-white">
        <button onClick={() => navigate(-1)} className="p-2">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-lg font-medium">
          {mode === 'checkin' ? '扫码签到' : '故障上报'}
        </h1>
        <div className="w-10" />
      </div>

      <div className="flex-1 relative">
        {scanning && (
          <div id="scanner-container" className="w-full h-full" />
        )}

        {scanning && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="relative">
              <div className="w-64 h-64 border-2 border-white/50 rounded-lg">
                <div className="absolute top-0 left-0 w-6 h-6 border-t-4 border-l-4 border-primary rounded-tl" />
                <div className="absolute top-0 right-0 w-6 h-6 border-t-4 border-r-4 border-primary rounded-tr" />
                <div className="absolute bottom-0 left-0 w-6 h-6 border-b-4 border-l-4 border-primary rounded-bl" />
                <div className="absolute bottom-0 right-0 w-6 h-6 border-b-4 border-r-4 border-primary rounded-br" />
              </div>
              <div className="absolute top-0 left-0 right-0 h-1 bg-primary/80 animate-pulse" />
            </div>
          </div>
        )}

        {error && !scanning && !scannedDevice && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-white p-8">
            <AlertTriangle className="w-16 h-16 text-red-400 mb-4" />
            <p className="text-lg mb-4">{error}</p>
            <button
              onClick={handleRescan}
              className="px-6 py-2 bg-primary rounded-lg"
            >
              重新扫描
            </button>
          </div>
        )}

        {checkinSuccess && scannedDevice && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-900 p-8">
            <div className="w-20 h-20 bg-green-500 rounded-full flex items-center justify-center mb-6">
              <CheckCircle className="w-12 h-12 text-white" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">签到成功</h2>
            <p className="text-gray-300 mb-2">{scannedDevice.name}</p>
            <p className="text-gray-400 text-sm mb-8">{scannedDevice.location}</p>
            
            <div className="flex gap-4">
              <button
                onClick={() => navigate(`/devices/${scannedDevice.id}`)}
                className="px-6 py-3 bg-white/10 text-white rounded-lg"
              >
                查看详情
              </button>
              <button
                onClick={handleRescan}
                className="px-6 py-3 bg-primary text-white rounded-lg"
              >
                继续扫描
              </button>
            </div>
          </div>
        )}

        {mode === 'report' && scannedDevice && !showReportForm && !checkinSuccess && (
          <div className="absolute inset-0 flex flex-col bg-gray-900 p-6">
            <div className="bg-white/10 rounded-xl p-4 mb-6">
              <h3 className="text-white font-medium mb-2">{scannedDevice.name}</h3>
              <p className="text-gray-400 text-sm">{scannedDevice.location}</p>
              <p className="text-gray-500 text-xs mt-2">型号: {scannedDevice.model}</p>
            </div>
            
            <textarea
              value={abnormalDesc}
              onChange={(e) => setAbnormalDesc(e.target.value)}
              placeholder="请描述故障情况..."
              className="flex-1 bg-white/10 text-white rounded-xl p-4 mb-4 resize-none placeholder-gray-500"
            />
            
            <div className="flex gap-4">
              <button
                onClick={handleRescan}
                className="flex-1 py-3 bg-white/10 text-white rounded-lg"
              >
                取消
              </button>
              <button
                onClick={handleSubmitReport}
                disabled={!abnormalDesc.trim()}
                className="flex-1 py-3 bg-orange-500 text-white rounded-lg disabled:opacity-50"
              >
                提交上报
              </button>
            </div>
          </div>
        )}
      </div>

      {scanning && (
        <div className="p-6 text-center text-white/70 text-sm">
          将二维码放入扫描框内
        </div>
      )}
    </div>
  );
}
