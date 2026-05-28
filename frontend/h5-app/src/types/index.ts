export interface Device {
  id: string;
  name: string;
  categoryId: string;
  location: string;
  floor: string;
  status: 'normal' | 'warning' | 'fault' | 'maintenance';
  installDate: string;
  lastMaintenance: string;
  nextMaintenance: string;
  manufacturer: string;
  model: string;
  description: string;
  category?: Category;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
}

export interface Order {
  id: string;
  type: 'emergency' | 'repair' | 'maintenance';
  title: string;
  description: string;
  deviceId: string;
  deviceName: string;
  location: string;
  level: 'urgent' | 'normal' | 'low';
  reporterId: string;
  reporterName: string;
  assigneeId: string;
  assigneeName: string;
  status: 'pending' | 'dispatched' | 'accepted' | 'processing' | 'completed' | 'cancelled';
  createTime: string;
  acceptTime?: string;
  completeTime?: string;
  estimatedTime?: number;
  result?: string;
  images?: string[];
}

export interface InspectionTask {
  id: string;
  routeId: string;
  routeName: string;
  assigneeId: string;
  assigneeName: string;
  status: string;
  createTime: string;
}

export interface CheckinRecord {
  id: string;
  deviceId: string;
  userId: string;
  userName: string;
  timestamp: string;
  location?: string;
}

export interface InspectionRecord {
  id: string;
  deviceId: string;
  deviceName: string;
  userId: string;
  userName: string;
  status: 'completed' | 'abnormal';
  abnormalDesc?: string;
  createTime: string;
}

export interface Notification {
  id: string;
  type: 'emergency' | 'normal' | 'repair' | 'inspection' | 'status';
  title: string;
  content: string;
  orderId?: string;
  taskId?: string;
  timestamp: string;
}

export interface Worker {
  id: string;
  name: string;
  phone: string;
  specialty: string[];
  status: 'online' | 'offline';
  avatar: string;
}
