import { Router, Request, Response } from 'express';
import { diagnosisEngine } from '../services/diagnosis';
import { asyncHandler } from '../middleware/error';
import { DiagnosisRequest, DiagnosisSeverity } from '../../types/diagnosis';

const router = Router();

// 执行诊断
router.post('/', asyncHandler(async (req: Request, res: Response) => {
  const request: DiagnosisRequest = req.body;

  if (!request.serverId) {
    return res.status(400).json({
      success: false,
      error: 'Missing required field: serverId'
    });
  }

  try {
    const result = await diagnosisEngine.diagnose(request);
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

// 获取诊断历史
router.get('/history', asyncHandler(async (req: Request, res: Response) => {
  const limit = parseInt(req.query.limit as string) || 50;
  const serverId = req.query.serverId as string;
  const severity = req.query.severity as DiagnosisSeverity;

  let history = diagnosisEngine.getHistory(limit);

  if (serverId) {
    history = history.filter(h => h.serverId === serverId);
  }

  if (severity) {
    history = history.filter(h => h.severity === severity);
  }

  res.json({
    success: true,
    data: history
  });
}));

// 获取诊断统计
router.get('/stats', asyncHandler(async (req: Request, res: Response) => {
  const stats = diagnosisEngine.getStats();
  res.json({
    success: true,
    data: stats
  });
}));

// 根据 ID 获取诊断结果
router.get('/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const result = diagnosisEngine.getDiagnosis(id);

  if (!result) {
    return res.status(404).json({
      success: false,
      error: 'Diagnosis not found'
    });
  }

  res.json({
    success: true,
    data: result
  });
}));

// 获取建议的修复方案
router.get('/:id/suggestions', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  try {
    const suggestions = await diagnosisEngine.getSuggestions(id);
    res.json({
      success: true,
      data: suggestions
    });
  } catch (error) {
    res.status(404).json({
      success: false,
      error: (error as Error).message
    });
  }
}));

// 执行修复
router.post('/:id/repair', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { suggestionId } = req.body;

  try {
    const result = await diagnosisEngine.executeRepair(id, suggestionId);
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

// 取消诊断
router.post('/:id/cancel', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  try {
    const success = diagnosisEngine.cancelDiagnosis(id);
    res.json({
      success,
      message: success ? 'Diagnosis cancelled' : 'Diagnosis not found or already completed'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message
    });
  }
}));

export const diagnoseRouter = router;
