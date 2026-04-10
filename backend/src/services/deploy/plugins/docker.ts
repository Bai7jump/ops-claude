/**
 * Docker 部署插件
 */

import { BaseDeployPlugin } from '../base';
import {
  DeployPluginType,
  DeployStatus,
  DeployStepStatus,
  EnvironmentCheckResult,
  EnvironmentRequirement,
  DeployOptions,
  DeployConfig,
  DeployResult,
  VerifyResult,
  RollbackResult,
  DeployStatusInfo,
  DeployTemplate,
  PortMapping,
  VolumeMapping,
} from '../../../types/deploy';
import { ServerInventory } from '../../ssh/inventory';
import { SSHConnection } from '../../ssh/connection';

interface DeployState {
  containerName: string;
  previousImage?: string;
  config: DeployConfig;
}

export class DockerDeployPlugin extends BaseDeployPlugin {
  id = 'docker';
  type = DeployPluginType.DOCKER;
  name = 'Docker 部署插件';
  description = '使用 Docker 容器进行应用部署';
  version = '1.0.0';

  private serverInventory: ServerInventory;
  private deployStates: Map<string, DeployState> = new Map();

  constructor(serverInventory: ServerInventory) {
    super();
    this.serverInventory = serverInventory;
  }

  /**
   * 检查 Docker 环境
   */
  async checkEnvironment(serverId: string): Promise<EnvironmentCheckResult> {
    const server = this.serverInventory.getServer(serverId);
    if (!server) {
      return {
        success: false,
        message: `服务器 ${serverId} 不存在`,
        requirements: [],
      };
    }

    const requirements: EnvironmentRequirement[] = [];
    const ssh = new SSHConnection(server);

    try {
      await ssh.connect();

      // 检查 Docker 是否安装
      const dockerCheck = await ssh.executeCommand('docker --version');
      requirements.push({
        name: 'Docker 安装',
        checked: true,
        passed: dockerCheck.success,
        message: dockerCheck.success ? dockerCheck.stdout.trim() : 'Docker 未安装',
        currentVersion: dockerCheck.success ? dockerCheck.stdout.trim().replace('Docker version ', '') : undefined,
      });

      // 检查 Docker 是否运行
      const dockerInfoCheck = await ssh.executeCommand('docker info');
      requirements.push({
        name: 'Docker 服务运行',
        checked: true,
        passed: dockerInfoCheck.success,
        message: dockerInfoCheck.success ? 'Docker 服务正常运行' : 'Docker 服务未运行',
      });

      // 检查 Docker Compose（可选）
      const composeCheck = await ssh.executeCommand('docker-compose --version || docker compose version');
      requirements.push({
        name: 'Docker Compose',
        checked: true,
        passed: composeCheck.success,
        message: composeCheck.success ? composeCheck.stdout.trim() : 'Docker Compose 未安装（可选）',
        requiredVersion: '2.0.0',
      });

      const allPassed = requirements.slice(0, 2).every(r => r.passed);

      return {
        success: allPassed,
        message: allPassed ? 'Docker 环境检查通过' : 'Docker 环境检查失败',
        requirements,
      };
    } catch (error) {
      return {
        success: false,
        message: `环境检查失败: ${(error as Error).message}`,
        requirements,
      };
    } finally {
      ssh.disconnect();
    }
  }

