const express = require('express');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const QRCode = require('qrcode');
const { Low } = require('lowdb');
const { JSONFile } = require('lowdb/node');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

const adapter = new JSONFile('./data/db.json');
const db = new Low(adapter, { devices: [], categories: [] });

async function initDB() {
  await db.read();
  if (db.data.devices.length === 0) {
    db.data.categories = [
      { id: 'cat-1', name: '电梯设备', icon: '🛗' },
      { id: 'cat-2', name: '消防设备', icon: '🧯' },
      { id: 'cat-3', name: '空调系统', icon: '❄️' },
      { id: 'cat-4', name: '供电设备', icon: '⚡' },
      { id: 'cat-5', name: '给排水系统', icon: '💧' },
      { id: 'cat-6', name: '安防设备', icon: '📹' }
    ];
    db.data.devices = [
      {
        id: 'dev-001',
        name: '1号客梯',
        categoryId: 'cat-1',
        location: 'A座1层',
        floor: '1F',
        status: 'normal',
        installDate: '2023-01-15',
        lastMaintenance: '2024-05-20',
        nextMaintenance: '2024-06-20',
        manufacturer: '三菱电梯',
        model: 'LEHY-III-S',
        description: '载重1600kg，速度2.5m/s'
      },
      {
        id: 'dev-002',
        name: '消防喷淋泵',
        categoryId: 'cat-2',
        location: '地下1层泵房',
        floor: 'B1',
        status: 'normal',
        installDate: '2022-11-10',
        lastMaintenance: '2024-05-15',
        nextMaintenance: '2024-06-15',
        manufacturer: '上海凯泉',
        model: 'XBD12/30',
        description: '消防喷淋系统主泵'
      },
      {
        id: 'dev-003',
        name: '中央空调主机',
        categoryId: 'cat-3',
        location: '楼顶机房',
        floor: 'RF',
        status: 'warning',
        installDate: '2022-08-20',
        lastMaintenance: '2024-04-10',
        nextMaintenance: '2024-05-10',
        manufacturer: '约克',
        model: 'YK-EPWG',
        description: '制冷量1200RT'
      }
    ];
    await db.write();
  }
}
initDB();

app.get('/api/devices', async (req, res) => {
  await db.read();
  const { categoryId, status, keyword } = req.query;
  let devices = [...db.data.devices];
  
  if (categoryId) {
    devices = devices.filter(d => d.categoryId === categoryId);
  }
  if (status) {
    devices = devices.filter(d => d.status === status);
  }
  if (keyword) {
    devices = devices.filter(d => 
      d.name.includes(keyword) || 
      d.location.includes(keyword) ||
      d.model.includes(keyword)
    );
  }
  
  res.json({ code: 0, data: devices });
});

app.get('/api/devices/:id', async (req, res) => {
  await db.read();
  const device = db.data.devices.find(d => d.id === req.params.id);
  if (!device) {
    return res.json({ code: 404, message: '设备不存在' });
  }
  const category = db.data.categories.find(c => c.id === device.categoryId);
  res.json({ code: 0, data: { ...device, category } });
});

app.post('/api/devices', async (req, res) => {
  await db.read();
  const device = {
    id: `dev-${Date.now()}`,
    ...req.body,
    status: req.body.status || 'normal',
    createTime: new Date().toISOString()
  };
  db.data.devices.push(device);
  await db.write();
  res.json({ code: 0, data: device });
});

app.put('/api/devices/:id', async (req, res) => {
  await db.read();
  const index = db.data.devices.findIndex(d => d.id === req.params.id);
  if (index === -1) {
    return res.json({ code: 404, message: '设备不存在' });
  }
  db.data.devices[index] = { ...db.data.devices[index], ...req.body };
  await db.write();
  res.json({ code: 0, data: db.data.devices[index] });
});

app.delete('/api/devices/:id', async (req, res) => {
  await db.read();
  db.data.devices = db.data.devices.filter(d => d.id !== req.params.id);
  await db.write();
  res.json({ code: 0, message: '删除成功' });
});

app.get('/api/devices/:id/qrcode', async (req, res) => {
  const { id } = req.params;
  const qrData = JSON.stringify({
    deviceId: id,
    timestamp: Date.now()
  });
  try {
    const qrCodeUrl = await QRCode.toDataURL(qrData, { width: 300 });
    res.json({ code: 0, data: { qrCodeUrl, deviceId: id } });
  } catch (err) {
    res.json({ code: 500, message: '二维码生成失败' });
  }
});

app.post('/api/devices/:id/checkin', async (req, res) => {
  await db.read();
  const device = db.data.devices.find(d => d.id === req.params.id);
  if (!device) {
    return res.json({ code: 404, message: '设备不存在' });
  }
  const checkinRecord = {
    id: uuidv4(),
    deviceId: req.params.id,
    userId: req.body.userId,
    userName: req.body.userName,
    timestamp: new Date().toISOString(),
    location: req.body.location
  };
  res.json({ code: 0, data: checkinRecord, message: '签到成功' });
});

app.get('/api/categories', async (req, res) => {
  await db.read();
  res.json({ code: 0, data: db.data.categories });
});

app.get('/api/statistics', async (req, res) => {
  await db.read();
  const stats = {
    total: db.data.devices.length,
    normal: db.data.devices.filter(d => d.status === 'normal').length,
    warning: db.data.devices.filter(d => d.status === 'warning').length,
    fault: db.data.devices.filter(d => d.status === 'fault').length,
    maintenance: db.data.devices.filter(d => d.status === 'maintenance').length
  };
  res.json({ code: 0, data: stats });
});

app.listen(PORT, () => {
  console.log(`设备资产台账服务运行在 http://localhost:${PORT}`);
});
