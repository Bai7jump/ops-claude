# ops-claude

服务器端运维系统，提供 SSH 管理、通用化服务部署、监控、智能诊断等功能。

## 功能特性

- 🌐 **Web UI** - React 前端界面
- 🔌 **SSH 管理** - 多服务器连接和会话管理
- 🚀 **通用部署引擎** - 插件化架构，支持 Docker/K8s/Ansible/Terraform/Shell
- 📊 **系统监控** - 实时指标采集和日志查看
- 🤖 **智能诊断** - AI 驱动的故障诊断和修复建议
- 🔔 **告警中心** - 灵活的告警规则和通知

## 技术栈

- **后端**: Node.js + TypeScript + Express
- **前端**: React + TypeScript
- **AI**: Anthropic Claude (多提供商支持)
- **SSH**: ssh2/node-ssh

## 快速开始

### 后端

```bash
cd backend
npm install
npm run dev
```

### 前端

```bash
cd frontend
npm install
npm run dev
```

## 项目结构

```
ops-claude/
├── backend/          # Node.js 后端
├── frontend/         # React 前端
└── shared/           # 共享类型和常量
```

## 文档

详见 [REFACTOR_PLAN.md](./REFACTOR_PLAN.md) 了解重构计划和详细设计。