  /**
   * 生成 Docker 部署配置
   */
  async generateConfig(options: DeployOptions): Promise<DeployConfig> {
    const configFiles: DeployConfig['configFiles'] = [];
    const containerName = `${options.serviceName}_${Date.now()}`;

    // 生成 Docker 运行命令
    const dockerRunCmd = this.buildDockerRunCommand(options, containerName);
    configFiles.push({
      path: 'deploy.sh',
      content: `#!/bin/bash
# Docker 部署脚本
# 服务: ${options.serviceName}
# 版本: ${options.version || 'latest'}

set -e

echo "开始部署 ${options.serviceName}..."

# 停止旧容器（如果存在）
docker stop ${options.serviceName} 2>/dev/null || true
docker rm ${options.serviceName} 2>/dev/null || true

${dockerRunCmd}

echo "部署完成！"
`,
      format: 'sh',
    });

    // 生成 Docker Compose 文件（如果需要）
    if (options.replicas && options.replicas > 1) {
      const composeYaml = this.buildDockerComposeYaml(options);
      configFiles.push({
        path: 'docker-compose.yml',
        content: composeYaml,
        format: 'yaml',
      });
    }

    // 生成回滚脚本
    configFiles.push({
      path: 'rollback.sh',
      content: `#!/bin/bash
# Docker 回滚脚本

set -e

echo "开始回滚 ${options.serviceName}..."

if [ -n "$PREVIOUS_IMAGE" ]; then
  docker stop ${options.serviceName} 2>/dev/null || true
  docker rm ${options.serviceName} 2>/dev/null || true
  docker run -d --name ${options.serviceName} $PREVIOUS_IMAGE
  echo "回滚完成！"
else
  echo "没有找到之前的镜像，无法回滚"
  exit 1
fi
`,
      format: 'sh',
    });

    return {
      id: this.generateConfigId(),
      pluginId: this.id,
      pluginType: this.type,
      options,
      generatedAt: Date.now(),
      configFiles,
    };
  }

  /**
   * 执行 Docker 部署
   */
  async deploy(config: DeployConfig, serverId: string): Promise<DeployResult> {
    const deployId = this.generateDeployId();
    const startedAt = Date.now();
    const steps: DeployResult['steps'] = [];
    let output = '';

    const server = this.serverInventory.getServer(serverId);
    if (!server) {
      return {
        success: false,
        deployId,
        status: DeployStatus.FAILED,
        message: `服务器 ${serverId} 不存在`,
        startedAt,
        completedAt: Date.now(),
        duration: Date.now() - startedAt,
        steps,
      };
    }

    const ssh = new SSHConnection(server);
    const containerName = config.options.serviceName;

    try {
      await ssh.connect();

      // 步骤 1: 检查环境
      steps.push({
        id: 'step-1',
        name: '检查环境',
        status: DeployStepStatus.RUNNING,
        startedAt: Date.now(),
      });

      const envCheck = await ssh.executeCommand('docker --version');
      if (!envCheck.success) {
        steps[0].status = DeployStepStatus.FAILED;
        steps[0].completedAt = Date.now();
        steps[0].error = 'Docker 未安装';
        return {
          success: false,
          deployId,
          status: DeployStatus.FAILED,
          message: 'Docker 未安装',
          startedAt,
          completedAt: Date.now(),
          duration: Date.now() - startedAt,
          steps,
        };
      }

      steps[0].status = DeployStepStatus.COMPLETED;
      steps[0].completedAt = Date.now();
      steps[0].output = envCheck.stdout;
      output += `环境检查: ${envCheck.stdout}\n`;

      // 步骤 2: 拉取镜像
      steps.push({
        id: 'step-2',
        name: '拉取镜像',
        status: DeployStepStatus.RUNNING,
        startedAt: Date.now(),
      });

      const image = config.options.image || `${config.options.serviceName}:${config.options.version || 'latest'}`;
      const pullResult = await ssh.executeCommand(`docker pull ${image}`);
      steps[1].output = pullResult.stdout;
      output += `拉取镜像: ${pullResult.stdout}\n`;

      if (!pullResult.success) {
        steps[1].status = DeployStepStatus.FAILED;
        steps[1].completedAt = Date.now();
        steps[1].error = pullResult.stderr;
        return {
          success: false,
          deployId,
          status: DeployStatus.FAILED,
          message: '拉取镜像失败',
          startedAt,
          completedAt: Date.now(),
          duration: Date.now() - startedAt,
          output,
          steps,
        };
      }

      steps[1].status = DeployStepStatus.COMPLETED;
      steps[1].completedAt = Date.now();

      // 步骤 3: 保存旧容器信息（用于回滚）
      steps.push({
        id: 'step-3',
        name: '保存旧容器状态',
        status: DeployStepStatus.RUNNING,
        startedAt: Date.now(),
      });

      const inspectResult = await ssh.executeCommand(
        `docker inspect --format='{{.Image}}' ${containerName} 2>/dev/null || echo ''`
      );
      const previousImage = inspectResult.stdout.trim();

      steps[2].status = DeployStepStatus.COMPLETED;
      steps[2].completedAt = Date.now();
      steps[2].output = previousImage ? `旧镜像: ${previousImage}` : '没有旧容器';

      // 步骤 4: 停止并删除旧容器
      steps.push({
        id: 'step-4',
        name: '停止旧容器',
        status: DeployStepStatus.RUNNING,
        startedAt: Date.now(),
      });

      await ssh.executeCommand(`docker stop ${containerName} 2>/dev/null || true`);
      await ssh.executeCommand(`docker rm ${containerName} 2>/dev/null || true`);

      steps[3].status = DeployStepStatus.COMPLETED;
      steps[3].completedAt = Date.now();

      // 步骤 5: 启动新容器
      steps.push({
        id: 'step-5',
        name: '启动新容器',
        status: DeployStepStatus.RUNNING,
        startedAt: Date.now(),
      });

      const runCmd = this.buildDockerRunCommand(config.options, containerName);
      const runResult = await ssh.executeCommand(runCmd);

      steps[4].output = runResult.stdout;
      output += `启动容器: ${runResult.stdout}\n`;

      if (!runResult.success) {
        steps[4].status = DeployStepStatus.FAILED;
        steps[4].completedAt = Date.now();
        steps[4].error = runResult.stderr;
        return {
          success: false,
          deployId,
          status: DeployStatus.FAILED,
          message: '启动容器失败',
          startedAt,
          completedAt: Date.now(),
          duration: Date.now() - startedAt,
          output,
          steps,
        };
      }

      steps[4].status = DeployStepStatus.COMPLETED;
      steps[4].completedAt = Date.now();

      // 保存部署状态
      this.deployStates.set(deployId, {
        containerName,
        previousImage,
        config,
      });

      return {
        success: true,
        deployId,
        status: DeployStatus.COMPLETED,
        message: '部署成功',
        startedAt,
        completedAt: Date.now(),
        duration: Date.now() - startedAt,
        output,
        steps,
        artifacts: [
          {
            id: 'container-id',
            name: '容器 ID',
            type: 'text',
            content: runResult.stdout.trim(),
          },
        ],
      };
    } catch (error) {
      return {
        success: false,
        deployId,
        status: DeployStatus.FAILED,
        message: `部署失败: ${(error as Error).message}`,
        startedAt,
        completedAt: Date.now(),
        duration: Date.now() - startedAt,
        output,
        steps: steps.map(s =>
          s.status === DeployStepStatus.RUNNING
            ? { ...s, status: DeployStepStatus.FAILED, completedAt: Date.now() }
            : s
        ),
      };
    } finally {
      ssh.disconnect();
    }
  }

