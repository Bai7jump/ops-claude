/**
 * 通用部署引擎类型定义
 */

// 部署插件类型
export enum DeployPluginType {
  DOCKER = 'docker',
  KUBERNETES = 'kubernetes',
  ANSIBLE = 'ansible',
  TERRAFORM = 'terraform',
  SHELL = 'shell',
  CUSTOM = 'custom',
}

// 部署状态
export enum DeployStatus {
  IDLE = 'idle',
  PREPARING = 'preparing',
  DEPLOYING = 'deploying',
  VERIFYING = 'verifying',
  COMPLETED = 'completed',
  FAILED = 'failed',
  ROLLING_BACK = 'rolling_back',
  ROLLED_BACK = 'rolled_back',
}

// 部署步骤状态
export enum DeployStepStatus {
  PENDING = 'pending',
  RUNNING = 'running',
  COMPLETED = 'completed',
  FAILED = 'failed',
  SKIPPED = 'skipped',
}

// 部署插件接口
export interface DeployPlugin {
  id: string;
  type: DeployPluginType;
  name: string;
  description: string;
  version: string;

  // 检查环境是否满足部署条件
  checkEnvironment(serverId: string): Promise<EnvironmentCheckResult>;

  // 生成部署配置
  generateConfig(options: DeployOptions): Promise<DeployConfig>;

  // 执行部署
  deploy(config: DeployConfig, serverId: string): Promise<DeployResult>;

  // 验证部署
  verify(deployId: string, serverId: string): Promise<VerifyResult>;

  // 回滚部署
  rollback(deployId: string, serverId: string): Promise<RollbackResult>;

  // 获取部署状态
  getStatus(deployId: string, serverId: string): Promise<DeployStatusInfo>;

  // 获取可用模板
  getTemplates(): Promise<DeployTemplate[]>;
}

// 环境检查结果
export interface EnvironmentCheckResult {
  success: boolean;
  message: string;
  requirements: EnvironmentRequirement[];
}

// 环境要求
export interface EnvironmentRequirement {
  name: string;
  checked: boolean;
  passed: boolean;
  message?: string;
  requiredVersion?: string;
  currentVersion?: string;
}

// 部署选项
export interface DeployOptions {
  pluginType: DeployPluginType;
  templateId?: string;
  serviceName: string;
  version?: string;
  environment?: string;

  // 服务配置
  image?: string;
  ports?: PortMapping[];
  envVars?: Record<string, string>;
  volumes?: VolumeMapping[];
  resources?: ResourceLimits;
  replicas?: number;

  // 自定义配置
  customConfig?: Record<string, unknown>;

  // 部署策略
  strategy?: DeployStrategy;
  healthCheck?: HealthCheckConfig;
}

// 端口映射
export interface PortMapping {
  hostPort: number;
  containerPort: number;
  protocol?: 'tcp' | 'udp';
  name?: string;
}

// 卷映射
export interface VolumeMapping {
  hostPath: string;
  containerPath: string;
  readOnly?: boolean;
  name?: string;
}

// 资源限制
export interface ResourceLimits {
  cpu?: string;
  memory?: string;
  disk?: string;
}

// 部署策略
export interface DeployStrategy {
  type: 'rolling' | 'recreate' | 'blue_green' | 'canary';
  maxUnavailable?: number | string;
  maxSurge?: number | string;
  timeoutSeconds?: number;
}

// 健康检查配置
export interface HealthCheckConfig {
  type: 'http' | 'tcp' | 'command';
  path?: string;
  port?: number;
  command?: string[];
  initialDelaySeconds?: number;
  periodSeconds?: number;
  timeoutSeconds?: number;
  successThreshold?: number;
  failureThreshold?: number;
}

// 部署配置
export interface DeployConfig {
  id: string;
  pluginId: string;
  pluginType: DeployPluginType;
  options: DeployOptions;
  generatedAt: number;
  configFiles: ConfigFile[];
}

// 配置文件
export interface ConfigFile {
  path: string;
  content: string;
  format: 'yaml' | 'json' | 'sh' | 'text';
}

// 部署结果
export interface DeployResult {
  success: boolean;
  deployId: string;
  status: DeployStatus;
  message: string;
  startedAt: number;
  completedAt?: number;
  duration?: number;
  output?: string;
  artifacts?: DeployArtifact[];
  steps?: DeployStepResult[];
}

// 部署步骤结果
export interface DeployStepResult {
  id: string;
  name: string;
  status: DeployStepStatus;
  startedAt?: number;
  completedAt?: number;
  output?: string;
  error?: string;
}

// 部署产物
export interface DeployArtifact {
  id: string;
  name: string;
  type: string;
  url?: string;
  content?: string;
}

// 验证结果
export interface VerifyResult {
  success: boolean;
  deployId: string;
  message: string;
  checks: VerificationCheck[];
  verifiedAt: number;
}

// 验证检查项
export interface VerificationCheck {
  name: string;
  passed: boolean;
  message?: string;
  details?: Record<string, unknown>;
}

// 回滚结果
export interface RollbackResult {
  success: boolean;
  deployId: string;
  message: string;
  startedAt: number;
  completedAt?: number;
  previousVersion?: string;
}

// 部署状态信息
export interface DeployStatusInfo {
  deployId: string;
  status: DeployStatus;
  message?: string;
  currentStep?: string;
  progress?: number; // 0-100
  startedAt?: number;
  updatedAt: number;
}

// 部署模板
export interface DeployTemplate {
  id: string;
  name: string;
  description: string;
  pluginType: DeployPluginType;
  category: string;
  tags: string[];

  // 默认配置
  defaultOptions: Partial<DeployOptions>;

  // 配置示例
  exampleConfig?: Record<string, string>;

  // 变量说明
  variables?: TemplateVariable[];

  // 适用场景
  useCases?: string[];
}

// 模板变量
export interface TemplateVariable {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'select';
  description: string;
  default?: unknown;
  required: boolean;
  options?: string[]; // for select type
  validation?: {
    pattern?: string;
    min?: number;
    max?: number;
  };
}

// 部署历史记录
export interface DeployHistory {
  id: string;
  serverId: string;
  pluginType: DeployPluginType;
  serviceName: string;
  status: DeployStatus;
  startedAt: number;
  completedAt?: number;
  duration?: number;
  config?: DeployConfig;
  result?: DeployResult;
  error?: string;
}
