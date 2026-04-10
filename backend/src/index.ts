import express from 'express';
import { createServer } from 'http';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';

import {
  authMiddleware,
  rateLimitMiddleware,
} from './middleware';
import { errorHandler, notFoundHandler } from './middleware/error';

import {
  serversRouter,
  sshRouter,
  monitorRouter,
  diagnoseRouter,
  deployRouter,
} from './api';

import { monitorService } from './services/monitor';
import { webSocketService } from './services/websocket';

const app = express();
const httpServer = createServer(app);
const PORT = process.env.PORT || 0;
const NODE_ENV = process.env.NODE_ENV || 'development';

// 基础中间件
app.use(cors());
app.use(helmet());
app.use(morgan('combined'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 速率限制（生产环境）
if (NODE_ENV === 'production') {
  app.use(rateLimitMiddleware);
}

// 健康检查（公开）
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// API 路由 - 暂时禁用认证以便测试
app.use('/api/servers', serversRouter);
app.use('/api/ssh', sshRouter);
app.use('/api/monitor', monitorRouter);
app.use('/api/diagnose', diagnoseRouter);
app.use('/api/deploy', deployRouter);

// API 版本和信息
app.get('/api', authMiddleware, (req, res) => {
  res.json({
    success: true,
    data: {
      version: '0.1.0',
      name: 'ops-claude API',
      endpoints: [
        '/api/servers - Server management',
        '/api/ssh - SSH sessions',
        '/api/monitor - System monitoring',
        '/api/diagnose - Diagnosis engine',
        '/api/deploy - Deployment engine',
      ],
    },
  });
});

// 错误处理
app.use(notFoundHandler);
app.use(errorHandler);

// 启动服务
const startServer = async () => {
  try {
    // 启动监控服务
    monitorService.startCollection(5000);
    monitorService.log('info', 'server', 'Monitoring service started');

    // 附加 WebSocket 服务
    webSocketService.attach(httpServer);
    monitorService.log('info', 'server', 'WebSocket service attached');

    // 启动 HTTP 服务器
    httpServer.listen(PORT, () => {
      const actualPort = (httpServer.address() as any).port;
      console.log(`
╔════════════════════════════════════════════════════════════╗
║                                                            ║
║   ops-claude backend                                       ║
║   Version: 0.1.0                                           ║
║   Environment: ${NODE_ENV.padEnd(42)}║
║   HTTP Port: ${actualPort.toString().padEnd(44)}║
║   WebSocket: ws://localhost:${actualPort}/ws${' '.repeat(26)}║
║                                                            ║
║   API Base: http://localhost:${actualPort}/api${' '.repeat(27)}║
║   Health: http://localhost:${actualPort}/health${' '.repeat(26)}║
║                                                            ║
╚════════════════════════════════════════════════════════════╝
      `);

      monitorService.log('info', 'server', `Server started on port ${actualPort}`);
    });

    // 优雅关闭
    const shutdown = async () => {
      console.log('\nShutting down gracefully...');
      monitorService.log('info', 'server', 'Shutting down...');

      monitorService.stopCollection();
      webSocketService.close();

      httpServer.close(() => {
        console.log('Server closed');
        process.exit(0);
      });
    };

    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);

  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();
