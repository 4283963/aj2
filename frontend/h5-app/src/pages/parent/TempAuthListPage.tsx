import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Clock, CheckCircle, XCircle, AlertCircle, User, MapPin, QrCode } from 'lucide-react';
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
 synced: boolean;
 createTime: string;
}
const API_BASE = '/api';
const CURRENT_PARENT = {
 id: 'par-001',
 name: '张爸爸',
 phone: '13800138001'
};
const TempAuthListPage: React.FC = () => {
 const navigate = useNavigate();
 const [auths, setAuths] = useState<Authorization[]>([]);
 const [loading, setLoading] = useState(true);
 const [filter, setFilter] = useState<'all' | 'active' | 'expired'>('all');
 useEffect(() => {
 loadAuthorizations();
 }, [filter]);
 const loadAuthorizations = async () => {
 try {
 setLoading(true);
 const params: any = { parentId: CURRENT_PARENT.id };
 if (filter !== 'all')
 params.status = filter;
 const res = await axios.get(`${API_BASE}/temp-auth/authorizations`, { params });
 if (res.data.code === 0) {
 setAuths(res.data.data);
 }
 }
 catch (err) {
 console.error('加载授权列表失败:', err);
 }
 finally {
 setLoading(false);
 }
 };
 const getStatusConfig = (status: string, used: boolean) => {
 if (used && status === 'active') {
 return { text: '已使用', color: 'text-gray-500', bg: 'bg-gray-100', icon: CheckCircle };
 }
 const configs: Record<string, {
 text: string;
 color: string;
 bg: string;
 icon: React.ElementType;
 }> = {
 active: { text: '生效中', color: 'text-green-500', bg: 'bg-green-50', icon: Clock },
 expired: { text: '已过期', color: 'text-gray-400', bg: 'bg-gray-100', icon: XCircle },
 revoked: { text: '已撤销', color: 'text-red-400', bg: 'bg-red-50', icon: XCircle }
 };
 return configs[status] || configs.active;
 };
 const isExpiringSoon = (expireTime: string) => {
 const expire = new Date(expireTime);
 const now = new Date();
 const hoursLeft = (expire.getTime() - now.getTime()) / (1000 * 60 * 60);
 return hoursLeft > 0 && hoursLeft < 2;
 };
 const formatTime = (timeStr: string) => {
 const date = new Date(timeStr);
 return date.toLocaleString('zh-CN', {
 month: 'numeric',
 day: 'numeric',
 hour: '2-digit',
 minute: '2-digit'
 });
 };
 return (<div className="min-h-screen bg-gray-50 pb-20">
 <div className="bg-white border-b sticky top-0 z-10">
 <div className="flex items-center p-4">
 <button onClick={() => navigate(-1)} className="p-2 -ml-2">
 <ArrowLeft className="w-5 h-5"/>
 </button>
 <h1 className="flex-1 text-center text-lg font-semibold">临时接送授权</h1>
 <div className="w-9"/>
 </div>

 <div className="flex px-4 pb-3">
 {(['all', 'active', 'expired'] as const).map(f => (<button key={f} onClick={() => setFilter(f)} className={`flex-1 py-2 text-sm font-medium rounded-lg mx-1 ${filter === f
 ? 'bg-blue-500 text-white'
 : 'bg-gray-100 text-gray-600'}`}>
 {f === 'all' ? '全部' : f === 'active' ? '生效中' : '已过期'}
 </button>))}
 </div>
 </div>

 <div className="p-4">
 {loading ? (<div className="text-center py-12 text-gray-400">加载中...</div>) : auths.length === 0 ? (<div className="text-center py-12">
 <User className="w-16 h-16 text-gray-300 mx-auto mb-4"/>
 <p className="text-gray-400 mb-4">暂无临时授权记录</p>
 <button onClick={() => navigate('/temp-auth/create')} className="px-6 py-2 bg-blue-500 text-white rounded-lg">
 添加授权
 </button>
 </div>) : (<div className="space-y-3">
 {auths.map(auth => {
 const statusConfig = getStatusConfig(auth.status, auth.used);
 const StatusIcon = statusConfig.icon;
 const expiringSoon = isExpiringSoon(auth.expireTime);
 return (<div key={auth.id} onClick={() => navigate(`/temp-auth/${auth.id}`)} className="bg-white rounded-xl shadow-sm overflow-hidden active:bg-gray-50">
 <div className="p-4">
 <div className="flex items-start justify-between mb-3">
 <div>
 <div className="flex items-center gap-2">
 <span className="font-semibold text-gray-800">{auth.studentName}</span>
 <span className="text-xs text-gray-400">{auth.className}</span>
 </div>
 <div className="text-sm text-gray-500 mt-1">
 接送人：{auth.authorizedPerson.name}（{auth.authorizedPerson.relationship}）
 </div>
 </div>
 <div className={`flex items-center gap-1 px-2 py-1 rounded text-xs ${statusConfig.bg} ${statusConfig.color}`}>
 <StatusIcon className="w-3 h-3"/>
 {statusConfig.text}
 </div>
 </div>

 <div className="flex items-center gap-4 bg-gray-50 rounded-lg p-3">
 <div className="flex-1">
 <div className="flex items-center gap-2 mb-1">
 <QrCode className="w-4 h-4 text-blue-500"/>
 <span className="font-mono text-lg font-bold text-blue-600">{auth.passCode}</span>
 </div>
 <div className="text-xs text-gray-500">
 {formatTime(auth.effectiveTime)} - {formatTime(auth.expireTime)}
 </div>
 </div>
 {expiringSoon && auth.status === 'active' && (<div className="flex items-center gap-1 px-2 py-1 bg-orange-100 text-orange-600 rounded text-xs">
 <AlertCircle className="w-3 h-3"/>
 即将过期
 </div>)}
 </div>

 {!auth.synced && (<div className="mt-2 text-xs text-yellow-600 flex items-center gap-1">
 <AlertCircle className="w-3 h-3"/>
 正在同步到闸机...
 </div>)}
 </div>
 </div>);
 })}
 </div>)}
 </div>

 <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t safe-bottom">
 <button onClick={() => navigate('/temp-auth/create')} className="w-full py-3 bg-blue-500 text-white rounded-xl font-medium flex items-center justify-center gap-2">
 <Plus className="w-5 h-5"/>
 添加临时授权
 </button>
 </div>
 </div>);
};
export default TempAuthListPage;
