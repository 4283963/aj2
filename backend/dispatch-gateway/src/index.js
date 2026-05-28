const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const axios = require('axios');
const { Low } = require('lowdb');
const { JSONFile } = require('lowdb/node');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

const PORT = process.env.PORT || 3003;

app.use(cors());
app.use(express.json());

const adapter = new JSONFile('./data/db.json');
const db = new Low(adapter, { orders: [], notifications: [], workers: [], inspectionTasks: [] });

const ASSET_SERVICE_URL = process.env.ASSET_SERVICE_URL || 'http://localhost:3001';

async function initDB() {
  await db.read();
  if (db.data.workers.length === 0) {
    db.data.workers = [
      { id: 'user-001', name: '张师傅', phone: '13800138001', specialty: ['电梯', '机电'], status: 'online', avatar: '👨‍🔧' },
      { id: 'user-002', name: '李师傅', phone: '13800138002', specialty: ['消防', '给排水'], status: 'online', avatar: '👷' },
      { id: 'user-003', name: '王师傅', phone: '13800138003', specialty: ['空调', '电气'], status: 'offline', avatar: '🧑‍🔧' }
    ];
    db.data.orders = [
      {
        id: 'order-001',
        type: 'emergency',
        title: '1号客梯故障',
        description: '电梯停运，有人员被困',
        deviceId: 'dev-001',
        deviceName: '1号客梯',
        location: 'A座1层',
        level: 'urgent',
        reporterId: 'admin',
        reporterName: '物业中心',
        assigneeId: 'user-001',
        assigneeName: '张师傅',
        status: 'dispatched',
        createTime: new Date().toISOString(),
        estimatedTime: 30
      }
    ];
    await db.write();
  }
}
initDB();

const connectedClients = new Map();

io.on('connection', (socket) => {
  console.log('客户端连接:', socket.id);
  
  socket.on('register', (userId) => {
    connectedClients.set(userId, socket.id);
    console.log(`用户 ${userId} 已注册，Socket ID: ${socket.id}`);
    
    db.read().then(() => {
      const worker = db.data.workers.find(w => w.id === userId);
      if (worker) {
        worker.status = 'online';
        db.write();
      }
    });
  });
  
  socket.on('disconnect', () => {
    console.log('客户端断开连接:', socket.id);
    for (const [userId, socketId] of connectedClients.entries()) {
      if (socketId === socket.id) {
        connectedClients.delete(userId);
        db.read().then(() => {
          const worker = db.data.workers.find(w => w.id === userId);
          if (worker) {
            worker.status = 'offline';
            db.write();
          }
        });
        break;
      }
    }
  });
});

function pushNotification(userId, notification) {
  const socketId = connectedClients.get(userId);
  if (socketId) {
    io.to(socketId).emit('notification', notification);
    console.log(`已向用户 ${userId} 推送通知:`, notification.title);
    return true;
  }
  console.log(`用户 ${userId} 不在线，通知将存储`);
  return false;
}

async function autoDispatch(order) {
  await db.read();
  const onlineWorkers = db.data.workers.filter(w => w.status === 'online');
  if (onlineWorkers.length > 0) {
    const worker = onlineWorkers[Math.floor(Math.random() * onlineWorkers.length)];
    order.assigneeId = worker.id;
    order.assigneeName = worker.name;
  }
  return order;
}

app.get('/api/orders', async (req, res) => {
  await db.read();
  const { assigneeId, status, type } = req.query;
  let orders = [...db.data.orders];
  
  if (assigneeId) orders = orders.filter(o => o.assigneeId === assigneeId);
  if (status) orders = orders.filter(o => o.status === status);
  if (type) orders = orders.filter(o => o.type === type);
  
  orders.sort((a, b) => new Date(b.createTime) - new Date(a.createTime));
  res.json({ code: 0, data: orders });
});

app.get('/api/orders/:id', async (req, res) => {
  await db.read();
  const order = db.data.orders.find(o => o.id === req.params.id);
  if (!order) {
    return res.json({ code: 404, message: '工单不存在' });
  }
  res.json({ code: 0, data: order });
});

app.post('/api/orders', async (req, res) => {
  await db.read();
  
  let order = {
    id: `order-${Date.now()}`,
    ...req.body,
    status: 'dispatched',
    createTime: new Date().toISOString()
  };
  
  if (!order.assigneeId) {
    order = await autoDispatch(order);
  }
  
  db.data.orders.push(order);
  await db.write();
  
  const notification = {
    id: `notif-${Date.now()}`,
    type: order.type === 'emergency' ? 'emergency' : 'normal',
    title: order.type === 'emergency' ? '紧急抢修单' : '新工单',
    content: order.title,
    orderId: order.id,
    timestamp: new Date().toISOString()
  };
  
  if (order.assigneeId) {
    pushNotification(order.assigneeId, notification);
  }
  
  res.json({ code: 0, data: order });
});

app.put('/api/orders/:id', async (req, res) => {
  await db.read();
  const index = db.data.orders.findIndex(o => o.id === req.params.id);
  if (index === -1) {
    return res.json({ code: 404, message: '工单不存在' });
  }
  
  const oldStatus = db.data.orders[index].status;
  db.data.orders[index] = { ...db.data.orders[index], ...req.body };
  await db.write();
  
  if (req.body.status && req.body.status !== oldStatus) {
    const notification = {
      id: `notif-${Date.now()}`,
      type: 'status',
      title: '工单状态更新',
      content: `工单「${db.data.orders[index].title}」状态已更新为: ${getStatusText(req.body.status)}`,
      orderId: req.params.id,
      timestamp: new Date().toISOString()
    };
    
    if (db.data.orders[index].reporterId) {
      pushNotification(db.data.orders[index].reporterId, notification);
    }
  }
  
  res.json({ code: 0, data: db.data.orders[index] });
});