  /**
   * 验证 Docker 部署
   */
  async verify(deployId: string, serverId: string): Promise<VerifyResult> {
    const state = this.deployStates.get(deployId);
    if (!state) {
      return {
        success: false,
        deployId,
        message: '找不到部署记录',
        checks: [],
        verifiedAt: Date.now(),
      };
    }

    const server = this.serverInventory.getServer(serverId);
    if (!server) {
      return {
        success: false,
        deployId,
        message: '服务器不存在',
        checks: [],
        verifiedAt: Date.now(),
      };
    }

    const ssh = new SSHConnection(server);
    const checks: VerifyResult['checks'] = [];

    try {
      await ssh.connect();

      // 检查容器是否运行
      const containerCheck = await ssh.executeCommand(
        `docker inspect --format='{{.State.Running}}' ${state.containerName} 2>/dev/null || echo 'false'`
      );
      checks.push({
        name: '容器运行状态',
        passed: containerCheck.stdout.trim() === 'true',
        message: containerCheck.stdout.trim() === 'true' ? '容器正在运行' : '容器未运行',
      });

      // 检查容器健康状态（如果配置了健康检查）
      if (state.config.options.healthCheck) {
        const healthCheck = await ssh.executeCommand(
          `docker inspect --format='{{.State.Health.Status}}' ${state.containerName} 2>/dev/null || echo 'unknown'`
        );
        checks.push({
          name: '容器健康状态',
          passed: healthCheck.stdout.trim() === 'healthy',
          message: healthCheck.stdout.trim(),
        });
      }

      // 检查端口映射
      if (state.config.options.ports && state.config.options.ports.length > 0) {
        const portCheck = await ssh.executeCommand(
          `docker port ${state.containerName} 2>/dev/null || echo ''`
        );
        checks.push({
          name: '端口映射',
          passed: portCheck.stdout.trim().length > 0,
          message: portCheck.stdout.trim() || '无端口映射',
          details: { portOutput: portCheck.stdout },
        });
      }

      const allPassed = checks.every(c => c.passed);

      return {
        success: allPassed,
        deployId,
        message: allPassed ? '部署验证通过' : '部署验证失败',
        checks,
        verifiedAt: Date.now(),
      };
    } catch (error) {
      return {
        success: false,
        deployId,
        message: `验证失败: ${(error as Error).message}`,
        checks,
        verifiedAt: Date.now(),
      };
    } finally {
      ssh.disconnect();
    }
  }

