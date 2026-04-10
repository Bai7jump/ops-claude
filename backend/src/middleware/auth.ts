import { Request, Response, NextFunction } from 'express';

// 简单的 API Key 认证中间件
const API_KEY_HEADER = 'x-api-key';
const VALID_API_KEY = process.env.OPS_CLAUDE_API_KEY || 'dev-key-change-in-production';

export interface AuthRequest extends Request {
  apiKey?: string;
}

export const authMiddleware = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  // 在开发环境中，如果没有设置 API key，可以跳过认证
  if (process.env.NODE_ENV === 'development' && !process.env.OPS_CLAUDE_API_KEY) {
    req.apiKey = 'dev-mode';
    return next();
  }

  const apiKey = req.headers[API_KEY_HEADER] as string;

  if (!apiKey) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Missing API key in request headers'
    });
  }

  if (apiKey !== VALID_API_KEY) {
    return res.status(403).json({
      error: 'Forbidden',
      message: 'Invalid API key'
    });
  }

  req.apiKey = apiKey;
  next();
};

// 可选的认证中间件（用于公开端点）
export const optionalAuthMiddleware = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const apiKey = req.headers[API_KEY_HEADER] as string;
  req.apiKey = apiKey;
  next();
};

// 速率限制中间件（简单实现）
const requestCounts = new Map<string, { count: number; windowStart: number }>();
const RATE_LIMIT_WINDOW = 60000; // 1 分钟
const RATE_LIMIT_MAX = 100; // 最多 100 个请求

export const rateLimitMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const clientIp = req.ip || 'unknown';
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW;

  let clientData = requestCounts.get(clientIp);

  if (!clientData || clientData.windowStart < windowStart) {
    clientData = { count: 1, windowStart: now };
  } else {
    clientData.count++;
  }

  requestCounts.set(clientIp, clientData);

  if (clientData.count > RATE_LIMIT_MAX) {
    return res.status(429).json({
      error: 'Too Many Requests',
      message: 'Rate limit exceeded. Please try again later.'
    });
  }

  res.setHeader('X-RateLimit-Limit', RATE_LIMIT_MAX.toString());
  res.setHeader('X-RateLimit-Remaining', (RATE_LIMIT_MAX - clientData.count).toString());

  next();
};

// 清理过期的速率限制数据（每 5 分钟）
setInterval(() => {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW;
  for (const [ip, data] of requestCounts) {
    if (data.windowStart < windowStart) {
      requestCounts.delete(ip);
    }
  }
}, 5 * 60 * 1000);