app.post('/api/orders/:id/accept', async (req, res) => {
  await db.read();
  const order = db.data.orders.find(o => o.id === req.params.id);
  if (!order) {
    return res.json({ code: 404, message: '工单不存在' });
  }
  
  order.status = 'processing';
  order.acceptTime = new Date().toISOString();
  await db.write();
  
  res.json({ code: 0, data: order, message: '已接单' });
});

app.post('/api/orders/:id/complete', async (req, res) => {
  await db.read();
  const order = db.data.orders.find(o => o.id === req.params.id);
  if (!order) {
    return res.json({ code: 404, message: '工单不存在' });
  }
  
  order.status = 'completed';
  order.completeTime = new Date().toISOString();
  order.result = req.body.result;
  order.images = req.body.images || [];
  await db.write();
  
  if (order.deviceId) {
    try {
      await axios.put(`${ASSET_SERVICE_URL}/api/devices/${order.deviceId}`, {
        status: 'normal'
      });
    } catch (err) {
      console.error('更新设备状态失败:', err.message);
    }
  }
  
  res.json({ code: 0, data: order, message: '工单已完成' });
});

app.post('/api/dispatch/fault-report', async (req, res) => {
  await db.read();
  
  let deviceName = '未知设备';
  let location = '未知位置';
  
  try {
    const deviceRes = await axios.get(`${ASSET_SERVICE_URL}/api/devices/${req.body.deviceId}`);
    if (deviceRes.data.code === 0) {
      deviceName = deviceRes.data.data.name;
      location = deviceRes.data.data.location;
    }
  } catch (err) {
    console.error('获取设备信息失败:', err.message);
  }
  
  const order = {
    id: `order-${Date.now()}`,
    type: 'repair',
    title: `${deviceName} 故障报修`,
    description: req.body.description,
    deviceId: req.body.deviceId,
    deviceName,
    location,
    level: req.body.level || 'normal',
    reporterId: req.body.reporterId,
    reporterName: req.body.reporterName,
    status: 'pending',
    createTime: new Date().toISOString()
  };
  
  const dispatchedOrder = await autoDispatch(order);
  db.data.orders.push(dispatchedOrder);
  await db.write();
  
  if (dispatchedOrder.assigneeId) {
    const notification = {
      id: `notif-${Date.now()}`,
      type: 'repair',
      title: '新故障报修单',
      content: dispatchedOrder.title,
      orderId: dispatchedOrder.id,
      timestamp: new Date().toISOString()
    };
    pushNotification(dispatchedOrder.assigneeId, notification);
  }
  
  res.json({ code: 0, data: dispatchedOrder });
});

app.post('/api/dispatch/inspection-task', async (req, res) => {
  await db.read();
  
  const task = {
    id: `inspect-${Date.now()}`,
    ...req.body,
    status: 'pending',
    createTime: new Date().toISOString()
  };
  
  db.data.inspectionTasks.push(task);
  await db.write();
  
  if (req.body.assigneeId) {
    const notification = {
      id: `notif-${Date.now()}`,
      type: 'inspection',
      title: '新巡检任务',
      content: req.body.routeName,
      taskId: task.id,
      timestamp: new Date().toISOString()
    };
    pushNotification(req.body.assigneeId, notification);
  }
  
  res.json({ code: 0, data: task });
});

app.get('/api/workers', async (req, res) => {
  await db.read();
  res.json({ code: 0, data: db.data.workers });
});

app.get('/api/workers/:id', async (req, res) => {
  await db.read();
  const worker = db.data.workers.find(w => w.id === req.params.id);
  if (!worker) {
    return res.json({ code: 404, message: '维修人员不存在' });
  }
  res.json({ code: 0, data: worker });
});

app.get('/api/workers/:id/stats', async (req, res) => {
  await db.read();
  const { id } = req.params;
  const today = new Date().toDateString();
  
  const todayOrders = db.data.orders.filter(o => 
    o.assigneeId === id && new Date(o.createTime).toDateString() === today
  );
  
  const completedCount = todayOrders.filter(o => o.status === 'completed').length;
  const processingCount = todayOrders.filter(o => o.status === 'processing').length;
  const pendingCount = todayOrders.filter(o => o.status === 'pending' || o.status === 'dispatched').length;
  
  res.json({
    code: 0,
    data: {
      todayTotal: todayOrders.length,
      completed: completedCount,
      processing: processingCount,
      pending: pendingCount
    }
  });
});

app.get('/api/notifications/:userId', async (req, res) => {
  await db.read();
  const notifications = db.data.notifications
    .filter(n => n.userId === req.params.userId)
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, 50);
  res.json({ code: 0, data: notifications });
});

function getStatusText(status) {
  const map = {
    pending: '待处理',
    dispatched: '已派单',
    accepted: '已接单',
    processing: '处理中',
    completed: '已完成',
    cancelled: '已取消'
  };
  return map[status] || status;
}

server.listen(PORT, () => {
  console.log(`异常故障派单网关运行在 http://localhost:${PORT}`);
  console.log(`WebSocket 服务运行在 ws://localhost:${PORT}`);
});