  /**
   * 回滚 Docker 部署
   */
  async rollback(deployId: string, serverId: string): Promise<RollbackResult> {
    const state = this.deployStates.get(deployId);
    if (!state) {
      return {
        success: false,
        deployId,
        message: '找不到部署记录',
        startedAt: Date.now(),
      };
    }

    if (!state.previousImage) {
      return {
        success: false,
        deployId,
        message: '没有之前的镜像，无法回滚',
        startedAt: Date.now(),
      };
    }

    const server = this.serverInventory.getServer(serverId);
    if (!server) {
      return {
        success: false,
        deployId,
        message: '服务器不存在',
        startedAt: Date.now(),
      };
    }

    const startedAt = Date.now();
    const ssh = new SSHConnection(server);

    try {
      await ssh.connect();

      // 停止当前容器
      await ssh.executeCommand(`docker stop ${state.containerName} 2>/dev/null || true`);
      await ssh.executeCommand(`docker rm ${state.containerName} 2>/dev/null || true`);

      // 使用之前的镜像重新启动
      const runCmd = this.buildDockerRunCommand(state.config.options, state.containerName);
      // 替换镜像为之前的版本
      const rollbackCmd = runCmd.replace(
        state.config.options.image || `${state.config.options.serviceName}:${state.config.options.version || 'latest'}`,
        state.previousImage
      );

      const result = await ssh.executeCommand(rollbackCmd);

      if (!result.success) {
        return {
          success: false,
          deployId,
          message: `回滚失败: ${result.stderr}`,
          startedAt,
          completedAt: Date.now(),
        };
      }

      return {
        success: true,
        deployId,
        message: '回滚成功',
        startedAt,
        completedAt: Date.now(),
        previousVersion: state.previousImage,
      };
    } catch (error) {
      return {
        success: false,
        deployId,
        message: `回滚失败: ${(error as Error).message}`,
        startedAt,
        completedAt: Date.now(),
      };
    } finally {
      ssh.disconnect();
    }
  }

  /**
   * 获取部署状态
   */
  async getStatus(deployId: string, serverId: string): Promise<DeployStatusInfo> {
    const state = this.deployStates.get(deployId);
    if (!state) {
      return {
        deployId,
        status: DeployStatus.IDLE,
        message: '找不到部署记录',
        updatedAt: Date.now(),
      };
    }

    const server = this.serverInventory.getServer(serverId);
    if (!server) {
      return {
        deployId,
        status: DeployStatus.FAILED,
        message: '服务器不存在',
        updatedAt: Date.now(),
      };
    }

    const ssh = new SSHConnection(server);

    try {
      await ssh.connect();

      const result = await ssh.executeCommand(
        `docker inspect --format='{{.State.Status}}' ${state.containerName} 2>/dev/null || echo 'not_found'`
      );

      let status: DeployStatus;
      let message: string;
      let progress = 0;

      switch (result.stdout.trim()) {
        case 'running':
          status = DeployStatus.COMPLETED;
          message = '容器正在运行';
          progress = 100;
          break;
        case 'created':
        case 'restarting':
          status = DeployStatus.DEPLOYING;
          message = '容器启动中';
          progress = 50;
          break;
        case 'exited':
          status = DeployStatus.FAILED;
          message = '容器已退出';
          progress = 0;
          break;
        default:
          status = DeployStatus.IDLE;
          message = '容器不存在';
          progress = 0;
      }

      return {
        deployId,
        status,
        message,
        progress,
        updatedAt: Date.now(),
      };
    } catch (error) {
      return {
        deployId,
        status: DeployStatus.FAILED,
        message: `获取状态失败: ${(error as Error).message}`,
        updatedAt: Date.now(),
      };
    } finally {
      ssh.disconnect();
    }
  }

