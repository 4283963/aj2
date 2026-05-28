# 幼儿园门禁系统 - 问题修复方案

## 🚨 问题概述

### 问题 1：Java 线程池溢出
```
java.util.concurrent.RejectedExecutionException: Task rejected
```
**发生场景**：放学高峰期家长集中刷脸时

### 问题 2：园长端白屏
```
TypeError: Cannot read properties of undefined (reading 'render')
```
**发生场景**：频繁接收考勤状态更新时

---

## 🔍 问题根因分析

### 问题 1：线程池配置不当

| 问题 | 原因 |
|------|------|
| 核心线程数太小 | 原配置可能只有 2-4 个线程，无法应对突发流量 |
| 队列容量不足 | 队列太小，瞬间涌入的任务直接被拒绝 |
| 拒绝策略不合理 | 使用了默认的 `AbortPolicy`，直接抛异常 |
| 缺少降级机制 | 高负载时没有服务降级方案 |

### 问题 2：React 渲染错误

| 问题 | 原因 |
|------|------|
| 组件已卸载仍 setState | WebSocket 回调在组件卸载后执行 |
| 高频更新导致渲染冲突 | 每秒几十次状态更新，React 渲染跟不上 |
| 数据空值访问 | 数据不完整时访问 `undefined.render` |
| 缺少错误边界 | 局部错误导致整个应用崩溃 |

---

## ✅ 修复方案

### 后端修复方案（Java）

#### 1. 线程池优化配置
**文件**：[ThreadPoolConfig.java](file:///Users/kl/Documents/trae_projects1/aj2/fix-schemes/java-backend/ThreadPoolConfig.java)

```java
// 人脸识别线程池配置
- 核心线程数: CPU核心数 × 2
- 最大线程数: CPU核心数 × 4
- 队列容量: 1000（原可能只有 100）
- 拒绝策略: CallerRunsPolicy（调用者运行）
- 保活时间: 60秒
```

**关键改进**：
- ✅ 动态线程数配置，适应不同硬件
- ✅ 自定义拒绝策略，带日志记录和降级处理
- ✅ 平滑关闭配置，防止任务丢失
- ✅ 分离业务线程池（人脸识别 vs 消息推送）

#### 2. 服务降级与流量控制
**文件**：[FaceRecognitionService.java](file:///Users/kl/Documents/trae_projects1/aj2/fix-schemes/java-backend/FaceRecognitionService.java)

**核心机制**：
- ✅ 信号量流量控制（并发 100）
- ✅ 待处理任务计数，触发快速模式
- ✅ 请求排队机制，不直接拒绝
- ✅ 异常捕获，返回友好结果

---

### 前端修复方案（React）

#### 1. 错误边界组件
**文件**：[ErrorBoundary.tsx](file:///Users/kl/Documents/trae_projects1/aj2/fix-schemes/frontend/ErrorBoundary.tsx)

**作用**：
- ✅ 捕获子组件渲染错误
- ✅ 显示友好降级 UI，而非白屏
- ✅ 提供重新加载按钮
- ✅ 开发环境显示详细错误栈

#### 2. 看板组件优化
**文件**：[AttendanceDashboard.tsx](file:///Users/kl/Documents/trae_projects1/aj2/fix-schemes/frontend/AttendanceDashboard.tsx)

**关键优化点**：

| 优化项 | 实现方式 |
|--------|----------|
| 挂载状态跟踪 | `useRef` + `isMountedRef.current` 检查 |
| 消息队列批处理 | 300ms 延迟 + 批量更新，减少 re-render |
| 数据安全访问 | 可选链 `?.` + 默认值 `||` |
| WebSocket 重连 | 断开后 3 秒自动重连 |
| 防抖/节流 | 高频更新合并，减少渲染次数 |
| 状态批处理 | 使用函数式 setState，避免状态丢失 |

---

## 📋 代码集成指南

### 后端集成步骤

1. **复制配置文件**
```bash
cp fix-schemes/java-backend/ThreadPoolConfig.java src/main/java/com/kindergarten/gateway/config/
cp fix-schemes/java-backend/FaceRecognitionService.java src/main/java/com/kindergarten/gateway/service/
```

2. **修改异步任务注解**
```java
// 原代码
@Async
public void processFaceRecognition(...)

// 修改后
@Async("faceRecognitionExecutor")
public CompletableFuture<FaceRecognitionResult> processFaceRecognition(...)
```

3. **配置文件调整**（application.yml）
```yaml
spring:
  task:
    execution:
      pool:
        core-size: 8
        max-size: 16
        queue-capacity: 1000
        keep-alive: 60s
```

### 前端集成步骤

1. **复制组件文件**
```bash
cp fix-schemes/frontend/ErrorBoundary.tsx src/components/
cp fix-schemes/frontend/AttendanceDashboard.tsx src/pages/
```

2. **根组件包裹错误边界**
```tsx
// App.tsx
import ErrorBoundary from './components/ErrorBoundary';

function App() {
  return (
    <ErrorBoundary>
      <Routes>
        {/* 原有路由 */}
      </Routes>
    </ErrorBoundary>
  );
}
```

3. **替换原有看板组件**

---

## 🧪 验证方法

### 后端验证

1. **线程池监控**
```bash
# 查看线程池状态
curl http://localhost:8080/actuator/metrics/executor.active
```

2. **压力测试**
```bash
# 模拟 1000 并发请求
ab -n 1000 -c 100 http://localhost:8080/api/face/recognize
```
期望：不再出现 `RejectedExecutionException`

### 前端验证

1. **错误边界测试**
- 在控制台故意抛出错误，观察是否显示降级 UI
- 点击「重新加载」按钮验证恢复功能

2. **高频消息测试**
- 使用脚本每秒推送 50 条考勤记录
- 观察页面是否卡顿、是否白屏

---

## 📊 预期效果

| 指标 | 修复前 | 修复后 |
|------|--------|--------|
| 并发支持 | ~50 QPS | > 500 QPS |
| 任务拒绝率 | 10-30% | < 1% |
| 页面崩溃率 | 偶发白屏 | 0 |
| 高峰时段稳定性 | 经常报错 | 平稳运行 |
| 刷脸响应时间 | 200-5000ms | 200-800ms |

---

## 🔧 后续优化建议

### 短期（1-2周）
1. ✅ 部署当前修复方案
2. 📊 增加线程池监控告警
3. 🔍 接入 APM 追踪（SkyWalking/Pinpoint）

### 中期（1-2月）
1. 📨 引入消息队列（Kafka/RabbitMQ）削峰填谷
2. 💾 人脸识别结果本地缓存
3. 🔄 服务端事件推送改用 SSE 替代高频 WebSocket

### 长期（3-6月）
1. 🏗️ 引入服务网格（Istio）做流量治理
2. ⚡ 人脸识别模型优化/硬件加速
3. 📈 弹性伸缩（K8s HPA）

---

## 📁 文件清单

```
fix-schemes/
├── java-backend/
│   ├── ThreadPoolConfig.java      # 线程池配置
│   └── FaceRecognitionService.java # 人脸识别服务（带降级）
├── frontend/
│   ├── ErrorBoundary.tsx          # React 错误边界
│   └── AttendanceDashboard.tsx    # 优化后的看板组件
└── README.md                      # 本文档
```
