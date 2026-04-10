import { Router, Request, Response } from 'express';
import { ServerConfig } from '../../types';
import { serverInventory } from '../services/ssh';
import { asyncHandler } from '../middleware/error';

const router = Router();

// 添加一些默认的测试服务器
const addTestServers = () => {
  const testServers: ServerConfig[] = [
    {
      id: '1',
      name: 'web-01',
      host: '192.168.1.101',
      port: 22,
      username: 'ubuntu',
      tags: ['web', 'production'],
      group: 'frontend',
    },
    {
      id: '2',
      name: 'db-01',
      host: '192.168.1.102',
      port: 22,
      username: 'ubuntu',
      tags: ['database', 'production'],
      group: 'backend',
    },
    {
      id: '3',
      name: 'app-01',
      host: '192.168.1.103',
      port: 22,
      username: 'ubuntu',
      tags: ['app', 'staging'],
      group: 'backend',
    },
    {
      id: 'local-server',
      name: '本地服务器',
      host: '127.0.0.1',
      port: 22,
      username: 'bhp',
      tags: ['local', 'development'],
      group: 'local',
    },
  ];

  testServers.forEach(server => {
    try {
      serverInventory.addServer(server);
      console.log('[Servers API] Added test server:', server.name);
    } catch (e) {
      // Server might already exist
    }
  });
};

// 初始化测试服务器
addTestServers();

// 获取所有服务器
router.get('/', asyncHandler(async (req: Request, res: Response) => {
  console.log('[Servers API] Getting all servers');
  const servers = serverInventory.getAllServers();
  console.log('[Servers API] Found servers:', servers.length);
  res.json({
    success: true,
    data: servers
  });
}));

// 根据 ID 获取服务器
router.get('/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const server = serverInventory.getServer(id);

  if (!server) {
    return res.status(404).json({
      success: false,
      error: 'Server not found'
    });
  }

  res.json({
    success: true,
    data: server
  });
}));

// 添加服务器
router.post('/', asyncHandler(async (req: Request, res: Response) => {
  const serverConfig: Omit<ServerConfig, 'id'> = req.body;

  // 简单验证
  if (!serverConfig.name || !serverConfig.host || !serverConfig.username) {
    return res.status(400).json({
      success: false,
      error: 'Missing required fields: name, host, username'
    });
  }

  const server = serverInventory.addServer({
    ...serverConfig,
    port: serverConfig.port || 22
  });

  res.status(201).json({
    success: true,
    data: server
  });
}));

// 更新服务器
router.put('/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const updates: Partial<ServerConfig> = req.body;

  try {
    const server = serverInventory.updateServer(id, updates);
    res.json({
      success: true,
      data: server
    });
  } catch (error) {
    res.status(404).json({
      success: false,
      error: (error as Error).message
    });
  }
}));

// 删除服务器
router.delete('/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  try {
    serverInventory.removeServer(id);
    res.json({
      success: true,
      message: 'Server removed successfully'
    });
  } catch (error) {
    res.status(404).json({
      success: false,
      error: (error as Error).message
    });
  }
}));

// 获取服务器状态
router.get('/:id/status', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const server = serverInventory.getServer(id);

  if (!server) {
    return res.status(404).json({
      success: false,
      error: 'Server not found'
    });
  }

  // TODO: 实现实际的状态检查
  res.json({
    success: true,
    data: {
      serverId: id,
      online: null,
      lastChecked: new Date().toISOString()
    }
  });
}));

// 测试服务器连接
router.post('/:id/test', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const server = serverInventory.getServer(id);

  if (!server) {
    return res.status(404).json({
      success: false,
      error: 'Server not found'
    });
  }

  // TODO: 实现实际的连接测试
  res.json({
    success: true,
    data: {
      serverId: id,
      connected: false,
      message: 'Connection testing not implemented yet'
    }
  });
}));

export const serversRouter = router;
