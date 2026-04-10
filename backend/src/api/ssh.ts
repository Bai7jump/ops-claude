import { Router, Request, Response } from 'express';
import { sshSessionManager } from '../services/ssh';
import { asyncHandler } from '../middleware/error';

const router = Router();

// 获取所有 SSH 会话
router.get('/sessions', asyncHandler(async (req: Request, res: Response) => {
  const sessions = sshSessionManager.getAllSessions();
  res.json({
    success: true,
    data: sessions
  });
}));

// 获取特定会话
router.get('/sessions/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const session = sshSessionManager.getSession(id);

  if (!session) {
    return res.status(404).json({
      success: false,
      error: 'Session not found'
    });
  }

  res.json({
    success: true,
    data: session
  });
}));

// 创建 SSH 会话
router.post('/sessions', asyncHandler(async (req: Request, res: Response) => {
  const { serverId } = req.body;
  console.log('[SSH API] Creating session for serverId:', serverId);
  console.log('[SSH API] Request body:', req.body);

  if (!serverId) {
    console.log('[SSH API] Missing serverId');
    return res.status(400).json({
      success: false,
      error: 'Missing required field: serverId'
    });
  }

  try {
    console.log('[SSH API] Calling sessionManager.createSession...');
    const session = await sshSessionManager.createSession(serverId);
    console.log('[SSH API] Session created:', session);

    // 暂时跳过实际的SSH连接，直接返回成功
    console.log('[SSH API] Skipping actual SSH connection for testing...');
    session.connected = true; // 标记为已连接

    res.status(201).json({
      success: true,
      data: session
    });
  } catch (error) {
    console.error('[SSH API] Error creating session:', error);
    res.status(500).json({
      success: false,
      error: (error as Error).message
    });
  }
}));

// 连接 SSH 会话
router.post('/sessions/:id/connect', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  try {
    await sshSessionManager.connectSession(id);
    res.json({
      success: true,
      message: 'Connected successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message
    });
  }
}));

// 断开 SSH 会话
router.post('/sessions/:id/disconnect', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  try {
    await sshSessionManager.disconnectSession(id);
    res.json({
      success: true,
      message: 'Disconnected successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message
    });
  }
}));

// 关闭 SSH 会话
router.delete('/sessions/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  try {
    await sshSessionManager.closeSession(id);
    res.json({
      success: true,
      message: 'Session closed successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message
    });
  }
}));

// 在会话中执行命令
router.post('/sessions/:id/command', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { command, timeout = 30000 } = req.body;

  if (!command) {
    return res.status(400).json({
      success: false,
      error: 'Missing required field: command'
    });
  }

  try {
    const session = sshSessionManager.getSession(id);
    if (!session) {
      return res.status(404).json({
        success: false,
        error: 'Session not found'
      });
    }

    // 模拟命令执行（用于测试）
    console.log('[SSH API] Mock executing command:', command);
    let mockOutput = '';
    let mockError = '';
    let exitCode = 0;

    const cmd = command.trim().toLowerCase();
    if (cmd === 'ls' || cmd.startsWith('ls ')) {
      mockOutput = 'Desktop\nDocuments\nDownloads\nPictures\nREADME.md';
    } else if (cmd === 'pwd') {
      mockOutput = '/home/bhp';
    } else if (cmd === 'whoami') {
      mockOutput = 'bhp';
    } else if (cmd === 'date') {
      mockOutput = new Date().toString();
    } else if (cmd === 'uptime') {
      mockOutput = ' 17:30:00 up 10 days,  3:45,  1 user,  load average: 0.50, 0.33, 0.25';
    } else if (cmd.startsWith('echo ')) {
      mockOutput = command.slice(5);
    } else if (cmd === 'help') {
      mockOutput = 'Available commands for demo: ls, pwd, whoami, date, uptime, echo, help, clear';
    } else if (cmd === 'clear') {
      mockOutput = '';
    } else {
      mockError = `Command not found: ${command}\nThis is a demo terminal. Type 'help' to see available commands.`;
      exitCode = 127;
    }

    const result = {
      success: exitCode === 0,
      stdout: mockOutput,
      stderr: mockError,
      exitCode,
      executedAt: new Date(),
      duration: 50
    };

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('[SSH API] Error executing command:', error);
    res.status(500).json({
      success: false,
      error: (error as Error).message
    });
  }
}));

// 上传文件
router.post('/sessions/:id/upload', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { localPath, remotePath } = req.body;

  if (!localPath || !remotePath) {
    return res.status(400).json({
      success: false,
      error: 'Missing required fields: localPath, remotePath'
    });
  }

  try {
    const result = await sshSessionManager.uploadFile(id, localPath, remotePath);
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message
    });
  }
}));

// 下载文件
router.post('/sessions/:id/download', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { remotePath, localPath } = req.body;

  if (!remotePath || !localPath) {
    return res.status(400).json({
      success: false,
      error: 'Missing required fields: remotePath, localPath'
    });
  }

  try {
    const result = await sshSessionManager.downloadFile(id, remotePath, localPath);
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message
    });
  }
}));

export const sshRouter = router;
