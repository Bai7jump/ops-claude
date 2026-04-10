/**
 * 排障工作流类型定义
 */

import { z } from 'zod';

// 工作流状态
export enum WorkflowStatus {
  IDLE = 'idle',
  RUNNING = 'running',
  PAUSED = 'paused',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
}

// 步骤状态
export enum StepStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  FAILED = 'failed',
  SKIPPED = 'skipped',
}

// 步骤类型
export enum StepType {
  MANUAL = 'manual',        // 人工操作步骤
  AUTO = 'auto',            // 自动执行步骤
  CONDITION = 'condition',  // 条件判断步骤
  PARALLEL = 'parallel',    // 并行执行步骤
  SUB_WORKFLOW = 'sub_workflow', // 子工作流
}

// 步骤执行结果
export interface StepResult {
  stepId: string;
  status: StepStatus;
  output?: string;
  error?: string;
  startTime?: number;
  endTime?: number;
  artifacts?: Record<string, unknown>;
}

// 工作流步骤
export interface WorkflowStep {
  id: string;
  name: string;
  description: string;
  type: StepType;
  status: StepStatus;

  // 执行逻辑
  action?: string; // 自动执行的动作标识
  script?: string; // 执行脚本
  manualInstructions?: string; // 人工操作说明

  // 条件控制
  condition?: string; // 条件表达式
  onSuccess?: string; // 成功后跳转的步骤 ID
  onFailure?: string; // 失败后跳转的步骤 ID

  // 超时和重试
  timeout?: number; // 超时时间（秒）
  retryCount?: number; // 最大重试次数
  retryDelay?: number; // 重试延迟（秒）

  // 依赖关系
  dependsOn?: string[]; // 依赖的步骤 ID 列表

  // 子步骤/并行步骤
  subSteps?: string[]; // 子步骤 ID 列表（用于 PARALLEL 或 SUB_WORKFLOW）
}

// 工作流定义
export interface WorkflowDefinition {
  id: string;
  name: string;
  description: string;
  version: string;
  category: string; // 工作流分类，如 "network", "database", "application"
  tags: string[];

  steps: WorkflowStep[];
  entryStepId: string; // 入口步骤 ID

  // 变量定义
  variables?: Record<string, WorkflowVariable>;

  // 输出定义
  outputs?: Record<string, string>;

  // 元数据
  author?: string;
  createdAt?: number;
  updatedAt?: number;
}

// 工作流变量
export interface WorkflowVariable {
  type: 'string' | 'number' | 'boolean' | 'object' | 'array';
  default?: unknown;
  description?: string;
  required?: boolean;
  enum?: string[]; // 可选值列表
}

// 工作流实例
export interface WorkflowInstance {
  id: string;
  definitionId: string;
  definitionVersion: string;

  status: WorkflowStatus;
  currentStepId?: string;

  // 输入参数
  inputs: Record<string, unknown>;

  // 变量状态
  variables: Record<string, unknown>;

  // 步骤执行历史
  stepResults: StepResult[];

  // 执行历史
  startTime?: number;
  endTime?: number;
  lastUpdated?: number;

  // 错误信息
  error?: string;

  // 触发来源
  triggeredBy?: string;
  triggerType?: 'manual' | 'automatic' | 'scheduled' | 'alert';
}

// 工作流执行上下文
export interface WorkflowContext {
  instance: WorkflowInstance;
  definition: WorkflowDefinition;
  logger: WorkflowLogger;
  secrets?: Record<string, string>;
}

// 工作流日志接口
export interface WorkflowLogger {
  debug(message: string, meta?: Record<string, unknown>): void;
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, meta?: Record<string, unknown>): void;
}

// 常用工作流模板分类
export const WorkflowCategories = {
  NETWORK: 'network',
  DATABASE: 'database',
  APPLICATION: 'application',
  INFRASTRUCTURE: 'infrastructure',
  SECURITY: 'security',
  DEPLOYMENT: 'deployment',
} as const;

// Zod schemas
export const WorkflowStepSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  type: z.nativeEnum(StepType),
  status: z.nativeEnum(StepStatus),
  action: z.string().optional(),
  manualInstructions: z.string().optional(),
  condition: z.string().optional(),
  timeout: z.number().optional(),
  retryCount: z.number().optional(),
  dependsOn: z.array(z.string()).optional(),
});

export const WorkflowDefinitionSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  version: z.string(),
  category: z.string(),
  tags: z.array(z.string()),
  steps: z.array(WorkflowStepSchema),
  entryStepId: z.string(),
});
