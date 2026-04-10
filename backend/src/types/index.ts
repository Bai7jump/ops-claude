// 共享类型导出
export * from './diagnosis.js';
export * from './ui.js';
export * from './workflow.js';
export * from './deploy.js';

// 基础类型
export interface ServerConfig {
  id: string;
  name: string;
  host: string;
  port: number;
  username: string;
  password?: string;
  privateKeyPath?: string;
  passphrase?: string;
  tags?: string[];
  group?: string;
}

export interface SSHSession {
  id: string;
  serverId: string;
  connected: boolean;
  connectedAt: Date;
  lastActivityAt: Date;
}

export interface CommandResult {
  success: boolean;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  executedAt: Date;
  duration: number;
}

export interface FileTransferResult {
  success: boolean;
  localPath: string;
  remotePath: string;
  size?: number;
  error?: string;
}

export interface ServerGroup {
  id: string;
  name: string;
  servers: string[];
}

export interface OpsTool {
  id: string;
  name: string;
  description: string;
  category: string;
  commands: string[];
}
