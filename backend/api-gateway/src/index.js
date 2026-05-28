const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { createProxyMiddleware } = require('http-proxy-middleware');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(morgan('combined'));
app.use(express.json());

const services = {
  asset: {
    target: process.env.ASSET_SERVICE_URL || 'http://localhost:3001',
    path: '/api/asset'
  },
  inspection: {
    target: process.env.INSPECTION_SERVICE_URL || 'http://localhost:3002',
    path: '/api/inspection'
  },
  dispatch: {
    target: process.env.DISPATCH_SERVICE_URL || 'http://localhost:3003',
    path: '/api/dispatch'
  },
  tempAuth: {
    target: process.env.TEMP_AUTH_SERVICE_URL || 'http://localhost:3004',
    path: '/api/temp-auth'
  }
};

app.use('/api/asset', createProxyMiddleware({
  target: services.asset.target,
  changeOrigin: true,
  pathRewrite: {
    '^/api/asset': '/api'
  },
  onError: (err, req, res) => {
    res.status(503).json({
      code: 503,
      message: '设备资产台账服务不可用',
      error: err.message
    });
  }
}));

app.use('/api/inspection', createProxyMiddleware({
  target: services.inspection.target,
  changeOrigin: true,
  pathRewrite: {
    '^/api/inspection': '/api'
  },
  onError: (err, req, res) => {
    res.status(503).json({
      code: 503,
      message: '巡检任务服务不可用',
      error: err.message
    });
  }
}));

app.use('/api/dispatch', createProxyMiddleware({
  target: services.dispatch.target,
  changeOrigin: true,
  pathRewrite: {
    '^/api/dispatch': '/api'
  },
  onError: (err, req, res) => {
    res.status(503).json({
      code: 503,
      message: '派单网关服务不可用',
      error: err.message
    });
  }
}));

app.use('/api/temp-auth', createProxyMiddleware({
  target: services.tempAuth.target,
  changeOrigin: true,
  pathRewrite: {
    '^/api/temp-auth': '/api'
  },
  onError: (err, req, res) => {
    res.status(503).json({
      code: 503,
      message: '临时授权服务不可用',
      error: err.message
    });
  }
}));

app.get('/api/health', (req, res) => {
  res.json({
    code: 0,
    data: {
      status: 'ok',
      timestamp: new Date().toISOString(),
      services: {
        asset: services.asset.target,
        inspection: services.inspection.target,
        dispatch: services.dispatch.target,
        tempAuth: services.tempAuth.target
      }
    }
  });
});

app.get('/', (req, res) => {
  res.json({
    name: '智慧校园综合系统 API 网关',
    version: '1.1.0',
    endpoints: {
      '设备资产台账': '/api/asset/*',
      '巡检任务管理': '/api/inspection/*',
      '故障派单网关': '/api/dispatch/*',
      '临时接送授权': '/api/temp-auth/*',
      '健康检查': '/api/health'
    }
  });
});

app.use((req, res) => {
  res.status(404).json({
    code: 404,
    message: 'API 端点不存在',
    path: req.path
  });
});

app.listen(PORT, () => {
  console.log(`API 网关运行在 http://localhost:${PORT}`);
  console.log('');
  console.log('路由映射:');
  console.log(`  /api/asset/*      → ${services.asset.target}/api/*`);
  console.log(`  /api/inspection/* → ${services.inspection.target}/api/*`);
  console.log(`  /api/dispatch/*   → ${services.dispatch.target}/api/*`);
  console.log(`  /api/temp-auth/*  → ${services.tempAuth.target}/api/*`);
  console.log('');
  console.log('WebSocket (派单通知):');
  console.log(`  ws://localhost:${services.dispatch.target.replace('http://', '')}`);
});
