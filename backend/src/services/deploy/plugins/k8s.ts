/**
 * Kubernetes 部署插件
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
  ResourceLimits,
  DeployStrategy,
  HealthCheckConfig,
} from '../../../types/deploy';
import { ServerInventory } from '../../ssh/inventory';
import { SSHConnection } from '../../ssh/connection';

interface DeployState {
  namespace: string;
  config: DeployConfig;
  previousManifest?: string;
  resources: string[];
}

export class KubernetesDeployPlugin extends BaseDeployPlugin {
  id = 'kubernetes';
  type = DeployPluginType.KUBERNETES;
  name = 'Kubernetes 部署插件';
  description = '使用 Kubernetes 进行容器化应用部署';
  version = '1.0.0';

  private serverInventory: ServerInventory;
  private deployStates: Map<string, DeployState> = new Map();

  constructor(serverInventory: ServerInventory) {
    super();
    this.serverInventory = serverInventory;
  }

  /**
   * 检查 Kubernetes 环境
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

      // 检查 kubectl 是否安装
      const kubectlCheck = await ssh.executeCommand('kubectl version --client --output=yaml 2>/dev/null || echo ""');
      requirements.push({
        name: 'kubectl 安装',
        checked: true,
        passed: kubectlCheck.success && kubectlCheck.stdout.trim().length > 0,
        message: kubectlCheck.success ? kubectlCheck.stdout.trim() : 'kubectl 未安装',
      });

      // 检查集群连接
      const clusterCheck = await ssh.executeCommand('kubectl cluster-info 2>&1');
      requirements.push({
        name: 'Kubernetes 集群连接',
        checked: true,
        passed: clusterCheck.success,
        message: clusterCheck.success ? '集群连接正常' : '无法连接到集群',
      });

      // 检查节点状态
      const nodesCheck = await ssh.executeCommand('kubectl get nodes --no-headers 2>/dev/null | head -5');
      requirements.push({
        name: '集群节点',
        checked: true,
        passed: nodesCheck.stdout.trim().length > 0,
        message: nodesCheck.stdout.trim() || '未找到节点',
      });

      // 检查默认 namespace
      const nsCheck = await ssh.executeCommand('kubectl get namespace default 2>/dev/null');
      requirements.push({
        name: 'Default Namespace',
        checked: true,
        passed: nsCheck.success,
        message: nsCheck.success ? 'default namespace 存在' : 'default namespace 不存在',
      });

      const allPassed = requirements.slice(0, 2).every(r => r.passed);

      return {
        success: allPassed,
        message: allPassed ? 'Kubernetes 环境检查通过' : 'Kubernetes 环境检查失败',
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
   * 生成 Kubernetes 部署配置
   */
  async generateConfig(options: DeployOptions): Promise<DeployConfig> {
    const configFiles: DeployConfig['configFiles'] = [];
    const namespace = options.customConfig?.namespace as string || 'default';
    const labels = {
      app: options.serviceName,
      version: options.version || 'latest',
      environment: options.environment || 'production',
    };

    // 生成 Deployment
    const deployment = this.buildDeployment(options, labels);
    configFiles.push({
      path: 'deployment.yaml',
      content: deployment,
      format: 'yaml',
    });

    // 生成 Service（如果配置了端口）
    if (options.ports && options.ports.length > 0) {
      const service = this.buildService(options, labels);
      configFiles.push({
        path: 'service.yaml',
        content: service,
        format: 'yaml',
      });
    }

    // 生成 ConfigMap（如果有环境变量）
    if (options.envVars && Object.keys(options.envVars).length > 0) {
      const configMap = this.buildConfigMap(options, labels);
      configFiles.push({
        path: 'configmap.yaml',
        content: configMap,
        format: 'yaml',
      });
    }

    // 生成 Secret（占位符）
    if (options.customConfig?.secrets) {
      const secret = this.buildSecret(options, labels);
      configFiles.push({
        path: 'secret.yaml',
        content: secret,
        format: 'yaml',
      });
    }

    // 生成 Ingress（如果配置了）
    if (options.customConfig?.ingress) {
      const ingress = this.buildIngress(options, labels);
      configFiles.push({
        path: 'ingress.yaml',
        content: ingress,
        format: 'yaml',
      });
    }

    // 生成 Horizontal Pod Autoscaler（如果配置了副本自动伸缩）
    if (options.customConfig?.hpa) {
      const hpa = this.buildHPA(options, labels);
      configFiles.push({
        path: 'hpa.yaml',
        content: hpa,
        format: 'yaml',
      });
    }

    // 生成部署脚本
    configFiles.push({
      path: 'deploy.sh',
      content: `#!/bin/bash
# Kubernetes 部署脚本
# 服务: ${options.serviceName}
# 版本: ${options.version || 'latest'}

set -e

NAMESPACE="${namespace}"
SERVICE_NAME="${options.serviceName}"

echo "开始部署 \\${SERVICE_NAME} 到 namespace: \\${NAMESPACE}"

# 创建 namespace（如果不存在）
kubectl create namespace "\\${NAMESPACE}" --dry-run=client -o yaml | kubectl apply -f -

# 保存当前状态用于回滚
echo "保存当前状态..."
kubectl get all -l app=\\${SERVICE_NAME} -n \\${NAMESPACE} -o yaml > previous_manifests.yaml 2>/dev/null || true

# 应用配置文件
echo "应用配置文件..."
for file in *.yaml; do
    if [ "\\${file}" != "previous_manifests.yaml" ]; then
        echo "应用: \\${file}"
        kubectl apply -f "\\${file}" -n "\\${NAMESPACE}"
    fi
done

# 等待部署完成
echo "等待部署完成..."
kubectl rollout status deployment/\\${SERVICE_NAME} -n \\${NAMESPACE} --timeout=300s

echo "部署完成！"

# 显示资源状态
echo ""
echo "资源状态:"
kubectl get all -l app=\\${SERVICE_NAME} -n "\\${NAMESPACE}"
`,
      format: 'sh',
    });

    // 生成回滚脚本
    configFiles.push({
      path: 'rollback.sh',
      content: `#!/bin/bash
# Kubernetes 回滚脚本

set -e

NAMESPACE="${namespace}"
SERVICE_NAME="${options.serviceName}"

echo "开始回滚 \\${SERVICE_NAME}..."

# 方式 1: 使用 kubectl rollout undo
echo "执行 deployment 回滚..."
kubectl rollout undo deployment/\\${SERVICE_NAME} -n "\\${NAMESPACE}"

# 等待回滚完成
echo "等待回滚完成..."
kubectl rollout status deployment/\\${SERVICE_NAME} -n "\\${NAMESPACE}" --timeout=300s

echo "回滚完成！"

# 显示资源状态
echo ""
echo "资源状态:"
kubectl get all -l app=\\${SERVICE_NAME} -n "\\${NAMESPACE}"
`,
      format: 'sh',
    });

    // 生成状态检查脚本
    configFiles.push({
      path: 'status.sh',
      content: `#!/bin/bash
# Kubernetes 状态检查脚本

NAMESPACE="${namespace}"
SERVICE_NAME="${options.serviceName}"

echo "服务: \\${SERVICE_NAME}"
echo "Namespace: \\${NAMESPACE}"
echo ""

echo "=== Deployment 状态 ==="
kubectl rollout status deployment/\\${SERVICE_NAME} -n "\\${NAMESPACE}" 2>/dev/null || echo "Deployment not found"

echo ""
echo "=== Pods ==="
kubectl get pods -l app=\\${SERVICE_NAME} -n "\\${NAMESPACE}" -o wide 2>/dev/null || echo "No pods found"

echo ""
echo "=== Services ==="
kubectl get svc -l app=\\${SERVICE_NAME} -n "\\${NAMESPACE}" 2>/dev/null || echo "No services found"

echo ""
echo "=== Events (last 5 minutes) ==="
kubectl get events -n "\\${NAMESPACE}" --field-selector involvedObject.name=\\${SERVICE_NAME} --sort-by='.lastTimestamp' 2>/dev/null | tail -20 || echo "No recent events"
`,
      format: 'sh',
    });

    const allConfigContent = configFiles.map(f => `---\n# ${f.path}\n${f.content}`).join('\n');
    configFiles.push({
      path: 'all-in-one.yaml',
      content: allConfigContent,
      format: 'yaml',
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
   * 执行 Kubernetes 部署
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
    const namespace = config.options.customConfig?.namespace as string || 'default';
    const tempDir = `/tmp/deploy_${deployId}`;
    const resources: string[] = [];

    try {
      await ssh.connect();

      // 步骤 1: 检查集群连接
      steps.push({
        id: 'step-1',
        name: '检查 Kubernetes 集群',
        status: DeployStepStatus.RUNNING,
        startedAt: Date.now(),
      });

      const clusterCheck = await ssh.executeCommand('kubectl cluster-info');
      if (!clusterCheck.success) {
        steps[0].status = DeployStepStatus.FAILED;
        steps[0].completedAt = Date.now();
        steps[0].error = clusterCheck.stderr;
        return {
          success: false,
          deployId,
          status: DeployStatus.FAILED,
          message: '无法连接到 Kubernetes 集群',
          startedAt,
          completedAt: Date.now(),
          duration: Date.now() - startedAt,
          steps,
        };
      }

      steps[0].status = DeployStepStatus.COMPLETED;
      steps[0].completedAt = Date.now();
      steps[0].output = '集群连接成功';
      output += '集群连接成功\n';

      // 步骤 2: 创建临时目录并上传配置
      steps.push({
        id: 'step-2',
        name: '准备配置文件',
        status: DeployStepStatus.RUNNING,
        startedAt: Date.now(),
      });

      await ssh.executeCommand(`mkdir -p ${tempDir}`);

      for (const configFile of config.configFiles) {
        const remotePath = `${tempDir}/${configFile.path}`;
        const escapedContent = configFile.content.replace(/'/g, "'\\''");
        await ssh.executeCommand(`cat > '${remotePath}' << 'EOF'\n${escapedContent}\nEOF`);
      }

      steps[1].status = DeployStepStatus.COMPLETED;
      steps[1].completedAt = Date.now();

      // 步骤 3: 保存当前状态用于回滚
      steps.push({
        id: 'step-3',
        name: '保存当前状态',
        status: DeployStepStatus.RUNNING,
        startedAt: Date.now(),
      });

      const saveResult = await ssh.executeCommand(
        `kubectl get all -l app=${config.options.serviceName} -n ${namespace} -o yaml 2>/dev/null || true`
      );

      steps[2].status = DeployStepStatus.COMPLETED;
      steps[2].completedAt = Date.now();

      // 步骤 4: 创建 namespace（如果需要）
      steps.push({
        id: 'step-4',
        name: '准备 Namespace',
        status: DeployStepStatus.RUNNING,
        startedAt: Date.now(),
      });

      await ssh.executeCommand(
        `kubectl create namespace ${namespace} --dry-run=client -o yaml | kubectl apply -f -`
      );

      steps[3].status = DeployStepStatus.COMPLETED;
      steps[3].completedAt = Date.now();

      // 步骤 5: 应用配置
      steps.push({
        id: 'step-5',
        name: '应用配置文件',
        status: DeployStepStatus.RUNNING,
        startedAt: Date.now(),
      });

      const applyOrder = ['configmap.yaml', 'secret.yaml', 'deployment.yaml', 'service.yaml', 'ingress.yaml', 'hpa.yaml'];
      for (const fileName of applyOrder) {
        const configFile = config.configFiles.find(f => f.path === fileName);
        if (configFile) {
          const applyResult = await ssh.executeCommand(
            `kubectl apply -f ${tempDir}/${fileName} -n ${namespace}`
          );
          if (applyResult.success) {
            output += `${fileName}: ${applyResult.stdout}\n`;
            resources.push(configFile.path);
          }
        }
      }

      steps[4].status = DeployStepStatus.COMPLETED;
      steps[4].completedAt = Date.now();
      steps[4].output = output;

      // 步骤 6: 等待部署完成
      steps.push({
        id: 'step-6',
        name: '等待部署完成',
        status: DeployStepStatus.RUNNING,
        startedAt: Date.now(),
      });

      const rolloutResult = await ssh.executeCommand(
        `kubectl rollout status deployment/${config.options.serviceName} -n ${namespace} --timeout=300s`
      );

      if (!rolloutResult.success) {
        steps[5].status = DeployStepStatus.FAILED;
        steps[5].completedAt = Date.now();
        steps[5].error = rolloutResult.stderr;
        output += `部署超时或失败: ${rolloutResult.stderr}\n`;

        // 获取 Pod 日志以帮助调试
        const logsResult = await ssh.executeCommand(
          `kubectl logs -l app=${config.options.serviceName} -n ${namespace} --tail=50 2>/dev/null || true`
        );
        output += `\nPod 日志:\n${logsResult.stdout}\n`;

        return {
          success: false,
          deployId,
          status: DeployStatus.FAILED,
          message: '部署超时或失败',
          startedAt,
          completedAt: Date.now(),
          duration: Date.now() - startedAt,
          output,
          steps,
        };
      }

      steps[5].status = DeployStepStatus.COMPLETED;
      steps[5].completedAt = Date.now();
      steps[5].output = rolloutResult.stdout;
      output += rolloutResult.stdout;

      // 保存部署状态
      this.deployStates.set(deployId, {
        namespace,
        config,
        previousManifest: saveResult.stdout || undefined,
        resources,
      });

      // 清理临时目录
      await ssh.executeCommand(`rm -rf ${tempDir}`);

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
            id: 'namespace',
            name: 'Namespace',
            type: 'text',
            content: namespace,
          },
          {
            id: 'deployment-name',
            name: 'Deployment 名称',
            type: 'text',
            content: config.options.serviceName,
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
   * 验证 Kubernetes 部署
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
      const serviceName = state.config.options.serviceName;
      const namespace = state.namespace;

      // 检查 Deployment 是否存在且可用
      const deployCheck = await ssh.executeCommand(
        `kubectl get deployment ${serviceName} -n ${namespace} -o jsonpath='{.status.availableReplicas}' 2>/dev/null || echo '0'`
      );
      const availableReplicas = parseInt(deployCheck.stdout.trim() || '0', 10);
      const desiredReplicas = state.config.options.replicas || 1;
      checks.push({
        name: 'Deployment 可用',
        passed: availableReplicas >= desiredReplicas,
        message: `可用副本: ${availableReplicas}/${desiredReplicas}`,
        details: { availableReplicas, desiredReplicas },
      });

      // 检查 Pod 状态
      const podCheck = await ssh.executeCommand(
        `kubectl get pods -l app=${serviceName} -n ${namespace} -o jsonpath='{.items[*].status.phase}' 2>/dev/null || echo ''`
      );
      const phases = podCheck.stdout.trim().split(' ').filter(Boolean);
      const allRunning = phases.length > 0 && phases.every(p => p === 'Running');
      checks.push({
        name: 'Pod 状态',
        passed: allRunning,
        message: phases.length > 0 ? phases.join(', ') : '未找到 Pod',
        details: { phases },
      });

      // 检查 Service（如果有配置端口）
      if (state.config.options.ports && state.config.options.ports.length > 0) {
        const svcCheck = await ssh.executeCommand(
          `kubectl get svc ${serviceName} -n ${namespace} 2>/dev/null && echo 'exists' || echo 'missing'`
        );
        checks.push({
          name: 'Service',
          passed: svcCheck.stdout.includes('exists'),
          message: svcCheck.stdout.includes('exists') ? 'Service 存在' : 'Service 不存在',
        });
      }

      // 检查事件（最近的错误）
      const eventCheck = await ssh.executeCommand(
        `kubectl get events -n ${namespace} --field-selector involvedObject.name=${serviceName},type=Warning --sort-by='.lastTimestamp' 2>/dev/null | tail -5 || true`
      );
      const hasRecentWarnings = eventCheck.stdout.trim().length > 0;
      checks.push({
        name: '最近警告事件',
        passed: !hasRecentWarnings,
        message: hasRecentWarnings ? '有警告事件' : '无警告事件',
        details: { warnings: eventCheck.stdout },
      });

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
   * 回滚 Kubernetes 部署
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
      const serviceName = state.config.options.serviceName;
      const namespace = state.namespace;

      // 使用 kubectl rollout undo
      const rollbackResult = await ssh.executeCommand(
        `kubectl rollout undo deployment/${serviceName} -n ${namespace}`
      );

      if (!rollbackResult.success) {
        return {
          success: false,
          deployId,
          message: `回滚失败: ${rollbackResult.stderr}`,
          startedAt,
          completedAt: Date.now(),
        };
      }

      // 等待回滚完成
      await ssh.executeCommand(
        `kubectl rollout status deployment/${serviceName} -n ${namespace} --timeout=300s`
      );

      return {
        success: true,
        deployId,
        message: '回滚成功',
        startedAt,
        completedAt: Date.now(),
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
      const serviceName = state.config.options.serviceName;
      const namespace = state.namespace;

      const result = await ssh.executeCommand(
        `kubectl get deployment ${serviceName} -n ${namespace} -o jsonpath='{.status.conditions[?(@.type=="Available")].status}' 2>/dev/null || echo 'Unknown'`
      );

      let status: DeployStatus;
      let message: string;
      let progress = 0;

      const statusStr = result.stdout.trim();
      if (statusStr === 'True') {
        status = DeployStatus.COMPLETED;
        message = 'Deployment 可用';
        progress = 100;
      } else if (statusStr === 'False') {
        status = DeployStatus.FAILED;
        message = 'Deployment 不可用';
        progress = 0;
      } else {
        // 获取更详细的状态
        const progressCheck = await ssh.executeCommand(
          `kubectl rollout status deployment/${serviceName} -n ${namespace} --timeout=5s 2>&1 || true`
        );
        if (progressCheck.stdout.includes('Waiting')) {
          status = DeployStatus.DEPLOYING;
          message = '部署进行中';
          progress = 50;
        } else {
          status = DeployStatus.IDLE;
          message = '状态未知';
          progress = 0;
        }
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
   * 获取 Kubernetes 部署模板
   */
  async getTemplates(): Promise<DeployTemplate[]> {
    return [
      {
        id: 'k8s-webapp',
        name: 'Web 应用模板',
        description: '标准的 Web 应用 Kubernetes 部署模板，包含 Deployment、Service 和 Ingress',
        pluginType: DeployPluginType.KUBERNETES,
        category: 'Web 应用',
        tags: ['web', 'http', 'deployment', 'service', 'ingress'],
        defaultOptions: {
          ports: [
            { hostPort: 80, containerPort: 80, protocol: 'tcp', name: 'http' },
          ],
          replicas: 2,
          strategy: {
            type: 'rolling',
            maxUnavailable: 1,
            maxSurge: 1,
          },
          resources: {
            cpu: '500m',
            memory: '256Mi',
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
          customConfig: {
            serviceType: 'ClusterIP',
            ingress: true,
            hpa: {
              minReplicas: 2,
              maxReplicas: 10,
              cpuTarget: 70,
            },
          },
        },
        variables: [
          {
            name: 'image',
            type: 'string',
            description: '容器镜像地址',
            required: true,
          },
          {
            name: 'serviceName',
            type: 'string',
            description: '服务名称',
            required: true,
          },
          {
            name: 'containerPort',
            type: 'number',
            description: '容器端口',
            default: 80,
            required: true,
          },
          {
            name: 'replicas',
            type: 'number',
            description: '副本数量',
            default: 2,
            required: true,
          },
          {
            name: 'namespace',
            type: 'string',
            description: 'Kubernetes Namespace',
            default: 'default',
            required: true,
          },
        ],
        useCases: ['Web API 服务', '单页应用', '微服务', 'GraphQL 服务'],
      },
      {
        id: 'k8s-worker',
        name: 'Worker 模板',
        description: '后台任务 Worker 的 Kubernetes 部署模板，不需要 Service',
        pluginType: DeployPluginType.KUBERNETES,
        category: '后台任务',
        tags: ['worker', 'queue', 'background', 'job'],
        defaultOptions: {
          replicas: 2,
          strategy: {
            type: 'rolling',
            maxUnavailable: 1,
            maxSurge: 0,
          },
          resources: {
            cpu: '500m',
            memory: '512Mi',
          },
          customConfig: {
            hpa: {
              minReplicas: 2,
              maxReplicas: 20,
              cpuTarget: 80,
            },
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
            default: 2,
            required: true,
          },
          {
            name: 'namespace',
            type: 'string',
            description: 'Kubernetes Namespace',
            default: 'default',
            required: true,
          },
        ],
        useCases: ['消息队列消费者', '定时任务', '数据处理 Pipeline', '异步任务 Worker'],
      },
      {
        id: 'k8s-stateful',
        name: '有状态服务模板',
        description: '有状态服务的 StatefulSet 部署模板，包含持久化存储',
        pluginType: DeployPluginType.KUBERNETES,
        category: '数据库/存储',
        tags: ['statefulset', 'database', 'storage', 'persistent'],
        defaultOptions: {
          ports: [
            { hostPort: 5432, containerPort: 5432, protocol: 'tcp', name: 'postgres' },
          ],
          replicas: 1,
          strategy: {
            type: 'recreate',
          },
          volumes: [
            { hostPath: '/data', containerPath: '/var/lib/postgresql/data', readOnly: false, name: 'data' },
          ],
          customConfig: {
            useStatefulSet: true,
            storageClassName: 'standard',
            storageSize: '10Gi',
            serviceType: 'ClusterIP',
          },
        },
        variables: [
          {
            name: 'image',
            type: 'string',
            description: '服务镜像地址',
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
          {
            name: 'storageSize',
            type: 'string',
            description: '存储大小',
            default: '10Gi',
            required: true,
          },
          {
            name: 'namespace',
            type: 'string',
            description: 'Kubernetes Namespace',
            default: 'default',
            required: true,
          },
        ],
        useCases: ['PostgreSQL', 'MySQL', 'MongoDB', 'Redis Cluster', 'Kafka', 'ZooKeeper'],
      },
    ];
  }

  /**
   * 构建 Deployment YAML
   */
  private buildDeployment(options: DeployOptions, labels: Record<string, string>): string {
    const image = options.image || `${options.serviceName}:${options.version || 'latest'}`;
    const replicas = options.replicas || 1;

    const deployment: any = {
      apiVersion: 'apps/v1',
      kind: 'Deployment',
      metadata: {
        name: options.serviceName,
        labels,
      },
      spec: {
        replicas,
        selector: {
          matchLabels: { app: options.serviceName },
        },
        template: {
          metadata: {
            labels,
          },
          spec: {
            containers: [
              {
                name: options.serviceName,
                image,
                imagePullPolicy: 'IfNotPresent',
              },
            ],
          },
        },
      },
    };

    // 添加端口
    if (options.ports && options.ports.length > 0) {
      deployment.spec.template.spec.containers[0].ports = options.ports.map(p => ({
        name: p.name || `port-${p.containerPort}`,
        containerPort: p.containerPort,
        protocol: p.protocol || 'TCP',
      }));
    }

    // 添加环境变量
    if (options.envVars && Object.keys(options.envVars).length > 0) {
      deployment.spec.template.spec.containers[0].env = Object.entries(options.envVars).map(([name, value]) => ({
        name,
        value,
      }));
    } else if (options.envVars && Object.keys(options.envVars).length > 0) {
      deployment.spec.template.spec.containers[0].envFrom = [
        { configMapRef: { name: options.serviceName } },
      ];
    }

    // 添加资源限制
    if (options.resources) {
      deployment.spec.template.spec.containers[0].resources = {
        limits: {
          cpu: options.resources.cpu,
          memory: options.resources.memory,
        },
        requests: {
          cpu: options.resources.cpu,
          memory: options.resources.memory,
        },
      };
    }

    // 添加健康检查
    if (options.healthCheck) {
      const hc = options.healthCheck;
      const probe: any = {};

      if (hc.type === 'http') {
        probe.httpGet = {
          path: hc.path || '/',
          port: hc.port || 80,
        };
      } else if (hc.type === 'tcp') {
        probe.tcpSocket = {
          port: hc.port || 80,
        };
      } else if (hc.type === 'command' && hc.command) {
        probe.exec = {
          command: hc.command,
        };
      }

      if (hc.initialDelaySeconds) probe.initialDelaySeconds = hc.initialDelaySeconds;
      if (hc.periodSeconds) probe.periodSeconds = hc.periodSeconds;
      if (hc.timeoutSeconds) probe.timeoutSeconds = hc.timeoutSeconds;
      if (hc.successThreshold) probe.successThreshold = hc.successThreshold;
      if (hc.failureThreshold) probe.failureThreshold = hc.failureThreshold;

      deployment.spec.template.spec.containers[0].livenessProbe = probe;
      deployment.spec.template.spec.containers[0].readinessProbe = { ...probe, initialDelaySeconds: (probe.initialDelaySeconds || 30) / 2 };
    }

    // 添加部署策略
    if (options.strategy) {
      const strategy = options.strategy;
      if (strategy.type === 'rolling') {
        deployment.spec.strategy = {
          type: 'RollingUpdate',
          rollingUpdate: {
            maxUnavailable: strategy.maxUnavailable,
            maxSurge: strategy.maxSurge,
          },
        };
      } else if (strategy.type === 'recreate') {
        deployment.spec.strategy = { type: 'Recreate' };
      }
    }

    // 添加卷挂载
    if (options.volumes && options.volumes.length > 0) {
      deployment.spec.template.spec.containers[0].volumeMounts = options.volumes.map((v, i) => ({
        name: v.name || `volume-${i}`,
        mountPath: v.containerPath,
        readOnly: v.readOnly,
      }));

      deployment.spec.template.spec.volumes = options.volumes.map((v, i) => ({
        name: v.name || `volume-${i}`,
        emptyDir: {},
      }));
    }

    return this.yamlStringify(deployment);
  }

  /**
   * 构建 Service YAML
   */
  private buildService(options: DeployOptions, labels: Record<string, string>): string {
    const serviceType = (options.customConfig?.serviceType as string) || 'ClusterIP';

    const service: any = {
      apiVersion: 'v1',
      kind: 'Service',
      metadata: {
        name: options.serviceName,
        labels,
      },
      spec: {
        type: serviceType,
        selector: { app: options.serviceName },
        ports: options.ports?.map(p => ({
          name: p.name || `port-${p.containerPort}`,
          port: p.containerPort,
          targetPort: p.containerPort,
          protocol: p.protocol || 'TCP',
          ...(serviceType === 'NodePort' && p.hostPort ? { nodePort: p.hostPort } : {}),
        })) || [],
      },
    };

    return this.yamlStringify(service);
  }

  /**
   * 构建 ConfigMap YAML
   */
  private buildConfigMap(options: DeployOptions, labels: Record<string, string>): string {
    const configMap: any = {
      apiVersion: 'v1',
      kind: 'ConfigMap',
      metadata: {
        name: options.serviceName,
        labels,
      },
      data: options.envVars || {},
    };

    return this.yamlStringify(configMap);
  }

  /**
   * 构建 Secret YAML
   */
  private buildSecret(options: DeployOptions, labels: Record<string, string>): string {
    const secret: any = {
      apiVersion: 'v1',
      kind: 'Secret',
      metadata: {
        name: options.serviceName,
        labels,
      },
      type: 'Opaque',
      stringData: {},
    };

    return this.yamlStringify(secret);
  }

  /**
   * 构建 Ingress YAML
   */
  private buildIngress(options: DeployOptions, labels: Record<string, string>): string {
    const ingressConfig = options.customConfig?.ingress as any || {};
    const host = ingressConfig.host || `${options.serviceName}.example.com`;
    const path = ingressConfig.path || '/';
    const port = options.ports?.[0]?.containerPort || 80;

    const ingress: any = {
      apiVersion: 'networking.k8s.io/v1',
      kind: 'Ingress',
      metadata: {
        name: options.serviceName,
        labels,
        annotations: ingressConfig.annotations || {
          'kubernetes.io/ingress.class': 'nginx',
        },
      },
      spec: {
        rules: [
          {
            host,
            http: {
              paths: [
                {
                  path,
                  pathType: 'Prefix',
                  backend: {
                    service: {
                      name: options.serviceName,
                      port: { number: port },
                    },
                  },
                },
              ],
            },
          },
        ],
      },
    };

    if (ingressConfig.tls) {
      ingress.spec.tls = [
        {
          hosts: [host],
          secretName: ingressConfig.tlsSecretName || `${options.serviceName}-tls`,
        },
      ];
    }

    return this.yamlStringify(ingress);
  }

  /**
   * 构建 HPA YAML
   */
  private buildHPA(options: DeployOptions, labels: Record<string, string>): string {
    const hpaConfig = options.customConfig?.hpa as any || {};
    const minReplicas = hpaConfig.minReplicas || options.replicas || 1;
    const maxReplicas = hpaConfig.maxReplicas || 10;
    const cpuTarget = hpaConfig.cpuTarget || 70;

    const hpa: any = {
      apiVersion: 'autoscaling/v2',
      kind: 'HorizontalPodAutoscaler',
      metadata: {
        name: options.serviceName,
        labels,
      },
      spec: {
        scaleTargetRef: {
          apiVersion: 'apps/v1',
          kind: 'Deployment',
          name: options.serviceName,
        },
        minReplicas,
        maxReplicas,
        metrics: [
          {
            type: 'Resource',
            resource: {
              name: 'cpu',
              target: {
                type: 'Utilization',
                averageUtilization: cpuTarget,
              },
            },
          },
        ],
      },
    };

    return this.yamlStringify(hpa);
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
      if (obj.includes('\n') || obj.includes('"') || obj.includes("'")) {
        return `|\n${spaces}  ` + obj.replace(/\n/g, `\n${spaces}  `);
      }
      return `"${obj}"`;
    }
    if (typeof obj === 'number' || typeof obj === 'boolean') {
      return String(obj);
    }
    if (Array.isArray(obj)) {
      return obj.map(item => {
        if (typeof item === 'object' && item !== null) {
          return `${spaces}- ${this.yamlStringify(item, indent + 1).trim()}`;
        }
        return `${spaces}- ${this.yamlStringify(item)}`;
      }).join('\n');
    }
    if (typeof obj === 'object') {
      return Object.entries(obj)
        .map(([key, value]) => {
          if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
            return `${spaces}${key}:\n${this.yamlStringify(value, indent + 1)}`;
          }
          return `${spaces}${key}: ${this.yamlStringify(value)}`;
        })
        .join('\n');
    }
    return String(obj);
  }
}
