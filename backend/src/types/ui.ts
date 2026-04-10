/**
 * UI 组件类型定义
 */

import { Severity } from './diagnosis.js';

// 服务器状态
export enum ServerStatus {
  ONLINE = 'online',
  OFFLINE = 'offline',
  WARNING = 'warning',
  ERROR = 'error',
  UNKNOWN = 'unknown',
}

// 服务器信息
export interface ServerInfo {
  id: string;
  name: string;
  hostname: string;
  port: number;
  status: ServerStatus;
  lastCheck?: number;
  labels?: string[];
  metadata?: Record<string, unknown>;
}

// 日志级别
export enum LogLevel {
  DEBUG = 'debug',
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error',
  FATAL = 'fatal',
}

// 日志条目
export interface LogItem {
  id: string;
  timestamp: number;
  level: LogLevel;
  source: string;
  message: string;
  metadata?: Record<string, unknown>;
}

// 告警类型
export enum AlertType {
  INFO = 'info',
  WARNING = 'warning',
  ERROR = 'error',
  SUCCESS = 'success',
}

// 告警条目
export interface Alert {
  id: string;
  type: AlertType;
  title: string;
  message: string;
  timestamp: number;
  severity?: Severity;
  acknowledged?: boolean;
  actionUrl?: string;
  actionLabel?: string;
}

// 侧边栏配置
export interface SidebarConfig {
  width: number;
  visible: boolean;
  position: 'left' | 'right';
}

// 日志查看器配置
export interface LogViewerConfig {
  autoScroll: boolean;
  showTimestamps: boolean;
  wrapLines: boolean;
  maxLines: number;
  filterLevel?: LogLevel;
  searchQuery?: string;
}
