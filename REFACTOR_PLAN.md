# ops-claude 重构计划

## 项目概述

将 Claude Code 重构为 **ops-claude** - 一个完整的服务器端运维系统，提供：
- Web UI (React 前端)
- SSH 服务器连接管理
- **通用化服务自动部署** (Docker/K8s/Ansible/Terraform/Shell 等)
- 系统监控和日志查看
- AI 智能诊断和排障
- 服务健康检查和告警

## 技术栈

- **后端**: Node.js + TypeScript + Express
- **前端**: React + TypeScript
- **AI 集成**: Anthropic Claude (保留多提供商支持)
- **SSH**: ssh2/node-ssh
- **部署引擎**: 可扩展的插件化架构 (支持 Docker/K8s/Ansible/Terraform/Shell 等)
- **数据库**: SQLite (轻量级，可选)

## 项目结构

```
ops-claude/
├── backend/                 # 后端服务
│   ├── src/
│   │   ├── api/            # API 路由
│   │   ├── services/       # 业务逻辑
│   │   │   ├── ssh/        # SSH 连接管理
│   │   │   ├── deploy/     # 通用部署引擎
│   │   │   │   ├── plugins/  # 部署插件
│   │   │   │   │   ├── docker.ts
│   │   │   │   │   ├── k8s.ts
│   │   │   │   │   ├── ansible.ts
│   │   │   │   │   ├── terraform.ts
│   │   │   │   │   └── shell.ts
│   │   │   │   └── engine.ts  # 部署引擎核心
│   │   │   ├── monitor/    # 监控服务
│   │   │   ├── diagnosis/  # 智能诊断
│   │   │   └── alert/      # 告警服务
│   │   ├── models/         # 数据模型
│   │   ├── types/          # 类型定义
│   │   ├── utils/          # 工具函数
│   │   └── index.ts        # 入口点
│   ├── package.json
│   └── tsconfig.json
├── frontend/                # React 前端
│   ├── src/
│   │   ├── components/     # UI 组件
│   │   ├── pages/          # 页面
│   │   ├── services/       # API 客户端
│   │   ├── state/          # 状态管理
│   │   ├── types/          # 类型定义
│   │   └── App.tsx
│   ├── package.json
│   └── vite.config.ts
├── shared/                  # 共享类型和常量
│   ├── types.ts
│   └── constants.ts
└── README.md
```

## 重构阶段

### Phase 1: 项目初始化和清理

**目标**: 创建新项目结构，清理不需要的代码

1. 创建新的项目目录结构
2. 设置 Node.js + TypeScript 环境
3. 从现有代码中提取可复用模块：
   - ✅ QueryEngine.ts (LLM 查询引擎)
   - ✅ ops-troubleshooter/src/server/ssh.ts (SSH 连接)
   - ✅ ops-troubleshooter/src/diagnosis/engine.ts (诊断引擎)
   - ✅ ops-troubleshooter/src/types/ (类型定义)
   - ✅ ops-troubleshooter/src/constants/opsPrompts.ts (系统提示词)
4. 删除的模块：
   - ❌ 终端 UI 相关 (Ink, 终端组件)
   - ❌ 原代码编辑工具 (FileEditTool, FileReadTool 等)
   - ❌ Claude Code 专用功能 (MCP, IDE 桥接等)
   - ❌ 遥测相关 (OpenTelemetry, GrowthBook, Sentry)

### Phase 2: 后端核心服务

**目标**: 构建后端 API 和核心服务

1. **SSH 服务** (`backend/src/services/ssh/`)
   - 服务器连接管理
   - 会话池管理
   - 命令执行封装
   - 文件传输

2. **通用部署引擎** (`backend/src/services/deploy/`)
   - **插件化架构** - 支持多种部署方式
     - Docker 插件 - 容器生命周期管理、镜像管理、Compose 支持
     - Kubernetes 插件 - 集群连接、Deployment/Service 管理、Helm 支持
     - Ansible 插件 - Playbook 执行、剧本管理
     - Terraform 插件 - 基础设施即代码
     - Shell 插件 - 自定义脚本执行
   - **部署模板系统** - 预定义常用服务模板
   - **依赖检测** - 自动检测和安装部署依赖
   - **状态追踪** - 部署进度和状态管理
   - **回滚机制** - 部署失败自动回滚

3. **监控服务** (`backend/src/services/monitor/`)
   - 系统指标采集 (CPU, 内存, 磁盘, 网络)
   - 日志收集和查询
   - 实时数据推送 (WebSocket)

4. **诊断服务** (`backend/src/services/diagnosis/`)
   - 基于现有诊断引擎
   - 集成 LLM 进行根因分析
   - 自动修复建议

