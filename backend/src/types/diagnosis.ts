/**
 * 智能诊断系统核心类型定义
 */

// ============ 枚举定义 ============

// 诊断严重程度
export enum Severity {
  INFO = 'info',
  WARNING = 'warning',
  ERROR = 'error',
  CRITICAL = 'critical',
}

export type DiagnosisSeverity = Severity;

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

// ============ 核心类型定义 ============

// 症状类型
export interface Symptom {
  id: string;
  name: string;
  description: string;
  severity: Severity;
  category: SymptomCategory;
  observable: boolean; // 是否可直接观察到
  detectedAt: number; // 检测到的时间戳
  source?: string; // 症状来源（如日志文件、监控指标等）
  metadata?: Record<string, unknown>;
}

// 可能的原因
export interface PossibleCause {
  id: string;
  name: string;
  description: string;
  category: CauseCategory;
  probability: number; // 0-1 的概率
  relatedSymptoms: string[]; // 相关症状 ID 列表
  validationSteps?: ValidationStep[]; // 验证步骤
  solutions?: string[]; // 可能的解决方案 ID
  evidence?: Evidence[]; // 支持该原因的证据
}

// 验证步骤
export interface ValidationStep {
  id: string;
  description: string;
  command?: string; // 执行的命令
  expectedResult?: string; // 预期结果
  status: ValidationStatus;
  executedAt?: number;
  actualResult?: string;
}

// 证据
export interface Evidence {
  id: string;
  type: 'log' | 'metric' | 'command_output' | 'user_report' | 'custom';
  description: string;
  data: unknown;
  timestamp: number;
  source?: string;
}

// 解决方案
export interface Solution {
  id: string;
  name: string;
  description: string;
  steps: SolutionStep[];
  estimatedTime?: number; // 预估耗时（分钟）
  riskLevel: 'low' | 'medium' | 'high';
  rollbackSteps?: SolutionStep[];
  references?: string[];
  prerequisites?: string[]; // 前置条件
  status?: SolutionStatus;
  executedAt?: number;
}

// 解决方案步骤
export interface SolutionStep {
  id: string;
  description: string;
  command?: string; // 要执行的命令
  expectConfirmation?: boolean; // 是否需要用户确认
  timeout?: number; // 超时时间（秒）
}

// 诊断结果
export interface Diagnosis {
  id: string;
  status: DiagnosisStatus;
  target: string; // 诊断目标（服务器/服务标识）
  symptoms: Symptom[];
  possibleCauses: PossibleCause[];
  confirmedCause?: PossibleCause;
  solution?: Solution;
  createdAt: number;
  updatedAt: number;
  startedAt?: number;
  completedAt?: number;
  confidence: number; // 0-1 的置信度
  history?: DiagnosisHistoryItem[]; // 诊断历史记录
  metadata?: Record<string, unknown>;
}

// 诊断历史记录
export interface DiagnosisHistoryItem {
  timestamp: number;
  status: DiagnosisStatus;
  message: string;
  actor?: string; // 操作者（系统或用户）
}

// 诊断规则
export interface DiagnosisRule {
  id: string;
  name: string;
  description: string;
  conditions: RuleCondition[];
  conditionOperator: 'AND' | 'OR'; // 条件组合逻辑
  action: RuleAction;
  priority: number; // 数字越小优先级越高
  enabled: boolean;
  version?: string;
  createdAt?: number;
  updatedAt?: number;
}

// 规则条件
export interface RuleCondition {
  id: string;
  type: 'symptom_present' | 'metric_threshold' | 'log_pattern' | 'custom' | 'command_output';
  params: RuleConditionParams;
}

// 规则条件参数
export interface RuleConditionParams {
  // symptom_present 参数
  symptomId?: string;
  symptomName?: string;
  severity?: Severity;

  // metric_threshold 参数
  metricName?: string;
  operator?: 'gt' | 'gte' | 'lt' | 'lte' | 'eq' | 'neq';
  threshold?: number;
  duration?: number; // 持续时间（秒）