  /**
   * 获取 Docker 部署模板
   */
  async getTemplates(): Promise<DeployTemplate[]> {
    return [
      {
        id: 'docker-webapp',
        name: 'Web 应用模板',
        description: '标准的 Web 应用 Docker 部署模板，包含端口映射和环境变量配置',
        pluginType: DeployPluginType.DOCKER,
        category: 'Web 应用',
        tags: ['web', 'http', 'nginx', 'nodejs', 'python'],
        defaultOptions: {
          ports: [
            { hostPort: 80, containerPort: 80, protocol: 'tcp', name: 'http' },
            { hostPort: 443, containerPort: 443, protocol: 'tcp', name: 'https' },
          ],
          replicas: 1,
          strategy: {
            type: 'rolling',
            maxUnavailable: 0,
            maxSurge: 1,
          },
          healthCheck: {
            type: 'http',
            path: '/health',
            port: 80,
            initialDelaySeconds: 30,
            periodSeconds: 10,
            timeoutSeconds: 5,
            successThreshold: 1,
            failureThreshold: 3,
          },
        },
        variables: [
          {
            name: 'image',
            type: 'string',
            description: 'Docker 镜像地址',
            required: true,
          },
          {
            name: 'serviceName',
            type: 'string',
            description: '服务名称',
            required: true,
          },
          {
            name: 'hostPort',
            type: 'number',
            description: '主机端口',
            default: 80,
            required: true,
          },
          {
            name: 'containerPort',
            type: 'number',
            description: '容器端口',
            default: 80,
            required: true,
          },
        ],
        useCases: ['静态网站部署', 'Node.js 应用', 'Python Web 应用', 'Java Web 应用'],
      },
      {
        id: 'docker-database',
        name: '数据库模板',
        description: '数据库服务 Docker 部署模板，包含数据卷持久化配置',
        pluginType: DeployPluginType.DOCKER,
        category: '数据库',
        tags: ['database', 'mysql', 'postgres', 'mongodb', 'redis'],
        defaultOptions: {
          ports: [
            { hostPort: 3306, containerPort: 3306, protocol: 'tcp', name: 'mysql' },
          ],
          volumes: [
            { hostPath: '/data/db', containerPath: '/var/lib/mysql', readOnly: false, name: 'data' },
          ],
          replicas: 1,
          strategy: {
            type: 'recreate',
          },
        },
        variables: [
          {
            name: 'image',
            type: 'string',
            description: '数据库镜像地址',
            required: true,
          },
          {
            name: 'serviceName',
            type: 'string',
            description: '服务名称',
            required: true,
          },
          {
            name: 'dataPath',
            type: 'string',
            description: '数据持久化路径',
            default: '/data/db',
            required: true,
          },
        ],
        useCases: ['MySQL 部署', 'PostgreSQL 部署', 'MongoDB 部署', 'Redis 部署'],
      },
      {
        id: 'docker-worker',
        name: '后台任务模板',
        description: '后台任务/Worker 的 Docker 部署模板，不需要端口映射',
        pluginType: DeployPluginType.DOCKER,
        category: '后台任务',
        tags: ['worker', 'queue', 'background', 'celery', 'sidekiq'],
        defaultOptions: {
          replicas: 1,
          strategy: {
            type: 'rolling',
            maxUnavailable: 1,
            maxSurge: 0,
          },
          resources: {
            cpu: '0.5',
            memory: '512Mi',
          },
        },
        variables: [
          {
            name: 'image',
            type: 'string',
            description: 'Worker 镜像地址',
            required: true,
          },
          {
            name: 'serviceName',
            type: 'string',
            description: '服务名称',
            required: true,
          },
          {
            name: 'replicas',
            type: 'number',
            description: '副本数量',
            default: 1,
            required: true,
          },
        ],
        useCases: ['Celery Worker', 'Sidekiq Worker', '消息队列消费者', '定时任务'],
      },
    ];
  }