5. **告警服务** (`backend/src/services/alert/`)
   - 告警规则配置
   - 通知渠道 (邮件, Slack, Webhook)
   - 告警历史

### Phase 3: API 层

**目标**: RESTful API 和 WebSocket

1. **认证 API**
   - 用户登录/登出
   - API Key 管理

2. **服务器 API**
   - `GET /api/servers` - 服务器列表
   - `POST /api/servers` - 添加服务器
   - `PUT /api/servers/:id` - 更新服务器
   - `DELETE /api/servers/:id` - 删除服务器
   - `POST /api/servers/:id/connect` - 连接服务器

3. **部署 API**
   - `POST /api/deploy` - 通用部署接口
   - `GET /api/deploy/plugins` - 获取可用部署插件
   - `GET /api/deploy/templates` - 获取部署模板
   - `POST /api/deploy/:pluginId/deploy` - 特定插件部署
   - `GET /api/deploy/status/:id` - 部署状态
   - `POST /api/deploy/rollback/:id` - 回滚部署

4. **监控 API**
   - `GET /api/monitor/:serverId/metrics` - 获取指标
   - `GET /api/monitor/:serverId/logs` - 查询日志
   - `WS /api/monitor/ws` - 实时监控 WebSocket

5. **诊断 API**
   - `POST /api/diagnose/run` - 执行诊断
   - `GET /api/diagnose/history` - 诊断历史
   - `POST /api/diagnose/fix` - 应用修复

### Phase 4: 前端开发

**目标**: React Web UI

1. **项目初始化**
   - Vite + React + TypeScript
   - UI 组件库 (Ant Design / Mantine / ShadCN)
   - 状态管理 (Zustand / Redux Toolkit)

2. **页面结构**
   - `/` - 仪表板 (概览)
   - `/servers` - 服务器管理
   - `/deploy` - 部署中心
   - `/monitor` - 监控面板
   - `/diagnose` - 智能诊断
   - `/alerts` - 告警中心

3. **核心组件**
   - ServerList - 服务器列表
   - Terminal - Web 终端
   - MetricChart - 指标图表
   - LogViewer - 日志查看器
   - DeploymentWizard - 部署向导
   - AlertBanner - 告警提示

### Phase 5: AI 集成

**目标**: 全自动部署和智能排障

1. **部署助手**
   - 自然语言描述 → 自动选择部署方式和生成方案
   - 支持多种部署工具的配置生成 (Dockerfile/docker-compose/K8s manifests/Ansible playbooks 等)
   - 依赖检测和配置推荐
   - 部署模板智能推荐

2. **智能诊断**
   - 异常检测和自动触发诊断
   - 多维度根因分析
   - 自动修复脚本生成
   - 知识库学习和更新

3. **对话界面**
   - 自然语言交互
   - 操作确认和回滚
   - 操作历史记录

### Phase 6: 测试和优化

**目标**: 完善测试和用户体验

1. 单元测试
2. 集成测试
3. 文档编写
4. 性能优化
5. 安全加固

## 可复用代码清单

### 从 ops-troubleshooter/ 复用:

1. **SSH 连接** - `src/server/ssh.ts`
   - SSHConnection 类
   - 命令执行
   - 文件传输

2. **诊断引擎** - `src/diagnosis/engine.ts`
   - DiagnosisEngine 类
   - 症状检测
   - 原因分析

3. **类型定义** - `src/types/`
   - ServerConfig
   - CommandResult
   - Diagnosis 相关类型

4. **系统提示词** - `src/constants/opsPrompts.ts`
   - 运维专家提示词
   - 命令参考
   - 故障场景

### 从原 Claude Code 复用:

1. **QueryEngine** - `src/QueryEngine.ts`
   - LLM 查询协调
   - 多提供商支持 (Anthropic, OpenAI, Bedrock, Vertex, Foundry)

2. **Tool 框架** - `src/Tool.ts`
   - 工具定义和注册模式
   - 可改造为后端服务

## 删除的代码清单

- ❌ 所有 Ink/终端 UI 组件
- ❌ 文件编辑工具 (FileEditTool, FileReadTool, FileWriteTool, GlobTool, GrepTool)
- ❌ MCP 相关
- ❌ IDE 桥接 (bridge/)
- ❌ 语音相关 (voice/)
- ❌ 遥测 (OpenTelemetry, GrowthBook, Sentry)
- ❌ 插件系统 (plugins/)
- ❌ 技能系统 (skills/)
- ❌ 工作流系统 (保留诊断工作流，删除其他)
- ❌ Git 集成
- ❌ 团队协作相关

## 下一步行动

1. 确认此计划
2. 开始 Phase 1: 项目初始化和清理
3. 逐步实现各阶段
