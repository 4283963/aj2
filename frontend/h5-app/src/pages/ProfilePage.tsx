import { useState, useEffect } from 'react';
import { ChevronRight, LogOut, Settings, HelpCircle, FileText, Award, TrendingUp } from 'lucide-react';
import { dispatchApi, inspectionApi, CURRENT_USER } from '../services/api';

export default function ProfilePage() {
  const [stats, setStats] = useState({ todayTotal: 0, completed: 0, processing: 0, pending: 0 });
  const [inspectionStats, setInspectionStats] = useState({ todayCheckins: 0, todayRecords: 0, abnormalCount: 0 });

  useEffect(() => {
    loadStats();
  }, []);

  async function loadStats() {
    try {
      const [orderRes, inspectionRes] = await Promise.all([
        dispatchApi.getWorkerStats(CURRENT_USER.id),
        inspectionApi.getMyTasksStats(CURRENT_USER.id)
      ]);
      
      if (orderRes.data.code === 0) setStats(orderRes.data.data);
      if (inspectionRes.data.code === 0) setInspectionStats(inspectionRes.data.data);
    } catch (err) {
      console.error('加载统计数据失败:', err);
    }
  }

  const menuItems = [
    { icon: FileText, label: '我的工单', value: `${stats.todayTotal} 个待处理`, onClick: () => {} },
    { icon: Award, label: '本月完成', value: '28 单', onClick: () => {} },
    { icon: TrendingUp, label: '工作统计', value: '查看详情', onClick: () => {} },
    { icon: Settings, label: '设置', value: '', onClick: () => {} },
    { icon: HelpCircle, label: '帮助与反馈', value: '', onClick: () => {} }
  ];

  return (
    <div className="pb-20">
      <div className="bg-gradient-to-r from-primary to-blue-600 text-white p-6 pb-20">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center text-3xl">
            👨‍🔧
          </div>
          <div>
            <h1 className="text-xl font-bold">{CURRENT_USER.name}</h1>
            <p className="text-white/80 text-sm">{CURRENT_USER.phone}</p>
            <div className="flex items-center gap-1 mt-1">
              <span className="w-2 h-2 bg-green-400 rounded-full" />
              <span className="text-xs text-white/70">在线</span>
            </div>
          </div>
        </div>
      </div>

      <div className="px-4 -mt-12">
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
              <div className="text-2xl font-bold text-orange-500">{inspectionStats.todayCheckins}</div>
              <div className="text-xs text-gray-500">巡检签到</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-red-500">{inspectionStats.abnormalCount}</div>
              <div className="text-xs text-gray-500">异常上报</div>
            </div>
          </div>
        </div>
      </div>

      <div className="px-4 mt-6">
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          {menuItems.map((item, idx) => {
            const Icon = item.icon;
            return (
              <button
                key={idx}
                onClick={item.onClick}
                className="w-full flex items-center gap-4 p-4 active:bg-gray-50 border-b border-gray-100 last:border-0"
              >
                <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center">
                  <Icon className="w-5 h-5 text-gray-600" />
                </div>
                <span className="flex-1 text-left text-gray-700">{item.label}</span>
                {item.value && (
                  <span className="text-sm text-gray-400">{item.value}</span>
                )}
                <ChevronRight className="w-5 h-5 text-gray-300" />
              </button>
            );
          })}
        </div>
      </div>

      <div className="px-4 mt-6">
        <button className="w-full py-3 bg-white text-red-500 rounded-xl shadow-sm flex items-center justify-center gap-2">
          <LogOut className="w-5 h-5" />
          退出登录
        </button>
      </div>

      <div className="text-center text-xs text-gray-400 mt-8">
        <p>设备巡检系统 v1.0.0</p>
        <p className="mt-1">© 2024 物业管理系统</p>
      </div>
    </div>
  );
}
