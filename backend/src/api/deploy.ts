import { Router, Request, Response } from 'express';
import { asyncHandler } from '../middleware/error';
import { DeployService } from '../services/deploy/service';
import { DeployOptions } from '../../types/deploy';

const router = Router();
const deployService = DeployService.getInstance();

// 获取所有可用的部署插件
router.get('/plugins', asyncHandler(async (req: Request, res: Response) => {
  const plugins = deployService.engine.getAvailablePlugins();
  res.json({
    success: true,
    data: plugins.map(p => ({
      id: p.id,
      type: p.type,
      name: p.name,
      version: p.version,
      description: p.description,
      status: 'available'
    }))
  });
}));

// 获取插件详情
router.get('/plugins/:pluginId', asyncHandler(async (req: Request, res: Response) => {
  const { pluginId } = req.params;
  const plugin = deployService.engine.getPlugin(pluginId);

  if (!plugin) {
    return res.status(404).json({
      success: false,
      error: `Plugin ${pluginId} not found`
    });
  }

  res.json({
    success: true,
    data: {
      id: plugin.id,
      type: plugin.type,
      name: plugin.name,
      version: plugin.version,
      description: plugin.description,
      supportedActions: ['checkEnvironment', 'generateConfig', 'deploy', 'verify', 'rollback', 'getStatus', 'getTemplates']
    }
  });
}));

// 获取插件模板
router.get('/plugins/:pluginId/templates', asyncHandler(async (req: Request, res: Response) => {
  const { pluginId } = req.params;

  try {
    const templates = await deployService.engine.getTemplates(pluginId);
    res.json({
      success: true,
      data: templates
    });
  } catch (error) {
    res.status(404).json({
      success: false,
      error: (error as Error).message
    });
  }
}));

// 获取所有模板
router.get('/templates', asyncHandler(async (req: Request, res: Response) => {
  try {
    const templates = await deployService.engine.getTemplates();
    res.json({
      success: true,
      data: templates
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message
    });
  }
}));

// 检查环境
router.post('/plugins/:pluginId/check-environment', asyncHandler(async (req: Request, res: Response) => {
  const { pluginId } = req.params;
  const { serverId } = req.body;

  if (!serverId) {
    return res.status(400).json({
      success: false,
      error: 'Missing required field: serverId'
    });
  }

  try {
    const result = await deployService.engine.checkEnvironment(pluginId, serverId);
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

// 生成部署配置
router.post('/plugins/:pluginId/generate-config', asyncHandler(async (req: Request, res: Response) => {
  const { pluginId } = req.params;
  const options = req.body as DeployOptions;

  try {
    const config = await deployService.engine.generateConfig(pluginId, options);
    res.json({
      success: true,
      data: config
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message
    });
  }
}));

// 执行部署
router.post('/plugins/:pluginId/deploy', asyncHandler(async (req: Request, res: Response) => {
  const { pluginId } = req.params;
  const { config, serverId } = req.body;

  if (!config || !serverId) {
    return res.status(400).json({
      success: false,
      error: 'Missing required fields: config, serverId'
    });
  }

  try {
    const result = await deployService.engine.deploy(pluginId, config, serverId);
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

// 验证部署
router.post('/plugins/:pluginId/verify', asyncHandler(async (req: Request, res: Response) => {
  const { pluginId } = req.params;
  const { deployId, serverId } = req.body;

  if (!deployId || !serverId) {
    return res.status(400).json({
      success: false,
      error: 'Missing required fields: deployId, serverId'
    });
  }

  try {
    const result = await deployService.engine.verify(pluginId, deployId, serverId);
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

// 回滚部署
router.post('/plugins/:pluginId/rollback', asyncHandler(async (req: Request, res: Response) => {
  const { pluginId } = req.params;
  const { deployId, serverId } = req.body;

  if (!deployId || !serverId) {
    return res.status(400).json({
      success: false,
      error: 'Missing required fields: deployId, serverId'
    });
  }

  try {
    const result = await deployService.engine.rollback(pluginId, deployId, serverId);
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

// 获取部署状态
router.post('/plugins/:pluginId/status', asyncHandler(async (req: Request, res: Response) => {
  const { pluginId } = req.params;
  const { deployId, serverId } = req.body;

  if (!deployId || !serverId) {
    return res.status(400).json({
      success: false,
      error: 'Missing required fields: deployId, serverId'
    });
  }

  try {
    const result = await deployService.engine.getStatus(pluginId, deployId, serverId);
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

export const deployRouter = router;
