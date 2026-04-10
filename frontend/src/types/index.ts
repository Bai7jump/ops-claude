// 前端使用的类型定义（避免 zod 依赖问题）

// ============ 枚举定义 ============

// 诊断严重程度
export enum Severity {
  INFO = 'info',
  WARNING = 'warning',
  ERROR = 'error',
  CRITICAL = 'critical',
}

// 诊断状态
export enum DiagnosisStatus {
  PENDING = 'pending',
  ANALYZING = 'analyzing',
  CONFIRMED = 'confirmed',
  RESOLVED = 'resolved',
  FALSE_POSITIVE = 'false_positive',
  BLOCKED = 'blocked',
  CANCELLED = 'cancelled',
}

// 症状类别
export enum SymptomCategory {
  PERFORMANCE = 'performance',
  NETWORK = 'network',
  STORAGE = 'storage',
  SECURITY = 'security',
  APPLICATION = 'application',
  SYSTEM = 'system',
  DATABASE = 'database',
  CUSTOM = 'custom',
}

// 原因类别
export enum CauseCategory {
  CONFIGURATION = 'configuration',
  RESOURCE_EXHAUSTION = 'resource_exhaustion',
  SOFTWARE_BUG = 'software_bug',
  HARDWARE_FAILURE = 'hardware_failure',
  NETWORK_ISSUE = 'network_issue',
  USER_ERROR = 'user_error',
  EXTERNAL_DEPENDENCY = 'external_dependency',
  UNKNOWN = 'unknown',
}

// 解决方案状态
export enum SolutionStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  FAILED = 'failed',
  SKIPPED = 'skipped',
}

// 验证状态
export enum ValidationStatus {
  NOT_STARTED = 'not_started',
  IN_PROGRESS = 'in_progress',
  PASSED = 'passed',
  FAILED = 'failed',
  SKIPPED = 'skipped',
}

// ============ 基础类型 ============

export interface ServerConfig {
  id: string;
  name: string;
  host: string;
  port: number;
  username: string;
  password?: string;
  privateKeyPath?: string;
  passphrase?: string;
  tags?: string[];
  group?: string;
}

export interface SSHSession {
  id: string;
  serverId: string;
  connected: boolean;
  connectedAt: Date;
  lastActivityAt: Date;
}

export interface CommandResult {
  success: boolean;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  executedAt: Date;
  duration: number;
}

// ============ 诊断相关类型 ============

export interface Symptom {
  id: string;
  name: string;
  description: string;
  severity: Severity;
  category: SymptomCategory;
  observable: boolean;
  detectedAt: number;
  source?: string;
  metadata?: Record<string, unknown>;
}

export interface PossibleCause {
  id: string;
  name: string;
  description: string;
  category: CauseCategory;
  probability: number;
  relatedSymptoms: string[];
  validationSteps?: ValidationStep[];
  solutions?: string[];
  evidence?: Evidence[];
}

export interface ValidationStep {
  id: string;
  description: string;
  command?: string;
  expectedResult?: string;
  status: ValidationStatus;
  executedAt?: number;
  actualResult?: string;
}

export interface Evidence {
  id: string;
  type: 'log' | 'metric' | 'command_output' | 'user_report' | 'custom';
  description: string;
  data: unknown;
  timestamp: number;
  source?: string;
}

export interface Solution {
  id: string;
  name: string;
  description: string;
  steps: SolutionStep[];
  estimatedTime?: number;
  riskLevel: 'low' | 'medium' | 'high';
  rollbackSteps?: SolutionStep[];
  references?: string[];
  prerequisites?: string[];
  status?: SolutionStatus;
  executedAt?: number;
}

export interface SolutionStep {
  id: string;
  description: string;
  command?: string;
  expectConfirmation?: boolean;
  timeout?: number;
}

export interface Diagnosis {
  id: string;
  status: DiagnosisStatus;
  target: string;
  symptoms: Symptom[];
  possibleCauses: PossibleCause[];
  confirmedCause?: PossibleCause;
  solution?: Solution;
  createdAt: number;
  updatedAt: number;
  startedAt?: number;
  completedAt?: number;
  confidence: number;
  history?: DiagnosisHistoryItem[];
  metadata?: Record<string, unknown>;
}

export interface DiagnosisHistoryItem {
  timestamp: number;
  status: DiagnosisStatus;
  message: string;
  actor?: string;
}
