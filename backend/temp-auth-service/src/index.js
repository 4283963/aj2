const express = require('express');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const cron = require('node-cron');
const axios = require('axios');
const { Low } = require('lowdb');
const { JSONFile } = require('lowdb/node');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3004;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

const uploadDir = path.join(__dirname, '../data/uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1E9)}`;
    cb(null, `${uniqueSuffix}${path.extname(file.originalname)}`);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('只允许上传图片文件'));
    }
  }
});

const adapter = new JSONFile('./data/db.json');
const db = new Low(adapter, {
  authorizations: [],
  gateSyncLogs: [],
  students: [
    { id: 'stu-001', name: '小明', className: '大一班', parentId: 'par-001', parentName: '张爸爸', parentPhone: '13800138001' },
    { id: 'stu-002', name: '小红', className: '大二班', parentId: 'par-002', parentName: '李妈妈', parentPhone: '13800138002' },
    { id: 'stu-003', name: '小刚', className: '中一班', parentId: 'par-001', parentName: '张爸爸', parentPhone: '13800138001' }
  ],
  gateDevices: [
    { id: 'gate-001', name: '校门闸机-东门', status: 'online', lastSync: null },
    { id: 'gate-002', name: '校门闸机-西门', status: 'online', lastSync: null },
    { id: 'gate-003', name: '校门闸机-北门', status: 'offline', lastSync: null }
  ]
});

async function initDB() {
  await db.read();
  if (db.data.authorizations.length === 0) {
    db.data.authorizations = [
      {
        id: 'auth-001',
        studentId: 'stu-001',
        studentName: '小明',
        className: '大一班',
        parentId: 'par-001',
        parentName: '张爸爸',
        parentPhone: '13800138001',
        authorizedPerson: {
          name: '王叔叔',
          idCard: '110101199001011234',
          phone: '13900139001',
          relationship: '亲戚',
          photoUrl: '/uploads/sample.jpg'
        },
        passCode: 'T876543',
        effectiveTime: new Date(Date.now() - 3600000).toISOString(),
        expireTime: new Date(Date.now() + 86400000).toISOString(),
        status: 'active',
        used: false,
        usedTime: null,
        gateIds: ['gate-001', 'gate-002'],
        synced: true,
        createTime: new Date(Date.now() - 3600000).toISOString()
      }
    ];
    await db.write();
  }
}
initDB();

function generatePassCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'T';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

async function syncToGateDevice(auth) {
  await db.read();
  const syncPromises = auth.gateIds.map(async (gateId) => {
    const gate = db.data.gateDevices.find(g => g.id === gateId);
    if (!gate || gate.status !== 'online') {
      return { success: false, gateId, message: '闸机离线' };
    }
    
    try {
      await new Promise(resolve => setTimeout(resolve, 200));
      
      db.data.gateSyncLogs.push({
        id: `sync-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        authId: auth.id,
        gateId,
        passCode: auth.passCode,
        status: 'success',
        timestamp: new Date().toISOString()
      });
      
      gate.lastSync = new Date().toISOString();
      
      return { success: true, gateId, message: '同步成功' };
    } catch (err) {
      db.data.gateSyncLogs.push({
        id: `sync-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        authId: auth.id,
        gateId,
        passCode: auth.passCode,
        status: 'failed',
        error: err.message,
        timestamp: new Date().toISOString()
      });
      return { success: false, gateId, message: err.message };
    }
  });
  
  const results = await Promise.all(syncPromises);
  await db.write();
  return results;
}

cron.schedule('*/5 * * * *', async () => {
  await db.read();
  const now = new Date();
  
  db.data.authorizations.forEach(auth => {
    if (auth.status === 'active' && new Date(auth.expireTime) < now) {
      auth.status = 'expired';
      console.log(`授权已过期: ${auth.id}`);
    }
  });
  
  await db.write();
});

cron.schedule('0 * * * *', async () => {
  await db.read();
  const expiredAuths = db.data.authorizations.filter(a => a.status === 'expired');
  console.log(`清理过期授权: ${expiredAuths.length} 条`);
});

app.get('/api/health', (req, res) => {
  res.json({ code: 0, data: { status: 'ok', timestamp: new Date().toISOString() } });
});

app.get('/api/students', async (req, res) => {
  await db.read();
  const { parentId } = req.query;
  let students = db.data.students;
  if (parentId) {
    students = students.filter(s => s.parentId === parentId);
  }
  res.json({ code: 0, data: students });
});

app.get('/api/authorizations', async (req, res) => {
  await db.read();
  const { parentId, studentId, status } = req.query;
  let auths = [...db.data.authorizations];
  
  if (parentId) auths = auths.filter(a => a.parentId === parentId);
  if (studentId) auths = auths.filter(a => a.studentId === studentId);
  if (status) auths = auths.filter(a => a.status === status);
  
  auths.sort((a, b) => new Date(b.createTime) - new Date(a.createTime));
  
  res.json({ code: 0, data: auths });
});

app.get('/api/authorizations/:id', async (req, res) => {
  await db.read();
  const auth = db.data.authorizations.find(a => a.id === req.params.id);
  if (!auth) {
    return res.json({ code: 404, message: '授权记录不存在' });
  }
  res.json({ code: 0, data: auth });
});

