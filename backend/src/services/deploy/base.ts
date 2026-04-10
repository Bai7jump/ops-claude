/**
 * 部署插件基类
 * 所有部署插件都应该继承此类
 */

import {
  DeployPlugin,
  DeployPluginType,
  EnvironmentCheckResult,
  DeployOptions,
  DeployConfig,
  DeployResult,
  VerifyResult,
  RollbackResult,
  DeployStatusInfo,
  DeployTemplate,
} from '../../../types/deploy';

export abstract class BaseDeployPlugin implements DeployPlugin {
  abstract id: string;
  abstract type: DeployPluginType;
  abstract name: string;
  abstract description: string;
  abstract version: string;

  /**
   * 检查环境是否满足部署条件
   */
  abstract checkEnvironment(serverId: string): Promise<EnvironmentCheckResult>;

  /**
   * 生成部署配置
   */
  abstract generateConfig(options: DeployOptions): Promise<DeployConfig>;

  /**
   * 执行部署
   */
  abstract deploy(config: DeployConfig, serverId: string): Promise<DeployResult>;

  /**
   * 验证部署
   */
  abstract verify(deployId: string, serverId: string): Promise<VerifyResult>;

  /**
   * 回滚部署
   */
  abstract rollback(deployId: string, serverId: string): Promise<RollbackResult>;

  /**
   * 获取部署状态
   */
  abstract getStatus(deployId: string, serverId: string): Promise<DeployStatusInfo>;

  /**
   * 获取可用模板
   */
  abstract getTemplates(): Promise<DeployTemplate[]>;

  /**
   * 生成唯一的部署 ID
   */
  protected generateDeployId(): string {
    return `deploy_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 生成配置 ID
   */
  protected generateConfigId(): string {
    return `config_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
