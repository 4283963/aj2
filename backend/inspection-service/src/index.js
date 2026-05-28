const express = require('express');
const cors = require('cors');
const cron = require('node-cron');
const axios = require('axios');
const { Low } = require('lowdb');
const { JSONFile } = require('lowdb/node');

const app = express();
const PORT = process.env.PORT || 3002;

app.use(cors());
app.use(express.json());

const adapter = new JSONFile('./data/db.json');
const db = new Low(adapter, { routes: [], tasks: [], checkins: [], records: [] });

const DISPATCH_SERVICE_URL = process.env.DISPATCH_SERVICE_URL || 'http://localhost:3003';

async function initDB() {
  await db.read();
  if (db.data.routes.length === 0) {
    db.data.routes = [
      {
        id: 'route-001',
        name: 'A座日常巡检路线',
        description: 'A座1-20层设备巡检',
        building: 'A座',
        points: [
          { id: 'p-001', deviceId: 'dev-001', order: 1, estimatedTime: 5 },
          { id: 'p-002', deviceId: 'dev-002', order: 2, estimatedTime: 10 },
          { id: 'p-003', deviceId: 'dev-003', order: 3, estimatedTime: 15 }
        ],
        estimatedDuration: 30,
        status: 'active',
        createTime: '2024-01-01'
      }
    ];
    db.data.tasks = [
      {
        id: 'task-001',
        routeId: 'route-001',
        routeName: 'A座日常巡检路线',
        type: 'scheduled',
        cronExpression: '0 9 * * 1-5',
        assigneeId: 'user-001',
        assigneeName: '张师傅',
        status: 'active',
        nextRunTime: new Date(Date.now() + 86400000).toISOString(),
        createTime: '2024-01-01'
      }
    ];
    await db.write();
  }
}
initDB();

const scheduledTasks = new Map();

function scheduleTask(task) {
  if (scheduledTasks.has(task.id)) {
    scheduledTasks.get(task.id).stop();
  }
  if (task.status === 'active') {
    const job = cron.schedule(task.cronExpression, async () => {
      console.log(`执行定时任务: ${task.id} - ${task.routeName}`);
      try {
        await axios.post(`${DISPATCH_SERVICE_URL}/api/dispatch/inspection-task`, {
          taskId: task.id,
          routeId: task.routeId,
          routeName: task.routeName,
          assigneeId: task.assigneeId,
          assigneeName: task.assigneeName,
          scheduledTime: new Date().toISOString()
        });
      } catch (err) {
        console.error('派发巡检任务失败:', err.message);
      }
    });
    scheduledTasks.set(task.id, job);
  }
}

async function initScheduledTasks() {
  await db.read();
  db.data.tasks.forEach(task => scheduleTask(task));
}
initScheduledTasks();

app.get('/api/routes', async (req, res) => {
  await db.read();
  res.json({ code: 0, data: db.data.routes });
});

app.get('/api/routes/:id', async (req, res) => {
  await db.read();
  const route = db.data.routes.find(r => r.id === req.params.id);
  if (!route) {
    return res.json({ code: 404, message: '路线不存在' });
  }
  res.json({ code: 0, data: route });
});

app.post('/api/routes', async (req, res) => {
  await db.read();
  const route = {
    id: `route-${Date.now()}`,
    ...req.body,
    status: req.body.status || 'active',
    createTime: new Date().toISOString()
  };
  db.data.routes.push(route);
  await db.write();
  res.json({ code: 0, data: route });
});

app.put('/api/routes/:id', async (req, res) => {
  await db.read();
  const index = db.data.routes.findIndex(r => r.id === req.params.id);
  if (index === -1) {
    return res.json({ code: 404, message: '路线不存在' });
  }
  db.data.routes[index] = { ...db.data.routes[index], ...req.body };
  await db.write();
  res.json({ code: 0, data: db.data.routes[index] });
});

app.delete('/api/routes/:id', async (req, res) => {
  await db.read();
  db.data.routes = db.data.routes.filter(r => r.id !== req.params.id);
  await db.write();
  res.json({ code: 0, message: '删除成功' });
});

