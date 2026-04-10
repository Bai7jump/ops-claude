/**
 * Shell 脚本部署插件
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
} from '../../../types/deploy';
import { ServerInventory } from '../../ssh/inventory';
import { SSHConnection } from '../../ssh/connection';

interface DeployState {
  config: DeployConfig;
  backupPath?: string;
  deployPath: string;
}

export class ShellDeployPlugin extends BaseDeployPlugin {
  id = 'shell';
  type = DeployPluginType.SHELL;
  name = 'Shell 脚本部署插件';
  description = '使用自定义 Shell 脚本进行应用部署';
  version = '1.0.0';

  private serverInventory: ServerInventory;
  private deployStates: Map<string, DeployState> = new Map();

  constructor(serverInventory: ServerInventory) {
    super();
    this.serverInventory = serverInventory;
  }

  /**
   * 检查 Shell 环境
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

      // 检查 Bash 是否可用
      const bashCheck = await ssh.executeCommand('which bash');
      requirements.push({
        name: 'Bash Shell',
        checked: true,
        passed: bashCheck.success,
        message: bashCheck.success ? `Bash 路径: ${bashCheck.stdout.trim()}` : 'Bash 未找到',
      });

      // 检查基础命令
      const requiredCommands = ['tar', 'gzip', 'curl', 'wget', 'rsync'];
      for (const cmd of requiredCommands) {
        const result = await ssh.executeCommand(`which ${cmd} 2>/dev/null || echo ''`);
        requirements.push({
          name: `${cmd} 命令`,
          checked: true,
          passed: result.stdout.trim().length > 0,
          message: result.stdout.trim() ? `已安装: ${result.stdout.trim()}` : `${cmd} 未安装（可选）`,
        });
      }

      // 检查部署目录
      const deployDirCheck = await ssh.executeCommand('mkdir -p /opt/apps && echo "ok"');
      requirements.push({
        name: '部署目录权限',
        checked: true,
        passed: deployDirCheck.success,
        message: deployDirCheck.success ? '可以创建 /opt/apps' : '无法创建 /opt/apps',
      });

      const allPassed = requirements.slice(0, 1).every(r => r.passed);

      return {
        success: allPassed,
        message: allPassed ? 'Shell 环境检查通过' : 'Shell 环境检查失败',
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
   * 生成 Shell 部署配置
   */
  async generateConfig(options: DeployOptions): Promise<DeployConfig> {
    const configFiles: DeployConfig['configFiles'] = [];
    const deployPath = `/opt/apps/${options.serviceName}`;
    const backupPath = `/opt/apps/backups/${options.serviceName}`;
    const timestamp = Date.now();

    // 主部署脚本
    configFiles.push({
      path: 'deploy.sh',
      content: `#!/bin/bash
# Shell 部署脚本
# 服务: ${options.serviceName}
# 版本: ${options.version || 'latest'}
# 生成时间: $(date)

set -e

SERVICE_NAME="${options.serviceName}"
VERSION="${options.version || 'latest'}"
DEPLOY_PATH="${deployPath}"
BACKUP_PATH="${backupPath}"
TIMESTAMP="${timestamp}"

# 颜色输出
RED='\\033[0;31m'
GREEN='\\033[0;32m'
YELLOW='\\033[1;33m'
NC='\\033[0m' # No Color

log_info() {
    echo -e "\\${GREEN}[INFO]\\${NC} $1"
}

log_warn() {
    echo -e "\\${YELLOW}[WARN]\\${NC} $1"
}

log_error() {
    echo -e "\\${RED}[ERROR]\\${NC} $1"
}

# 创建目录
mkdir -p "\\${DEPLOY_PATH}"
mkdir -p "\\${BACKUP_PATH}"

log_info "开始部署 \\${SERVICE_NAME}..."

# 备份当前版本（如果存在）
if [ -d "\\${DEPLOY_PATH}/current" ]; then
    log_info "备份当前版本..."
    cd "\\${DEPLOY_PATH}"
    tar czf "\\${BACKUP_PATH}/\\${SERVICE_NAME}_backup_\\${TIMESTAMP}.tar.gz" current
    log_info "备份完成: \\${BACKUP_PATH}/\\${SERVICE_NAME}_backup_\\${TIMESTAMP}.tar.gz"
fi

# 创建新版本目录
mkdir -p "\\${DEPLOY_PATH}/releases/\\${TIMESTAMP}"

${this.generateDeploySteps(options)}

# 更新 current 软链接
log_info "更新 current 链接..."
cd "\\${DEPLOY_PATH}"
rm -f current
ln -s releases/\\${TIMESTAMP} current

# 执行启动命令
${this.generateStartCommand(options)}

# 清理旧版本（保留最近 5 个）
log_info "清理旧版本..."
cd "\\${DEPLOY_PATH}/releases" || true
if [ "$(ls -1 | wc -l)" -gt 5 ]; then
    ls -1t | tail -n +6 | xargs -r rm -rf
fi

log_info "部署完成！"
`,
      format: 'sh',
    });

    // 回滚脚本
    configFiles.push({
      path: 'rollback.sh',
      content: `#!/bin/bash
# Shell 回滚脚本

set -e

SERVICE_NAME="${options.serviceName}"
DEPLOY_PATH="${deployPath}"
BACKUP_PATH="${backupPath}"

log_info() {
    echo "[INFO] $1"
}

log_error() {
    echo "[ERROR] $1"
}

log_info "开始回滚 \\${SERVICE_NAME}..."

# 查找最新的备份
if [ ! -d "\\${BACKUP_PATH}" ]; then
    log_error "没有找到备份目录"
    exit 1
fi

BACKUP_FILE=$(ls -1t "\\${BACKUP_PATH}/${options.serviceName}_backup_"*.tar.gz 2>/dev/null | head -1)

if [ -z "\\${BACKUP_FILE}" ]; then
    log_error "没有找到备份文件"
    exit 1
fi

log_info "使用备份: \\${BACKUP_FILE}"

# 停止服务
${this.generateStopCommand(options)}

# 恢复备份
cd "\\${DEPLOY_PATH}"
rm -rf current
tar xzf "\\${BACKUP_FILE}"

# 重新启动服务
${this.generateStartCommand(options)}

log_info "回滚完成！"
`,
      format: 'sh',
    });

    // 停止脚本
    configFiles.push({
      path: 'stop.sh',
      content: `#!/bin/bash
# 停止服务脚本

SERVICE_NAME="${options.serviceName}"

${this.generateStopCommand(options)}

echo "服务已停止"
`,
      format: 'sh',
    });

    // 状态检查脚本
    configFiles.push({
      path: 'status.sh',
      content: `#!/bin/bash
# 状态检查脚本

SERVICE_NAME="${options.serviceName}"
DEPLOY_PATH="${deployPath}"

${this.generateStatusCheck(options)}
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
   * 执行 Shell 部署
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
    const deployPath = `/opt/apps/${config.options.serviceName}`;
    const tempDir = `/tmp/deploy_${deployId}`;

    try {
      await ssh.connect();

      // 步骤 1: 创建临时目录
      steps.push({
        id: 'step-1',
        name: '准备工作目录',
        status: DeployStepStatus.RUNNING,
        startedAt: Date.now(),
      });

      const mkdirResult = await ssh.executeCommand(`mkdir -p ${tempDir}`);
      if (!mkdirResult.success) {
        steps[0].status = DeployStepStatus.FAILED;
        steps[0].completedAt = Date.now();
        steps[0].error = mkdirResult.stderr;
        return {
          success: false,
          deployId,
          status: DeployStatus.FAILED,
          message: '创建临时目录失败',
          startedAt,
          completedAt: Date.now(),
          duration: Date.now() - startedAt,
          steps,
        };
      }

      steps[0].status = DeployStepStatus.COMPLETED;
      steps[0].completedAt = Date.now();

      // 步骤 2: 上传部署脚本
      steps.push({
        id: 'step-2',
        name: '上传部署脚本',
        status: DeployStepStatus.RUNNING,
        startedAt: Date.now(),
      });

      for (const configFile of config.configFiles) {
        const remotePath = `${tempDir}/${configFile.path}`;
        const escapedContent = configFile.content.replace(/'/g, "'\\''");
        const writeResult = await ssh.executeCommand(
          `cat > '${remotePath}' << 'EOF'\n${escapedContent}\nEOF`
        );
        if (!writeResult.success) {
          steps[1].status = DeployStepStatus.FAILED;
          steps[1].completedAt = Date.now();
          steps[1].error = writeResult.stderr;
          return {
            success: false,
            deployId,
            status: DeployStatus.FAILED,
            message: `写入文件 ${configFile.path} 失败`,
            startedAt,
            completedAt: Date.now(),
            duration: Date.now() - startedAt,
            steps,
          };
        }
        // 添加执行权限
        if (configFile.format === 'sh') {
          await ssh.executeCommand(`chmod +x '${remotePath}'`);
        }
      }

      steps[1].status = DeployStepStatus.COMPLETED;
      steps[1].completedAt = Date.now();

      // 步骤 3: 执行部署脚本
      steps.push({
        id: 'step-3',
        name: '执行部署',
        status: DeployStepStatus.RUNNING,
        startedAt: Date.now(),
      });

      const deployResult = await ssh.executeCommand(`cd ${tempDir} && bash deploy.sh`);
      steps[2].output = deployResult.stdout;
      output += deployResult.stdout;

      if (!deployResult.success) {
        steps[2].status = DeployStepStatus.FAILED;
        steps[2].completedAt = Date.now();
        steps[2].error = deployResult.stderr;
        return {
          success: false,
          deployId,
          status: DeployStatus.FAILED,
          message: '部署脚本执行失败',
          startedAt,
          completedAt: Date.now(),
          duration: Date.now() - startedAt,
          output,
          steps,
        };
      }

      steps[2].status = DeployStepStatus.COMPLETED;
      steps[2].completedAt = Date.now();

      // 步骤 4: 验证部署
      steps.push({
        id: 'step-4',
        name: '验证部署',
        status: DeployStepStatus.RUNNING,
        startedAt: Date.now(),
      });

      const verifyResult = await ssh.executeCommand(`cd ${tempDir} && bash status.sh`);
      steps[3].output = verifyResult.stdout;
      output += `\n状态检查:\n${verifyResult.stdout}`;

      steps[3].status = DeployStepStatus.COMPLETED;
      steps[3].completedAt = Date.now();

      // 保存部署状态
      this.deployStates.set(deployId, {
        config,
        deployPath,
        backupPath: `/opt/apps/backups/${config.options.serviceName}`,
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
            id: 'deploy-path',
            name: '部署路径',
            type: 'text',
            content: deployPath,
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
   * 验证 Shell 部署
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

      // 检查部署目录是否存在
      const dirCheck = await ssh.executeCommand(`test -d ${state.deployPath}/current && echo "exists" || echo "missing"`);
      checks.push({
        name: '部署目录',
        passed: dirCheck.stdout.trim() === 'exists',
        message: dirCheck.stdout.trim() === 'exists' ? '部署目录存在' : '部署目录不存在',
      });

      // 检查 current 软链接
      const linkCheck = await ssh.executeCommand(`test -L ${state.deployPath}/current && echo "link" || echo "nolink"`);
      checks.push({
        name: 'Current 链接',
        passed: linkCheck.stdout.trim() === 'link',
        message: linkCheck.stdout.trim() === 'link' ? 'current 软链接正常' : 'current 不是软链接',
      });

      // 检查进程（如果配置了健康检查）
      if (state.config.options.healthCheck) {
        const hc = state.config.options.healthCheck;
        if (hc.type === 'tcp' && hc.port) {
          const portCheck = await ssh.executeCommand(
            `nc -z 127.0.0.1 ${hc.port} 2>/dev/null && echo "open" || echo "closed"`
          );
          checks.push({
            name: '端口监听',
            passed: portCheck.stdout.trim() === 'open',
            message: portCheck.stdout.trim() === 'open' ? `端口 ${hc.port} 开放` : `端口 ${hc.port} 未开放`,
          });
        } else if (hc.type === 'http' && hc.port && hc.path) {
          const httpCheck = await ssh.executeCommand(
            `curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:${hc.port}${hc.path} 2>/dev/null || echo "000"`
          );
          const code = httpCheck.stdout.trim();
          checks.push({
            name: 'HTTP 健康检查',
            passed: code.startsWith('2'),
            message: code.startsWith('2') ? `HTTP 响应: ${code}` : `HTTP 响应: ${code}`,
            details: { statusCode: code },
          });
        }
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
   * 回滚 Shell 部署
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
    const tempDir = `/tmp/rollback_${deployId}`;

    try {
      await ssh.connect();

      // 创建临时目录
      await ssh.executeCommand(`mkdir -p ${tempDir}`);

      // 生成并上传回滚脚本
      const rollbackScript = `#!/bin/bash
SERVICE_NAME="${state.config.options.serviceName}"
DEPLOY_PATH="${state.deployPath}"
BACKUP_PATH="${state.backupPath}"

echo "开始回滚..."

# 查找最新的备份
BACKUP_FILE=$(ls -1t "\\${BACKUP_PATH}/${state.config.options.serviceName}_backup_"*.tar.gz 2>/dev/null | head -1)

if [ -z "\\${BACKUP_FILE}" ]; then
    echo "没有找到备份文件"
    exit 1
fi

echo "使用备份: \\${BACKUP_FILE}"

# 停止服务
${this.generateStopCommand(state.config.options)}

# 恢复备份
cd "\\${DEPLOY_PATH}"
rm -rf current
tar xzf "\\${BACKUP_FILE}"

# 重新启动服务
${this.generateStartCommand(state.config.options)}

echo "回滚完成！"
`;

      const escapedScript = rollbackScript.replace(/'/g, "'\\''");
      await ssh.executeCommand(`cat > '${tempDir}/rollback.sh' << 'EOF'\n${escapedScript}\nEOF`);
      await ssh.executeCommand(`chmod +x '${tempDir}/rollback.sh'`);

      // 执行回滚
      const result = await ssh.executeCommand(`cd ${tempDir} && bash rollback.sh`);

      if (!result.success) {
        return {
          success: false,
          deployId,
          message: `回滚失败: ${result.stderr}`,
          startedAt,
          completedAt: Date.now(),
        };
      }

      // 清理临时目录
      await ssh.executeCommand(`rm -rf ${tempDir}`);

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

      // 检查部署目录
      const dirCheck = await ssh.executeCommand(`test -d ${state.deployPath}/current && echo "ok" || echo "missing"`);

      let status: DeployStatus;
      let message: string;
      let progress = 0;

      if (dirCheck.stdout.trim() === 'ok') {
        status = DeployStatus.COMPLETED;
        message = '部署目录正常';
        progress = 100;
      } else {
        status = DeployStatus.FAILED;
        message = '部署目录不存在';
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
   * 获取 Shell 部署模板
   */
  async getTemplates(): Promise<DeployTemplate[]> {
    return [
      {
        id: 'shell-static',
        name: '静态网站模板',
        description: '部署静态网站到 Nginx/Apache 目录',
        pluginType: DeployPluginType.SHELL,
        category: 'Web 应用',
        tags: ['static', 'nginx', 'apache', 'html'],
        defaultOptions: {
          environment: 'production',
          customConfig: {
            deployType: 'static',
            webRoot: '/var/www/html',
            archiveUrl: '',
          },
          healthCheck: {
            type: 'http',
            path: '/',
            port: 80,
            initialDelaySeconds: 5,
            periodSeconds: 30,
          },
        },
        variables: [
          {
            name: 'serviceName',
            type: 'string',
            description: '服务名称',
            required: true,
          },
          {
            name: 'archiveUrl',
            type: 'string',
            description: '网站压缩包 URL (tar.gz/zip)',
            required: true,
          },
          {
            name: 'webRoot',
            type: 'string',
            description: 'Web 服务器根目录',
            default: '/var/www/html',
            required: true,
          },
        ],
        useCases: ['静态 HTML 网站', '单页应用 (SPA)', '文档网站'],
      },
      {
        id: 'shell-nodejs',
        name: 'Node.js 应用模板',
        description: '部署 Node.js 应用，使用 PM2 管理进程',
        pluginType: DeployPluginType.SHELL,
        category: 'Web 应用',
        tags: ['nodejs', 'npm', 'yarn', 'pm2'],
        defaultOptions: {
          environment: 'production',
          ports: [{ hostPort: 3000, containerPort: 3000, protocol: 'tcp' }],
          customConfig: {
            deployType: 'nodejs',
            buildCommand: 'npm install && npm run build',
            startCommand: 'npm start',
            usePM2: true,
          },
          healthCheck: {
            type: 'http',
            path: '/health',
            port: 3000,
            initialDelaySeconds: 30,
            periodSeconds: 10,
          },
        },
        variables: [
          {
            name: 'serviceName',
            type: 'string',
            description: '服务名称',
            required: true,
          },
          {
            name: 'repoUrl',
            type: 'string',
            description: 'Git 仓库地址',
            required: true,
          },
          {
            name: 'branch',
            type: 'string',
            description: 'Git 分支',
            default: 'main',
            required: true,
          },
          {
            name: 'port',
            type: 'number',
            description: '应用端口',
            default: 3000,
            required: true,
          },
        ],
        useCases: ['Express 应用', 'Koa 应用', 'NestJS 应用', 'Next.js 应用'],
      },
      {
        id: 'shell-systemd',
        name: 'Systemd 服务模板',
        description: '部署为 Systemd 服务的通用模板',
        pluginType: DeployPluginType.SHELL,
        category: '后台服务',
        tags: ['systemd', 'service', 'daemon'],
        defaultOptions: {
          environment: 'production',
          customConfig: {
            deployType: 'systemd',
            binaryPath: '',
            user: 'www-data',
            group: 'www-data',
            restart: 'always',
          },
          healthCheck: {
            type: 'tcp',
            port: 8080,
            initialDelaySeconds: 10,
            periodSeconds: 30,
          },
        },
        variables: [
          {
            name: 'serviceName',
            type: 'string',
            description: '服务名称（systemd 服务名）',
            required: true,
          },
          {
            name: 'binaryUrl',
            type: 'string',
            description: '二进制文件下载地址',
            required: true,
          },
          {
            name: 'binaryPath',
            type: 'string',
            description: '二进制文件安装路径',
            default: '/usr/local/bin',
            required: true,
          },
          {
            name: 'port',
            type: 'number',
            description: '服务端口',
            default: 8080,
            required: true,
          },
          {
            name: 'user',
            type: 'string',
            description: '运行用户',
            default: 'www-data',
            required: true,
          },
        ],
        useCases: ['Go 应用', 'Rust 应用', 'Java 应用', '任意二进制服务'],
      },
    ];
  }

  /**
   * 生成部署步骤
   */
  private generateDeploySteps(options: DeployOptions): string {
    const customConfig = options.customConfig || {};
    const deployType = (customConfig.deployType as string) || 'generic';

    switch (deployType) {
      case 'static':
        const webRoot = (customConfig.webRoot as string) || '/var/www/html';
        const archiveUrl = (customConfig.archiveUrl as string) || '';
        if (archiveUrl) {
          return `# 下载并解压网站文件
log_info "下载网站文件..."
cd "\\${DEPLOY_PATH}/releases/\\${TIMESTAMP}"
if [[ "\\${archiveUrl}" == *.tar.gz || "\\${archiveUrl}" == *.tgz ]]; then
    curl -L "\\${archiveUrl}" | tar xz --strip-components=1
elif [[ "\\${archiveUrl}" == *.zip ]]; then
    curl -L -o archive.zip "\\${archiveUrl}"
    unzip -q archive.zip
    rm archive.zip
else
    echo "不支持的文件格式"
    exit 1
fi`;
        }
        return `# 请将网站文件放置到: \\${DEPLOY_PATH}/releases/\\${TIMESTAMP}`;

      case 'nodejs':
        const repoUrl = (customConfig.repoUrl as string) || '';
        const branch = (customConfig.branch as string) || 'main';
        const buildCommand = (customConfig.buildCommand as string) || 'npm install && npm run build';
        const usePM2 = (customConfig.usePM2 as boolean) !== false;

        return `# 克隆代码
log_info "克隆代码..."
git clone --depth 1 --branch "\\${branch}" "\\${repoUrl}" "\\${DEPLOY_PATH}/releases/\\${TIMESTAMP}"

cd "\\${DEPLOY_PATH}/releases/\\${TIMESTAMP}"

# 安装依赖和构建
log_info "安装依赖..."
${buildCommand}

${usePM2 ? `# PM2 配置
cat > ecosystem.config.js << 'PM2EOF'
module.exports = {
  apps: [{
    name: "${options.serviceName}",
    script: "npm",
    args: "start",
    cwd: "${deployPath}/current",
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: "1G",
    env: {
      NODE_ENV: "production"
    }
  }]
}
PM2EOF` : ''}`;

      case 'systemd':
        const binaryUrl = (customConfig.binaryUrl as string) || '';
        const binaryPath = (customConfig.binaryPath as string) || '/usr/local/bin';
        const user = (customConfig.user as string) || 'www-data';
        const group = (customConfig.group as string) || user;
        const restart = (customConfig.restart as string) || 'always';

        return `# 下载二进制文件
log_info "下载二进制文件..."
cd "\\${DEPLOY_PATH}/releases/\\${TIMESTAMP}"
curl -L -o app "\\${binaryUrl}"
chmod +x app

# 创建 systemd 服务文件
cat > "/tmp/${options.serviceName}.service" << SYSTEMDEOF
[Unit]
Description=${options.serviceName}
After=network.target

[Service]
Type=simple
User=${user}
Group=${group}
WorkingDirectory=${deployPath}/current
ExecStart=${binaryPath}/${options.serviceName}
Restart=${restart}

[Install]
WantedBy=multi-user.target
SYSTEMDEOF`;

      default:
        return `# 通用部署步骤
# 请在此处添加自定义部署逻辑
log_info "执行自定义部署步骤..."

# 例如：
# 1. 下载应用包
# 2. 解压文件
# 3. 配置环境变量
# 4. 设置权限`;
    }
  }

  /**
   * 生成启动命令
   */
  private generateStartCommand(options: DeployOptions): string {
    const customConfig = options.customConfig || {};
    const deployType = (customConfig.deployType as string) || 'generic';

    switch (deployType) {
      case 'static':
        return `# 重启 Web 服务器（可选）
# systemctl reload nginx 2>/dev/null || true
# systemctl reload apache2 2>/dev/null || true
log_info "静态文件部署完成"`;

      case 'nodejs':
        const usePM2 = (customConfig.usePM2 as boolean) !== false;
        if (usePM2) {
          return `log_info "启动/重启 PM2 服务..."
cd "\\${DEPLOY_PATH}/current"
if pm2 describe "${options.serviceName}" >/dev/null 2>&1; then
    pm2 restart ecosystem.config.js
else
    pm2 start ecosystem.config.js
    pm2 save
fi`;
        }
        return `log_info "启动服务..."
cd "\\${DEPLOY_PATH}/current"
npm start &`;

      case 'systemd':
        return `log_info "安装并启动 systemd 服务..."
cp "/tmp/${options.serviceName}.service" "/etc/systemd/system/"
systemctl daemon-reload
systemctl enable "${options.serviceName}"
systemctl restart "${options.serviceName}"`;

      default:
        return `log_info "请配置启动命令..."
# 自定义启动命令`;
    }
  }

  /**
   * 生成停止命令
   */
  private generateStopCommand(options: DeployOptions): string {
    const customConfig = options.customConfig || {};
    const deployType = (customConfig.deployType as string) || 'generic';

    switch (deployType) {
      case 'nodejs':
        const usePM2 = (customConfig.usePM2 as boolean) !== false;
        if (usePM2) {
          return `pm2 stop "${options.serviceName}" 2>/dev/null || true`;
        }
        return `# 停止 Node.js 进程
pkill -f "${options.serviceName}" 2>/dev/null || true`;

      case 'systemd':
        return `systemctl stop "${options.serviceName}" 2>/dev/null || true`;

      default:
        return `# 停止服务
pkill -f "${options.serviceName}" 2>/dev/null || true`;
    }
  }

  /**
   * 生成状态检查脚本
   */
  private generateStatusCheck(options: DeployOptions): string {
    const customConfig = options.customConfig || {};
    const deployType = (customConfig.deployType as string) || 'generic';

    switch (deployType) {
      case 'nodejs':
        const usePM2 = (customConfig.usePM2 as boolean) !== false;
        if (usePM2) {
          return `pm2 describe "${options.serviceName}" 2>/dev/null || echo "Service not found"`;
        }
        break;

      case 'systemd':
        return `systemctl status "${options.serviceName}" 2>/dev/null || echo "Service not found"`;
    }

    return `# 状态检查
echo "Service: ${options.serviceName}"
echo "Deploy path: ${deployPath}"
if [ -d "${deployPath}/current" ]; then
    echo "Status: Deployed"
    ls -la "${deployPath}/current"
else
    echo "Status: Not deployed"
fi`;
  }
}
