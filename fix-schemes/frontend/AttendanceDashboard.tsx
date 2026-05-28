import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Clock, CheckCircle, XCircle, AlertCircle, RefreshCw, Users } from 'lucide-react';
import ErrorBoundary from './ErrorBoundary';

/**
 * 园长端考勤看板组件 - 优化版
 * 修复问题：TypeError: Cannot read properties of undefined (reading 'render')
 * 
 * 关键优化点：
 * 1. 使用 useRef 跟踪组件挂载状态，防止 unmount 后 setState
 * 2. 消息队列 + 防抖批处理，解决 WebSocket 高频更新问题
 * 3. 数据空值安全访问（可选链操作符）
 * 4. 错误边界包裹，防止局部错误导致白屏
 */
interface AttendanceRecord {
  id: string;
  studentId: string;
  studentName: string;
  className: string;
  type: 'checkin' | 'checkout';
  status: 'success' | 'failed' | 'pending';
  timestamp: number;
  faceImage?: string;
  temperature?: number;
}

interface DashboardStats {
  total: number;
  checkedIn: number;
  checkedOut: number;
  pending: number;
}

const AttendanceDashboard: React.FC = () => {
  const navigate = useNavigate();
  const isMountedRef = useRef(true);
  const messageQueueRef = useRef<AttendanceRecord[]>([]);
  const batchTimerRef = useRef<NodeJS.Timeout | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    total: 0,
    checkedIn: 0,
    checkedOut: 0,
    pending: 0
  });
  const [isConnected, setIsConnected] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [filter, setFilter] = useState<'all' | 'checkin' | 'checkout'>('all');

  useEffect(() => {
    isMountedRef.current = true;
    connectWebSocket();
    loadInitialData();

    return () => {
      isMountedRef.current = false;
      if (batchTimerRef.current) {
        clearTimeout(batchTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  const batchUpdateRecords = useCallback(() => {
    if (messageQueueRef.current.length === 0) return;

    const newRecords = [...messageQueueRef.current];
    messageQueueRef.current = [];

    if (isMountedRef.current) {
      setRecords(prev => {
        const merged = [...newRecords, ...prev];
        const unique = merged.filter((item, index, self) =>
          index === self.findIndex(t => t.id === item.id)
        );
        return unique.slice(0, 100);
      });

      updateStats(newRecords);
    }
  }, []);

  const updateStats = useCallback((newRecords: AttendanceRecord[]) => {
    if (!isMountedRef.current) return;

    setStats(prev => {
      let checkedIn = prev.checkedIn;
      let checkedOut = prev.checkedOut;

      newRecords.forEach(record => {
        if (record.status === 'success') {
          if (record.type === 'checkin') checkedIn++;
          if (record.type === 'checkout') checkedOut++;
        }
      });

      return {
        ...prev,
        total: prev.total + newRecords.length,
        checkedIn,
        checkedOut
      };
    });
  }, []);

  const enqueueMessage = useCallback((record: AttendanceRecord) => {
    messageQueueRef.current.push(record);

    if (!batchTimerRef.current) {
      batchTimerRef.current = setTimeout(() => {
        batchTimerRef.current = null;
        batchUpdateRecords();
      }, 300);
    }
  }, [batchUpdateRecords]);

  const connectWebSocket = useCallback(() => {
    try {
      const ws = new WebSocket('ws://localhost:8080/ws/attendance');

      ws.onopen = () => {
        if (isMountedRef.current) {
          setIsConnected(true);
          console.log('考勤 WebSocket 已连接');
        }
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data && isMountedRef.current) {
            enqueueMessage(data);
          }
        } catch (e) {
          console.error('解析考勤消息失败:', e);
        }
      };

      ws.onerror = (error) => {
        console.error('考勤 WebSocket 错误:', error);
        if (isMountedRef.current) {
          setIsConnected(false);
        }
      };

      ws.onclose = () => {
        console.log('考勤 WebSocket 已断开');
        if (isMountedRef.current) {
          setIsConnected(false);
          setTimeout(connectWebSocket, 3000);
        }
      };

      wsRef.current = ws;
    } catch (e) {
      console.error('连接 WebSocket 失败:', e);
    }
  }, [enqueueMessage]);

  const loadInitialData = useCallback(async () => {
    try {
      setIsRefreshing(true);
      const response = await fetch('/api/attendance/today');
      const data = await response.json();
      
      if (isMountedRef.current && data?.records) {
        setRecords(data.records.slice(0, 50));
        setStats(data.stats || {
          total: data.records.length,
          checkedIn: data.records.filter((r: any) => r.type === 'checkin').length,
          checkedOut: data.records.filter((r: any) => r.type === 'checkout').length,
          pending: 0
        });
      }
    } catch (e) {
      console.error('加载初始数据失败:', e);
    } finally {
      if (isMountedRef.current) {
        setIsRefreshing(false);
      }
    }
  }, []);

  const filteredRecords = useMemo(() => {
    if (filter === 'all') return records;
    return records.filter(r => r.type === filter);
  }, [records, filter]);

  const getStatusConfig = (status: string) => {
    const configs: Record<string, { icon: React.ElementType; color: string; bg: string }> = {
      success: { icon: CheckCircle, color: 'text-green-500', bg: 'bg-green-50' },
      failed: { icon: XCircle, color: 'text-red-500', bg: 'bg-red-50' },
      pending: { icon: AlertCircle, color: 'text-yellow-500', bg: 'bg-yellow-50' }
    };
    return configs[status] || configs.pending;
  };

  const formatTime = (timestamp: number) => {
    if (!timestamp) return '--:--';
    return new Date(timestamp).toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-gray-50 pb-8">
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold">今日考勤</h1>
              <p className="text-blue-100 text-sm mt-1">
                {new Date().toLocaleDateString('zh-CN', { 
                  year: 'numeric', 
                  month: 'long', 
                  day: 'numeric',
                  weekday: 'long'
                })}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className={`flex items-center gap-1 px-3 py-1 rounded-full text-sm ${
                isConnected ? 'bg-green-500/20 text-green-300' : 'bg-red-500/20 text-red-300'
              }`}>
                <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`} />
                {isConnected ? '实时更新' : '连接断开'}
              </div>
              <button
                onClick={loadInitialData}
                disabled={isRefreshing}
                className="p-2 bg-white/10 rounded-lg hover:bg-white/20 transition-colors"
              >
                <RefreshCw className={`w-5 h-5 ${isRefreshing ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-3">
            <div className="bg-white/10 rounded-xl p-3 text-center">
              <Users className="w-6 h-6 mx-auto mb-1 opacity-80" />
              <div className="text-2xl font-bold">{stats.total}</div>
              <div className="text-xs text-blue-100">总人次</div>
            </div>
            <div className="bg-white/10 rounded-xl p-3 text-center">
              <CheckCircle className="w-6 h-6 mx-auto mb-1 opacity-80" />
              <div className="text-2xl font-bold">{stats.checkedIn}</div>
              <div className="text-xs text-blue-100">入园</div>
            </div>
            <div className="bg-white/10 rounded-xl p-3 text-center">
              <User className="w-6 h-6 mx-auto mb-1 opacity-80" />
              <div className="text-2xl font-bold">{stats.checkedOut}</div>
              <div className="text-xs text-blue-100">离园</div>
            </div>
            <div className="bg-white/10 rounded-xl p-3 text-center">
              <Clock className="w-6 h-6 mx-auto mb-1 opacity-80" />
              <div className="text-2xl font-bold">{stats.pending}</div>
              <div className="text-xs text-blue-100">待确认</div>
            </div>
          </div>
        </div>

        <div className="bg-white border-b px-4 py-2">
          <div className="flex gap-2">
            {(['all', 'checkin', 'checkout'] as const).map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
                  filter === f 
                    ? 'bg-blue-500 text-white' 
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {f === 'all' ? '全部' : f === 'checkin' ? '入园' : '离园'}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4">
          <div className="space-y-2">
            {filteredRecords.length === 0 ? (
              <div className="text-center py-12">
                <Users className="w-16 h-16 mx-auto text-gray-300 mb-4" />
                <p className="text-gray-400">暂无考勤记录</p>
              </div>
            ) : (
              filteredRecords.map(record => {
                const statusConfig = getStatusConfig(record.status);
                const StatusIcon = statusConfig.icon;
                
                return (
                  <div 
                    key={record.id}
                    className="bg-white rounded-xl p-4 shadow-sm flex items-center gap-4 hover:shadow-md transition-shadow"
                  >
                    <div className={`w-12 h-12 ${statusConfig.bg} rounded-full flex items-center justify-center flex-shrink-0`}>
                      <StatusIcon className={`w-6 h-6 ${statusConfig.color}`} />
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-medium text-gray-800 truncate">
                          {record.studentName || '未知学生'}
                        </h3>
                        <span className={`text-xs px-2 py-0.5 rounded ${
                          record.type === 'checkin' 
                            ? 'bg-green-100 text-green-600' 
                            : 'bg-orange-100 text-orange-600'
                        }`}>
                          {record.type === 'checkin' ? '入园' : '离园'}
                        </span>
                      </div>
                      <p className="text-sm text-gray-500">
                        {record.className || '未知班级'}
                      </p>
                    </div>
                    
                    <div className="text-right flex-shrink-0">
                      <div className="text-lg font-mono font-semibold text-gray-700">
                        {formatTime(record.timestamp)}
                      </div>
                      {record.temperature !== undefined && (
                        <div className={`text-xs ${
                          record.temperature > 37.3 ? 'text-red-500' : 'text-gray-400'
                        }`}>
                          {record.temperature}℃
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </ErrorBoundary>
  );
};

export default AttendanceDashboard;