app.get('/api/tasks', async (req, res) => {
  await db.read();
  const { assigneeId } = req.query;
  let tasks = [...db.data.tasks];
  if (assigneeId) {
    tasks = tasks.filter(t => t.assigneeId === assigneeId);
  }
  res.json({ code: 0, data: tasks });
});

app.get('/api/tasks/:id', async (req, res) => {
  await db.read();
  const task = db.data.tasks.find(t => t.id === req.params.id);
  if (!task) {
    return res.json({ code: 404, message: '任务不存在' });
  }
  res.json({ code: 0, data: task });
});

app.post('/api/tasks', async (req, res) => {
  await db.read();
  const task = {
    id: `task-${Date.now()}`,
    ...req.body,
    status: req.body.status || 'active',
    createTime: new Date().toISOString()
  };
  db.data.tasks.push(task);
  await db.write();
  scheduleTask(task);
  res.json({ code: 0, data: task });
});

app.put('/api/tasks/:id', async (req, res) => {
  await db.read();
  const index = db.data.tasks.findIndex(t => t.id === req.params.id);
  if (index === -1) {
    return res.json({ code: 404, message: '任务不存在' });
  }
  db.data.tasks[index] = { ...db.data.tasks[index], ...req.body };
  await db.write();
  scheduleTask(db.data.tasks[index]);
  res.json({ code: 0, data: db.data.tasks[index] });
});

app.delete('/api/tasks/:id', async (req, res) => {
  await db.read();
  if (scheduledTasks.has(req.params.id)) {
    scheduledTasks.get(req.params.id).stop();
    scheduledTasks.delete(req.params.id);
  }
  db.data.tasks = db.data.tasks.filter(t => t.id !== req.params.id);
  await db.write();
  res.json({ code: 0, message: '删除成功' });
});

app.get('/api/checkins', async (req, res) => {
  await db.read();
  const { taskId, userId } = req.query;
  let checkins = [...db.data.checkins];
  if (taskId) checkins = checkins.filter(c => c.taskId === taskId);
  if (userId) checkins = checkins.filter(c => c.userId === userId);
  res.json({ code: 0, data: checkins });
});

app.post('/api/checkins', async (req, res) => {
  await db.read();
  const checkin = {
    id: `checkin-${Date.now()}`,
    ...req.body,
    timestamp: new Date().toISOString()
  };
  db.data.checkins.push(checkin);
  await db.write();
  res.json({ code: 0, data: checkin });
});

app.get('/api/records', async (req, res) => {
  await db.read();
  const { userId, status } = req.query;
  let records = [...db.data.records];
  if (userId) records = records.filter(r => r.userId === userId);
  if (status) records = records.filter(r => r.status === status);
  res.json({ code: 0, data: records });
});

app.post('/api/records', async (req, res) => {
  await db.read();
  const record = {
    id: `record-${Date.now()}`,
    ...req.body,
    status: req.body.status || 'completed',
    createTime: new Date().toISOString()
  };
  db.data.records.push(record);
  await db.write();
  
  if (record.status === 'abnormal') {
    try {
      await axios.post(`${DISPATCH_SERVICE_URL}/api/dispatch/fault-report`, {
        recordId: record.id,
        deviceId: record.deviceId,
        description: record.abnormalDesc,
        reporterId: record.userId,
        reporterName: record.userName,
        level: 'normal'
      });
    } catch (err) {
      console.error('上报异常失败:', err.message);
    }
  }
  
  res.json({ code: 0, data: record });
});

app.get('/api/mytasks/:userId', async (req, res) => {
  await db.read();
  const { userId } = req.params;
  const today = new Date().toDateString();
  
  const checkins = db.data.checkins.filter(c => 
    c.userId === userId && new Date(c.timestamp).toDateString() === today
  );
  
  const records = db.data.records.filter(r => 
    r.userId === userId && new Date(r.createTime).toDateString() === today
  );
  
  res.json({
    code: 0,
    data: {
      todayCheckins: checkins.length,
      todayRecords: records.length,
      abnormalCount: records.filter(r => r.status === 'abnormal').length
    }
  });
});

app.listen(PORT, () => {
  console.log(`巡检路线与定时任务服务运行在 http://localhost:${PORT}`);
});
