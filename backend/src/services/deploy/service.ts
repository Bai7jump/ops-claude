/**
 * 部署服务
 * 统一管理部署引擎和插件
 */

import { DeployEngine } from './engine';
import { ServerInventory } from '../ssh/inventory';
import { DockerDeployPlugin } from './plugins/docker';
import { ShellDeployPlugin } from './plugins/shell';
import { KubernetesDeployPlugin } from './plugins/k8s';

export class DeployService {
  private static instance: DeployService;
  public engine: DeployEngine;
  public serverInventory: ServerInventory;

  private constructor() {
    this.serverInventory = new ServerInventory();
    this.engine = new DeployEngine();
    this.registerPlugins();
  }

  public static getInstance(): DeployService {
    if (!DeployService.instance) {
      DeployService.instance = new DeployService();
    }
    return DeployService.instance;
  }

  private registerPlugins(): void {
    const dockerPlugin = new DockerDeployPlugin(this.serverInventory);
    const shellPlugin = new ShellDeployPlugin(this.serverInventory);
    const k8sPlugin = new KubernetesDeployPlugin(this.serverInventory);

    this.engine.registerPlugin(dockerPlugin);
    this.engine.registerPlugin(shellPlugin);
    this.engine.registerPlugin(k8sPlugin);

    console.log(`[DeployService] Registered plugins: ${this.engine.getAvailablePlugins().map(p => p.name).join(', ')}`);
  }
}
