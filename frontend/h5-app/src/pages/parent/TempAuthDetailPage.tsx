import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, User, Phone, MapPin, QrCode, AlertTriangle, CheckCircle, XCircle, Copy, Share2 } from 'lucide-react';
import axios from 'axios';

interface Authorization {
  id: string;
  studentId: string;
  studentName: string;
  className: string;
  parentId: string;
  parentName: string;
  authorizedPerson: {
    name: string;
    idCard: string;
    phone: string;
    relationship: string;
    photoUrl: string;
  };
  passCode: string;
  effectiveTime: string;
  expireTime: string;
  status: 'active' | 'expired' | 'revoked' | 'used';
  used: boolean;
  usedTime?: string;
  usedGate?: string;
  synced: boolean;
  createTime: string;
  gateIds: string[];
}

const API_BASE = '/api';

const TempAuthDetailPage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const [auth, setAuth] = useState<Authorization | null>(null);
  const [loading, setLoading] = useState(true);
  const [revoking, setRevoking] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    loadAuthDetail();
  }, [id]);

  const loadAuthDetail = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${API_BASE}/temp-auth/authorizations/${id}`);
      if (res.data.code === 0) {
        setAuth(res.data.data);
      }
    } catch (err) {
      console.error('加载授权详情失败:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleRevoke = async () => {
    if (!auth) return;
    if (!confirm('确定要撤销此授权吗？撤销后通行码将立即失效。')) return;
    
    try {
      setRevoking(true);
      const res = await axios.post(`${API_BASE}/temp-auth/authorizations/${auth.id}/revoke`);
      if (res.data.code === 0) {
        setAuth(res.data.data);
        alert('授权已撤销');
      }
    } catch (err) {
      console.error('撤销授权失败:', err);
      alert('撤销失败，请重试');
    } finally {
      setRevoking(false);
    }
  };

  const handleCopyCode = () => {
    if (!auth) return;
    navigator.clipboard.writeText(auth.passCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = () => {
    if (!auth) return;
    const shareText = `【临时接送授权】\n学生：${auth.studentName}\n接送人：${auth.authorizedPerson.name}\n通行码：${auth.passCode}\n有效期：${formatTime(auth.effectiveTime)} - ${formatTime(auth.expireTime)}`;
    
    if (navigator.share) {
      navigator.share({
        title: '临时接送授权',
        text: shareText
      });
    } else {
      navigator.clipboard.writeText(shareText);
      alert('已复制到剪贴板');
    }
  };

  const getStatusConfig = (status: string, used: boolean) => {
    if (used && status === 'active') {
      return { text: '已使用', color: 'text-gray-500', bg: 'bg-gray-100', icon: CheckCircle };
    }
    const configs: Record<string, { text: string; color: string; bg: string; icon: React.ElementType }> = {
      active: { text: '生效中', color: 'text-green-500', bg: 'bg-green-50', icon: Clock },
      expired: { text: '已过期', color: 'text-gray-400', bg: 'bg-gray-100', icon: XCircle },
      revoked: { text: '已撤销', color: 'text-red-400', bg: 'bg-red-50', icon: XCircle }
    };
    return configs[status] || configs.active;
  };

  const formatTime = (timeStr: string) => {
    return new Date(timeStr).toLocaleString('zh-CN', {
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const maskIdCard = (idCard: string) => {
    if (!idCard || idCard.length <= 8) return idCard;
    return idCard.slice(0, 4) + '**********' + idCard.slice(-4);
  };

  const maskPhone = (phone: string) => {
    if (!phone || phone.length < 11) return phone;
    return phone.slice(0, 3) + '****' + phone.slice(-4);
  };

  const isExpiringSoon = () => {
    if (!auth) return false;
    const expire = new Date(auth.expireTime);
    const now = new Date();
    const hoursLeft = (expire.getTime() - now.getTime()) / (1000 * 60 * 60);
    return hoursLeft > 0 && hoursLeft < 2;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-400">加载中...</div>
      </div>
    );
  }

  if (!auth) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-8">
        <AlertTriangle className="w-16 h-16 text-gray-300 mb-4" />
        <p className="text-gray-500 mb-4">授权记录不存在</p>
        <button onClick={() => navigate(-1)} className="text-blue-500">
          返回
        </button>
      </div>
    );
  }

  const statusConfig = getStatusConfig(auth.status, auth.used);
  const StatusIcon = statusConfig.icon;
  const canRevoke = auth.status === 'active' && !auth.used;

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="flex items-center p-4">
          <button onClick={() => navigate(-1)} className="p-2 -ml-2">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="flex-1 text-center text-lg font-semibold">授权详情</h1>
          <div className="w-9" />
        </div>
      </div>

      <div className="p-4 space-y-4">
        <div className="bg-gradient-to-r from-blue-500 to-blue-600 rounded-2xl p-6 text-white">
          <div className="flex items-start justify-between mb-4">
            <div>
              <div className="text-sm opacity-80 mb-1">临时通行码</div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-4xl font-bold tracking-wider">
                  {auth.passCode}
                </span>
                <button
                  onClick={handleCopyCode}
                  className="p-2 bg-white/20 rounded-lg hover:bg-white/30 transition-colors"
                >
                  {copied ? <CheckCircle className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
                </button>
                <button
                  onClick={handleShare}
                  className="p-2 bg-white/20 rounded-lg hover:bg-white/30 transition-colors"
                >
                  <Share2 className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className={`flex items-center gap-1 px-3 py-1 rounded-full text-sm ${statusConfig.bg} ${statusConfig.color}`}>
              <StatusIcon className="w-4 h-4" />
              {statusConfig.text}
            </div>
          </div>
          
          <div className="flex items-center gap-6 text-sm opacity-90">
            <div className="flex items-center gap-1">
              <Clock className="w-4 h-4" />
              {formatTime(auth.effectiveTime).split(' ')[0]}
            </div>
            <div>→</div>
            <div className="flex items-center gap-1">
              <Clock className="w-4 h-4" />
              {formatTime(auth.expireTime).split(' ')[0]}
            </div>
          </div>

          {isExpiringSoon() && (
            <div className="mt-4 flex items-center gap-2 bg-orange-500/30 px-3 py-2 rounded-lg">
              <AlertTriangle className="w-4 h-4" />
              <span className="text-sm">即将过期，请尽快使用</span>
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl p-4">
          <h3 className="font-medium text-gray-800 mb-4">学生信息</h3>
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-blue-100 rounded-full flex items-center justify-center text-2xl">
              👦
            </div>
            <div>
              <div className="font-semibold text-lg">{auth.studentName}</div>
              <div className="text-gray-500">{auth.className}</div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4">
          <h3 className="font-medium text-gray-800 mb-4">接送人信息</h3>
          <div className="flex items-start gap-4">
            {auth.authorizedPerson.photoUrl ? (
              <img
                src={`${API_BASE}/temp-auth${auth.authorizedPerson.photoUrl}`}
                alt="接送人照片"
                className="w-20 h-20 object-cover rounded-lg"
              />
            ) : (
              <div className="w-20 h-20 bg-gray-100 rounded-lg flex items-center justify-center">
                <User className="w-10 h-10 text-gray-400" />
              </div>
            )}
            <div className="flex-1 space-y-2">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-gray-400" />
                <span className="font-medium">{auth.authorizedPerson.name}</span>
                <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded">
                  {auth.authorizedPerson.relationship}
                </span>
              </div>
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <Phone className="w-4 h-4" />
                {maskPhone(auth.authorizedPerson.phone)}
              </div>
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <span className="text-gray-400">身份证：</span>
                {maskIdCard(auth.authorizedPerson.idCard)}
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4">
          <h3 className="font-medium text-gray-800 mb-4">授权信息</h3>
          <div className="space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">创建时间</span>
              <span className="text-gray-800">{formatTime(auth.createTime)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">生效时间</span>
              <span className="text-gray-800">{formatTime(auth.effectiveTime)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">失效时间</span>
              <span className="text-gray-800">{formatTime(auth.expireTime)}</span>
            </div>
            {auth.used && auth.usedTime && (
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">使用时间</span>
                <span className="text-green-600">{formatTime(auth.usedTime)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">闸机同步</span>
              <span className={auth.synced ? 'text-green-600' : 'text-orange-500'}>
                {auth.synced ? '已同步' : '同步中...'}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-blue-50 rounded-xl p-4">
          <div className="flex items-start gap-2">
            <QrCode className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-blue-700">
              <p className="font-medium mb-1">使用说明</p>
              <ul className="space-y-1 text-xs text-blue-600">
                <li>• 接送人需在闸机输入 6 位通行码</li>
                <li>• 通行码仅在有效期内有效，使用后失效</li>
                <li>• 闸机会自动核验身份信息</li>
                <li>• 如有问题请联系保安或班主任</li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t safe-bottom space-y-3">
        {canRevoke ? (
          <button
            onClick={handleRevoke}
            disabled={revoking}
            className="w-full py-3 bg-red-500 text-white rounded-xl font-medium disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {revoking ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                撤销中...
              </>
            ) : (
              <>
                <XCircle className="w-5 h-5" />
                撤销授权
              </>
            )}
          </button>
        ) : (
          <button
            onClick={() => navigate('/temp-auth/create')}
            className="w-full py-3 bg-blue-500 text-white rounded-xl font-medium flex items-center justify-center gap-2"
          >
            新建授权
          </button>
        )}
      </div>
    </div>
  );
};

export default TempAuthDetailPage;