  // log_pattern 参数
  logSource?: string;
  pattern?: string; // 正则表达式
  timeRange?: number; // 时间范围（秒）

  // command_output 参数
  command?: string;
  expectedPattern?: string;

  // custom 参数
  customType?: string;
  [key: string]: unknown;
}

// 规则动作
export interface RuleAction {
  type: 'add_cause' | 'set_severity' | 'suggest_solution' | 'trigger_workflow' | 'add_symptom';
  params: RuleActionParams;
}

// 规则动作参数
export interface RuleActionParams {
  // add_cause 参数
  causeId?: string;
  causeName?: string;
  causeDescription?: string;
  probability?: number;

  // set_severity 参数
  severity?: Severity;

  // suggest_solution 参数
  solutionId?: string;

  // trigger_workflow 参数
  workflowId?: string;
  workflowParams?: Record<string, unknown>;

  // add_symptom 参数
  symptomName?: string;
  symptomDescription?: string;
  symptomSeverity?: Severity;

  [key: string]: unknown;
}

// 指标数据
export interface MetricData {
  name: string;
  value: number;
  unit?: string;
  timestamp: number;
  labels?: Record<string, string>;
  source?: string;
}

// 日志条目
export interface LogEntry {
  timestamp: number;
  level: 'debug' | 'info' | 'warn' | 'error' | 'fatal';
  message: string;
  source?: string;
  host?: string;
  service?: string;
  metadata?: Record<string, unknown>;
}

// 诊断上下文
export interface DiagnosisContext {
  target: string; // 目标服务器/服务标识
  metrics: MetricData[];
  logs: LogEntry[];
  symptoms: Symptom[];
  environment?: EnvironmentInfo;
  configuration?: Record<string, unknown>;
  previousDiagnoses?: Diagnosis[];
}

// 环境信息
export interface EnvironmentInfo {
  os?: string;
  osVersion?: string;
  hostname?: string;
  kernelVersion?: string;
  architecture?: string;
  timezone?: string;
  tags?: string[];
  [key: string]: unknown;
}

// 诊断会话
export interface DiagnosisSession {
  id: string;
  target: string;
  diagnosis?: Diagnosis;
  status: 'idle' | 'collecting' | 'analyzing' | 'awaiting_input' | 'completed';
  startTime: number;
  endTime?: number;
  context: DiagnosisContext;
  currentStep?: string;
  availableActions?: SessionAction[];
}

// 会话动作
export interface SessionAction {
  id: string;
  type: 'validate_cause' | 'apply_solution' | 'add_symptom' | 'dismiss' | 'request_more_info' | 'custom';
  label: string;
  description?: string;
  params?: Record<string, unknown>;
  enabled: boolean;
}

// 诊断报告
export interface DiagnosisReport {
  id: string;
  diagnosisId: string;
  generatedAt: number;
  summary: string;
  target: string;
  status: DiagnosisStatus;
  symptoms: Symptom[];
  rootCause?: PossibleCause;
  solution?: Solution;
  timeline: TimelineEvent[];
  recommendations?: string[];
  nextSteps?: string[];
}

// 时间线事件
export interface TimelineEvent {
  timestamp: number;
  type: 'symptom_detected' | 'analysis_started' | 'cause_identified' | 'validation_started' | 'solution_applied' | 'resolved' | 'error';
  description: string;
  details?: Record<string, unknown>;
}

// ============ API 请求类型 ============

export interface DiagnosisRequest {
  serverId: string;
  symptoms?: Symptom[];
  metrics?: MetricData[];
  logs?: LogEntry[];
  config?: {
    maxCauses?: number;
    minConfidence?: number;
    autoAnalyze?: boolean;
  };
}

// 扩展 Diagnosis 接口以包含 serverId
declare module './diagnosis' {
  interface Diagnosis {
    serverId?: string;
  }
}
