import { Router, Request, Response } from 'express';
import { monitorService } from '../services/monitor';
import { asyncHandler } from '../middleware/error';

const router = Router();

// 获取系统指标
router.get('/metrics', asyncHandler(async (req: Request, res: Response) => {
  const limit = parseInt(req.query.limit as string) || 100;
  const metrics = monitorService.getMetrics(limit);
  res.json({
    success: true,
    data: metrics
  });
}));

// 获取最新系统指标
router.get('/metrics/latest', asyncHandler(async (req: Request, res: Response) => {
  const metrics = monitorService.getLatestMetrics();
  res.json({
    success: true,
    data: metrics
  });
}));

// 手动触发指标收集
router.post('/metrics/collect', asyncHandler(async (req: Request, res: Response) => {
  const metrics = await monitorService.collectMetrics();
  res.json({
    success: true,
    data: metrics
  });
}));

// 启动指标收集
router.post('/metrics/start', asyncHandler(async (req: Request, res: Response) => {
  const interval = parseInt(req.query.interval as string) || 5000;
  monitorService.startCollection(interval);
  res.json({
    success: true,
    message: 'Metrics collection started',
    data: { interval }
  });
}));

// 停止指标收集
router.post('/metrics/stop', asyncHandler(async (req: Request, res: Response) => {
  monitorService.stopCollection();
  res.json({
    success: true,
    message: 'Metrics collection stopped'
  });
}));

// 获取日志
router.get('/logs', asyncHandler(async (req: Request, res: Response) => {
  const limit = parseInt(req.query.limit as string) || 100;
  const level = req.query.level as any;
  const source = req.query.source as string;
  const logs = monitorService.getLogs(limit, level, source);
  res.json({
    success: true,
    data: logs
  });
}));

// 添加日志
router.post('/logs', asyncHandler(async (req: Request, res: Response) => {
  const { level, source, message, metadata } = req.body;

  if (!level || !source || !message) {
    return res.status(400).json({
      success: false,
      error: 'Missing required fields: level, source, message'
    });
  }

  monitorService.log(level, source, message, metadata);
  res.status(201).json({
    success: true,
    message: 'Log added'
  });
}));

// 获取告警
router.get('/alerts', asyncHandler(async (req: Request, res: Response) => {
  const limit = parseInt(req.query.limit as string) || 100;
  const onlyUnresolved = req.query.onlyUnresolved === 'true';
  const level = req.query.level as any;
  const alerts = monitorService.getAlerts(limit, onlyUnresolved, level);
  res.json({
    success: true,
    data: alerts
  });
}));

// 解决告警
router.post('/alerts/:id/resolve', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const alert = monitorService.resolveAlert(id);

  if (!alert) {
    return res.status(404).json({
      success: false,
      error: 'Alert not found'
    });
  }

  res.json({
    success: true,
    data: alert
  });
}));

export const monitorRouter = router;