app.post('/api/authorizations', upload.single('photo'), async (req, res) => {
  try {
    await db.read();
    
    const {
      studentId,
      parentId,
      parentName,
      parentPhone,
      authorizedName,
      authorizedIdCard,
      authorizedPhone,
      relationship,
      effectiveTime,
      expireTime
    } = req.body;
    
    const student = db.data.students.find(s => s.id === studentId);
    if (!student) {
      return res.json({ code: 400, message: '学生信息不存在' });
    }
    
    let passCode;
    let isUnique = false;
    let attempts = 0;
    while (!isUnique && attempts < 100) {
      passCode = generatePassCode();
      isUnique = !db.data.authorizations.some(a => a.passCode === passCode && a.status === 'active');
      attempts++;
    }
    
    const now = new Date();
    const effective = effectiveTime ? new Date(effectiveTime) : now;
    const expire = expireTime ? new Date(expireTime) : new Date(now.getTime() + 24 * 60 * 60 * 1000);
    
    const auth = {
      id: `auth-${Date.now()}`,
      studentId,
      studentName: student.name,
      className: student.className,
      parentId,
      parentName,
      parentPhone,
      authorizedPerson: {
        name: authorizedName,
        idCard: authorizedIdCard,
        phone: authorizedPhone,
        relationship,
        photoUrl: req.file ? `/uploads/${req.file.filename}` : null
      },
      passCode,
      effectiveTime: effective.toISOString(),
      expireTime: expire.toISOString(),
      status: 'active',
      used: false,
      usedTime: null,
      gateIds: db.data.gateDevices.filter(g => g.status === 'online').map(g => g.id),
      synced: false,
      createTime: now.toISOString()
    };
    
    db.data.authorizations.push(auth);
    await db.write();
    
    const syncResults = await syncToGateDevice(auth);
    auth.synced = syncResults.some(r => r.success);
    await db.write();
    
    res.json({
      code: 0,
      data: {
        ...auth,
        syncResults
      },
      message: '临时授权已创建，通行码已同步到闸机'
    });
    
  } catch (err) {
    console.error('创建临时授权失败:', err);
    res.json({ code: 500, message: err.message });
  }
});

app.post('/api/authorizations/:id/revoke', async (req, res) => {
  await db.read();
  const auth = db.data.authorizations.find(a => a.id === req.params.id);
  if (!auth) {
    return res.json({ code: 404, message: '授权记录不存在' });
  }
  
  auth.status = 'revoked';
  auth.revokeTime = new Date().toISOString();
  
  await db.write();
  
  res.json({ code: 0, data: auth, message: '授权已撤销' });
});

app.post('/api/gate/verify', async (req, res) => {
  await db.read();
  const { passCode, gateId, verifyType } = req.body;
  
  const auth = db.data.authorizations.find(a => a.passCode === passCode);
  
  if (!auth) {
    return res.json({
      code: 404,
      data: { allowed: false },
      message: '通行码无效'
    });
  }
  
  const now = new Date();
  const effective = new Date(auth.effectiveTime);
  const expire = new Date(auth.expireTime);
  
  if (auth.status === 'expired' || now > expire) {
    return res.json({
      code: 403,
      data: { allowed: false },
      message: '通行码已过期'
    });
  }
  
  if (auth.status === 'revoked') {
    return res.json({
      code: 403,
      data: { allowed: false },
      message: '通行码已撤销'
    });
  }
  
  if (now < effective) {
    return res.json({
      code: 403,
      data: { allowed: false },
      message: '通行码尚未生效'
    });
  }
  
  if (verifyType === 'entry' && !auth.used) {
    auth.used = true;
    auth.usedTime = now.toISOString();
    auth.usedGate = gateId;
    await db.write();
  }
  
  res.json({
    code: 0,
    data: {
      allowed: true,
      studentName: auth.studentName,
      className: auth.className,
      authorizedPerson: auth.authorizedPerson.name,
      relationship: auth.authorizedPerson.relationship
    },
    message: '验证通过'
  });
});

app.get('/api/gate/devices', async (req, res) => {
  await db.read();
  res.json({ code: 0, data: db.data.gateDevices });
});

app.get('/api/gate/sync-logs', async (req, res) => {
  await db.read();
  const { authId, gateId } = req.query;
  let logs = [...db.data.gateSyncLogs];
  
  if (authId) logs = logs.filter(l => l.authId === authId);
  if (gateId) logs = logs.filter(l => l.gateId === gateId);
  
  logs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  
  res.json({ code: 0, data: logs.slice(0, 100) });
});

app.get('/uploads/:filename', (req, res) => {
  const filename = req.params.filename;
  const filePath = path.join(uploadDir, filename);
  if (fs.existsSync(filePath)) {
    res.sendFile(filePath);
  } else {
    res.status(404).json({ code: 404, message: '文件不存在' });
  }
});

app.post('/api/authorizations/:id/verify-idcard', async (req, res) => {
  const { idCard } = req.body;
  const idCardRegex = /(^\d{15}$)|(^\d{18}$)|(^\d{17}(\d|X|x)$)/;
  
  if (!idCardRegex.test(idCard)) {
    return res.json({ code: 400, message: '身份证号格式不正确' });
  }
  
  await db.read();
  const auth = db.data.authorizations.find(a => a.id === req.params.id);
  if (!auth) {
    return res.json({ code: 404, message: '授权记录不存在' });
  }
  
  const isMatch = auth.authorizedPerson.idCard.replace(/\s/g, '') === idCard.replace(/\s/g, '');
  
  res.json({
    code: 0,
    data: {
      matched: isMatch,
      name: isMatch ? auth.authorizedPerson.name : null
    }
  });
});

app.listen(PORT, () => {
  console.log(`临时授权接送服务运行在 http://localhost:${PORT}`);
});
