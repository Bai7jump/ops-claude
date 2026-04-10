/**
 * 通用部署引擎
 * 插件化架构，支持多种部署方式
 */

import {
  DeployPlugin,
  DeployOptions,
  DeployConfig,
  DeployResult,
  VerifyResult,
  RollbackResult,
  DeployStatusInfo,
  DeployTemplate,
  EnvironmentCheckResult,
  DeployPluginType,
} from '../../../types/deploy';

export class DeployEngine {
  private plugins: Map<string, DeployPlugin> = new Map();

  constructor() {}

  /**
   * 注册部署插件
   */
  registerPlugin(plugin: DeployPlugin): void {
    this.plugins.set(plugin.id, plugin);
    console.log(`Registered deploy plugin: ${plugin.name} (${plugin.type})`);
  }

  /**
   * 获取可用插件列表
   */
  getAvailablePlugins(): DeployPlugin[] {
    return Array.from(this.plugins.values());
  }

  /**
   * 获取特定类型的插件
   */
  getPluginsByType(type: DeployPluginType): DeployPlugin[] {
    return Array.from(this.plugins.values()).filter(p => p.type === type);
  }

  /**
   * 获取插件
   */
  getPlugin(pluginId: string): DeployPlugin | undefined {
    return this.plugins.get(pluginId);
  }

  /**
   * 检查目标服务器环境
   */
  async checkEnvironment(pluginId: string, serverId: string): Promise<EnvironmentCheckResult> {
    const plugin = this.getPlugin(pluginId);
    if (!plugin) {
      throw new Error(`Plugin ${pluginId} not found`);
    }
    return plugin.checkEnvironment(serverId);
  }

  /**
   * 生成部署配置
   */
  async generateConfig(pluginId: string, options: DeployOptions): Promise<DeployConfig> {
    const plugin = this.getPlugin(pluginId);
    if (!plugin) {
      throw new Error(`Plugin ${pluginId} not found`);
    }
    return plugin.generateConfig(options);
  }

  /**
   * 执行部署
   */
  async deploy(pluginId: string, config: DeployConfig, serverId: string): Promise<DeployResult> {
    const plugin = this.getPlugin(pluginId);
    if (!plugin) {
      throw new Error(`Plugin ${pluginId} not found`);
    }
    return plugin.deploy(config, serverId);
  }

  /**
   * 验证部署
   */
  async verify(pluginId: string, deployId: string, serverId: string): Promise<VerifyResult> {
    const plugin = this.getPlugin(pluginId);
    if (!plugin) {
      throw new Error(`Plugin ${pluginId} not found`);
    }
    return plugin.verify(deployId, serverId);
  }

  /**
   * 回滚部署
   */
  async rollback(pluginId: string, deployId: string, serverId: string): Promise<RollbackResult> {
    const plugin = this.getPlugin(pluginId);
    if (!plugin) {
      throw new Error(`Plugin ${pluginId} not found`);
    }
    return plugin.rollback(deployId, serverId);
  }

  /**
   * 获取部署状态
   */
  async getStatus(pluginId: string, deployId: string, serverId: string): Promise<DeployStatusInfo> {
    const plugin = this.getPlugin(pluginId);
    if (!plugin) {
      throw new Error(`Plugin ${pluginId} not found`);
    }
    return plugin.getStatus(deployId, serverId);
  }

  /**
   * 获取部署模板
   */
  async getTemplates(pluginId?: string): Promise<DeployTemplate[]> {
    if (pluginId) {
      const plugin = this.getPlugin(pluginId);
      if (!plugin) {
        throw new Error(`Plugin ${pluginId} not found`);
      }
      return plugin.getTemplates();
    }

    // 获取所有插件的模板
    const allTemplates: DeployTemplate[] = [];
    for (const plugin of this.plugins.values()) {
      const templates = await plugin.getTemplates();
      allTemplates.push(...templates);
    }
    return allTemplates;
  }

  /**
   * 通过模板 ID 查找模板
   */
  async findTemplate(templateId: string): Promise<{ plugin: DeployPlugin; template: DeployTemplate } | null> {
    for (const plugin of this.plugins.values()) {
      const templates = await plugin.getTemplates();
      const template = templates.find(t => t.id === templateId);
      if (template) {
        return { plugin, template };
      }
    }
    return null;
  }
}
