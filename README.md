# 写字楼设备巡检系统

一套完整的写字楼物业设备巡检管理系统，采用微服务架构，包含设备资产管理、巡检任务调度、故障派单网关，以及面向维修工程师的移动端 H5 应用。

## 系统架构

```
┌─────────────────────────────────────────────────────────────┐
│                     移动端 H5 (React + TypeScript + Tailwind)        │
└─────────────────────────────┬───────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────┐
│                   API 网关 (端口 3000)                       │
└───────────┬───────────────────┬───────────────────────┘
            │                   │                       │
            ▼                   ▼                       ▼
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│ 设备资产台账  │     │ 巡检任务调度  │     │ 故障派单网关  │
│ (端口 3001) │     │ (端口 3002)   │     │ (端口 3003)   │
└─────────────────┘     └─────────────────┘     └─────────────────┘
```

## 功能特性

### 后端服务

1. **设备资产台账模块** (`backend/asset-service**)
   - 设备信息管理（CRUD）
   - 设备分类管理
   - 二维码生成与扫码签到
   - 设备状态统计

2. **巡检路线与定时任务模块** (`backend/inspection-service**)
   - 巡检路线管理
   - 巡检点配置
   - 定时任务调度（Cron 表达式）
   - 巡检记录管理

3. **异常故障派单网关** (`backend/dispatch-gateway**)
   - 工单管理（创建、派单、接单、完成）
   - 维修人员管理
   - WebSocket 实时通知
   - 自动派单逻辑

### 前端 H5 应用

- 📱 **扫码签到**：扫描设备二维码完成巡检签到
- 📋 **工单管理**：查看待处理、处理中、已完成工单
- 🔔 **实时通知**：WebSocket 实时接收紧急抢修单
- 🚨 **紧急工单**：紧急工单优先展示与提醒
- 📊 **工作统计**：个人工作数据统计
- 🔧 **故障上报**：扫码后可直接上报设备故障

## 技术栈

### 后端
- Node.js + Express
- lowdb（轻量级文件数据库）
- node-cron（定时任务）
- Socket.IO（实时通信）
- Axios（服务间通信）

### 前端
- React 18 + TypeScript
- Vite
- Tailwind CSS
- React Router
- html5-qrcode（扫码功能）
- Socket.IO Client
- Lucide React（图标库）

## 快速开始

### 环境要求
- Node.js >= 16+
- npm >= 8+

### 安装依赖

```bash
# 安装所有依赖
npm install
```

### 启动后端服务

```bash
# 启动所有后端服务
npm run dev:all
```

这将同时启动：
- API 网关: http://localhost:3000
- 设备资产服务: http://localhost:3001
- 巡检任务服务: http://localhost:3002
- 派单网关服务: http://localhost:3003 (WebSocket: ws://localhost:3003

### 启动前端 H5

```bash
# 新终端窗口
npm run dev:h5
```

访问 http://localhost:5173 查看移动端应用。

## API 接口文档

### API 网关

所有请求通过网关访问，端口 3000。

#### 设备资产接口 (`/api/asset/*)

- `GET /api/asset/devices` - 获取设备列表
- `GET /api/asset/devices/:id` - 获取设备详情
- `POST /api/asset/devices` - 创建设备
- `PUT /api/asset/devices/:id` - 更新设备
- `DELETE /api/asset/devices/:id` - 删除设备
- `GET /api/asset/devices/:id/qrcode` - 获取设备二维码
- `POST /api/asset/devices/:id/checkin` - 设备签到
- `GET /api/asset/categories` - 获取设备分类
- `GET /api/asset/statistics` - 获取统计数据

#### 巡检任务接口 (`/api/inspection/*)

- `GET /api/inspection/routes` - 获取巡检路线
- `GET /api/inspection/routes/:id` - 获取路线详情
- `POST /api/inspection/routes` - 创建巡检路线
- `GET /api/inspection/tasks` - 获取定时任务
- `POST /api/inspection/tasks` - 创建定时任务
- `POST /api/inspection/records` - 提交巡检记录
- `GET /api/inspection/mytasks/:userId` - 获取个人任务统计

#### 派单网关接口 (`/api/dispatch/*)

- `GET /api/dispatch/orders` - 获取工单列表
- `GET /api/dispatch/orders/:id` - 获取工单详情
- `POST /api/dispatch/orders` - 创建工单
- `POST /api/dispatch/orders/:id/accept` - 接单
- `POST /api/dispatch/orders/:id/complete` - 完成工单
- `GET /api/dispatch/workers` - 获取维修人员列表
- `GET /api/dispatch/workers/:id/stats` - 获取个人工单统计
- `POST /api/dispatch/dispatch/fault-report` - 故障上报

## 预置数据

系统启动时会自动创建一些示例数据：

### 设备
- 1号客梯（电梯设备）
- 消防喷淋泵（消防设备）
- 中央空调主机（空调系统）

### 维修人员
- 张师傅（user-001）
- 李师傅（user-002）
- 王师傅（user-003）

### 示例工单
- 1号客梯故障（紧急抢修单）

## 项目结构

```
aj2/
├── backend/
│   ├── api-gateway/          # 统一 API 网关
│   │   └── src/index.js
│   ├── asset-service/       # 设备资产台账模块
│   │   └── src/index.js
│   ├── inspection-service/ # 巡检路线与定时任务模块
│   │   └── src/index.js
│   └── dispatch-gateway/  # 异常故障派单网关
│       └── src/index.js
├── frontend/
│   └── h5-app/             # 维修师傅移动端 H5
│       └── src/
│           ├── pages/          # 页面组件
│           ├── services/       # API 服务
│           ├── hooks/          # 自定义 Hooks
│           └── types/          # TypeScript 类型定义
└── package.json
```

## 使用说明

### 移动端应用功能

1. **首页**：查看今日工单统计、快捷操作、紧急工单提醒
2. **扫码**：扫描设备二维码完成签到或上报故障
3. **工单**：按状态筛选查看个人工单
4. **我的**：查看个人工作统计和设置

### 扫码签到流程

1. 点击底部导航栏的「扫码」按钮
2. 将设备二维码放入扫描框
3. 系统自动识别并完成签到
4. 签到成功后可查看设备详情或继续扫描

### 接收紧急抢修单

- 当有紧急工单派发给你时
- 应用顶部会弹出红色通知栏
- 手机会震动提醒（支持震动的设备）
- 点击通知可直接跳转到工单详情页

## 开发说明

### 添加新设备

```bash
curl -X POST http://localhost:3000/api/asset/devices \
  -H "Content-Type: application/json" \
  -d '{
    "name": "新设备名称",
    "categoryId": "cat-1",
    "location": "位置描述",
    "floor": "楼层",
    "manufacturer": "厂商",
    "model": "型号"
  }'
```

### 创建紧急工单

```bash
curl -X POST http://localhost:3000/api/dispatch/orders \
  -H "Content-Type: application/json" \
  -d '{
    "type": "emergency",
    "title": "紧急抢修标题",
    "description": "故障描述",
    "deviceId": "dev-001",
    "deviceName": "设备名称",
    "location": "位置",
    "level": "urgent",
    "assigneeId": "user-001",
    "reporterId": "admin",
    "reporterName": "物业中心"
  }'
```

### 创建临时接送授权 ✨ **新增**

```bash
curl -X POST http://localhost:3000/api/temp-auth/authorizations \
  -F "studentId=stu-001" \
  -F "parentId=par-001" \
  -F "parentName=张爸爸" \
  -F "parentPhone=13800138001" \
  -F "authorizedName=王叔叔" \
  -F "authorizedIdCard=110101199001011234" \
  -F "authorizedPhone=13900139001" \
  -F "relationship=亲戚" \
  -F "effectiveTime=2024-01-01T00:00:00" \
  -F "expireTime=2024-01-02T00:00:00" \
  -F "photo=@/path/to/photo.jpg"
```

### 闸机验证通行码 ✨ **新增**

```bash
curl -X POST http://localhost:3000/api/temp-auth/gate/verify \
  -H "Content-Type: application/json" \
  -d '{
    "passCode": "T876543",
    "gateId": "gate-001",
    "verifyType": "entry"
  }'
```

## License

MIT
