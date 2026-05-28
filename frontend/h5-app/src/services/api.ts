import axios from 'axios';
import type { Device, Order, Worker, Notification, InspectionRecord, CheckinRecord } from '../types';

const API_BASE = '/api';

const api = axios.create({
  baseURL: API_BASE,
  timeout: 10000
});

export const CURRENT_USER = {
  id: 'user-001',
  name: '张师傅',
  phone: '13800138001'
};

export const assetApi = {
  getDevices: (params?: { categoryId?: string; status?: string; keyword?: string }) =>
    api.get<{ code: number; data: Device[] }>('/asset/devices', { params }),
  
  getDevice: (id: string) =>
    api.get<{ code: number; data: Device }>(`/asset/devices/${id}`),
  
  getDeviceQRCode: (id: string) =>
    api.get<{ code: number; data: { qrCodeUrl: string; deviceId: string } }>(`/asset/devices/${id}/qrcode`),
  
  checkin: (deviceId: string, data: { userId: string; userName: string; location?: string }) =>
    api.post<{ code: number; data: CheckinRecord; message: string }>(`/asset/devices/${deviceId}/checkin`, data),
  
  getCategories: () =>
    api.get<{ code: number; data: any[] }>('/asset/categories'),
  
  getStatistics: () =>
    api.get<{ code: number; data: any }>('/asset/statistics')
};

export const inspectionApi = {
  getRoutes: () =>
    api.get<{ code: number; data: any[] }>('/inspection/routes'),
  
  getRoute: (id: string) =>
    api.get<{ code: number; data: any }>(`/inspection/routes/${id}`),
  
  getTasks: (assigneeId?: string) =>
    api.get<{ code: number; data: any[] }>('/inspection/tasks', { params: { assigneeId } }),
  
  submitRecord: (data: any) =>
    api.post<{ code: number; data: InspectionRecord }>('/inspection/records', data),
  
  getRecords: (userId?: string) =>
    api.get<{ code: number; data: InspectionRecord[] }>('/inspection/records', { params: { userId } }),
  
  getMyTasksStats: (userId: string) =>
    api.get<{ code: number; data: any }>(`/inspection/mytasks/${userId}`)
};

export const dispatchApi = {
  getOrders: (params?: { assigneeId?: string; status?: string; type?: string }) =>
    api.get<{ code: number; data: Order[] }>('/dispatch/orders', { params }),
  
  getOrder: (id: string) =>
    api.get<{ code: number; data: Order }>(`/dispatch/orders/${id}`),
  
  createOrder: (data: Partial<Order>) =>
    api.post<{ code: number; data: Order }>('/dispatch/orders', data),
  
  acceptOrder: (id: string) =>
    api.post<{ code: number; data: Order; message: string }>(`/dispatch/orders/${id}/accept`),
  
  completeOrder: (id: string, data: { result: string; images?: string[] }) =>
    api.post<{ code: number; data: Order; message: string }>(`/dispatch/orders/${id}/complete`, data),
  
  getWorkers: () =>
    api.get<{ code: number; data: Worker[] }>('/dispatch/workers'),
  
  getWorkerStats: (id: string) =>
    api.get<{ code: number; data: any }>(`/dispatch/workers/${id}/stats`),
  
  getNotifications: (userId: string) =>
    api.get<{ code: number; data: Notification[] }>(`/dispatch/notifications/${userId}`),
  
  reportFault: (data: { deviceId: string; description: string; reporterId: string; reporterName: string; level?: string }) =>
    api.post<{ code: number; data: Order }>('/dispatch/dispatch/fault-report', data)
};

export default api;