  /**
   * 构建 Docker 运行命令
   */
  private buildDockerRunCommand(options: DeployOptions, containerName: string): string {
    const parts = ['docker run -d', `--name ${containerName}`];

    // 重启策略
    parts.push('--restart unless-stopped');

    // 端口映射
    if (options.ports) {
      options.ports.forEach(port => {
        parts.push(`-p ${port.hostPort}:${port.containerPort}${port.protocol ? '/' + port.protocol : ''}`);
      });
    }

    // 环境变量
    if (options.envVars) {
      Object.entries(options.envVars).forEach(([key, value]) => {
        parts.push(`-e ${key}="${value}"`);
      });
    }

    // 卷映射
    if (options.volumes) {
      options.volumes.forEach(volume => {
        parts.push(`-v ${volume.hostPath}:${volume.containerPath}${volume.readOnly ? ':ro' : ''}`);
      });
    }

    // 资源限制
    if (options.resources) {
      if (options.resources.memory) {
        parts.push(`--memory ${options.resources.memory}`);
      }
      if (options.resources.cpu) {
        parts.push(`--cpus ${options.resources.cpu}`);
      }
    }

    // 健康检查
    if (options.healthCheck) {
      const hc = options.healthCheck;
      if (hc.type === 'http') {
        parts.push(`--health-cmd="curl -f http://localhost:${hc.port}${hc.path || '/'}"`);
      } else if (hc.type === 'command' && hc.command) {
        parts.push(`--health-cmd="${hc.command.join(' ')}"`);
      }
      if (hc.initialDelaySeconds) {
        parts.push(`--health-start-period=${hc.initialDelaySeconds}s`);
      }
      if (hc.periodSeconds) {
        parts.push(`--health-interval=${hc.periodSeconds}s`);
      }
      if (hc.timeoutSeconds) {
        parts.push(`--health-timeout=${hc.timeoutSeconds}s`);
      }
      if (hc.failureThreshold) {
        parts.push(`--health-retries=${hc.failureThreshold}`);
      }
    }

    // 镜像
    const image = options.image || `${options.serviceName}:${options.version || 'latest'}`;
    parts.push(image);

    return parts.join(' \\\n  ');
  }

  /**
   * 构建 Docker Compose YAML
   */
  private buildDockerComposeYaml(options: DeployOptions): string {
    const service: Record<string, unknown> = {
      image: options.image || `${options.serviceName}:${options.version || 'latest'}`,
      restart: 'unless-stopped',
    };

    if (options.ports) {
      service.ports = options.ports.map(
        p => `${p.hostPort}:${p.containerPort}${p.protocol ? '/' + p.protocol : ''}`
      );
    }

    if (options.envVars) {
      service.environment = options.envVars;
    }

    if (options.volumes) {
      service.volumes = options.volumes.map(
        v => `${v.hostPath}:${v.containerPath}${v.readOnly ? ':ro' : ''}`
      );
    }

    if (options.deploy?.resources) {
      service.deploy = {
        resources: {
          limits: {
            cpus: options.resources?.cpu,
            memory: options.resources?.memory,
          },
        },
        replicas: options.replicas || 1,
      };
    }

    const compose = {
      version: '3.8',
      services: {
        [options.serviceName]: service,
      },
    };

    return this.yamlStringify(compose);
  }

  /**
   * 简单的 YAML 序列化
   */
  private yamlStringify(obj: unknown, indent = 0): string {
    const spaces = '  '.repeat(indent);
    if (obj === null || obj === undefined) {
      return 'null';
    }
    if (typeof obj === 'string') {
      return `"${obj}"`;
    }
    if (typeof obj === 'number' || typeof obj === 'boolean') {
      return String(obj);
    }
    if (Array.isArray(obj)) {
      return obj.map(item => `${spaces}- ${this.yamlStringify(item, indent + 1)}`).join('\n');
    }
    if (typeof obj === 'object') {
      return Object.entries(obj)
        .map(([key, value]) => {
          if (typeof value === 'object' && value !== null) {
            return `${spaces}${key}:\n${this.yamlStringify(value, indent + 1)}`;
          }
          return `${spaces}${key}: ${this.yamlStringify(value)}`;
        })
        .join('\n');
    }
    return String(obj);
  }
}
