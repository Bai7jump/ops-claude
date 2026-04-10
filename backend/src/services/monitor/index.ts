import { EventEmitter } from 'events';

export interface SystemMetrics {
  timestamp: number;
  cpu: {
    usage: number;
    cores: number;
    loadAverage: number[];
  };
  memory: {
    total: number;
    used: number;
    free: number;
    percentage: number;
  };
  disk: {
    total: number;
    used: number;
    free: number;
    percentage: number;
    mountPoint: string;
  }[];
  network: {
    interfaces: {
      name: string;
      rxBytes: number;
      txBytes: number;
      rxPackets: number;
      txPackets: number;
    }[];
  };
  process: {
    pid: number;
    uptime: number;
    memory: {
      rss: number;
      heapTotal: number;
      heapUsed: number;
      external: number;
    };
  };
}

export interface LogEntry {
  id: string;
  timestamp: number;
  level: 'debug' | 'info' | 'warn' | 'error' | 'fatal';
  source: string;
  message: string;
  metadata?: Record<string, any>;
}

export interface Alert {
  id: string;
  timestamp: number;
  level: 'info' | 'warning' | 'critical';
  source: string;
  message: string;
  resolved: boolean;
  resolvedAt?: number;
}

export class MonitorService extends EventEmitter {
  private metricsHistory: SystemMetrics[] = [];
  private logs: LogEntry[] = [];
  private alerts: Alert[] = [];
  private isCollecting = false;
  private collectionInterval: NodeJS.Timeout | null = null;
  private readonly maxMetricsHistory = 1000;
  private readonly maxLogs = 10000;
  private readonly maxAlerts = 1000;

  constructor() {
    super();
  }

  startCollection(intervalMs: number = 5000) {
    if (this.isCollecting) return;
    this.isCollecting = true;

    // 立即收集一次
    this.collectMetrics();

    this.collectionInterval = setInterval(() => {
      this.collectMetrics();
    }, intervalMs);

    this.log('info', 'monitor', 'Started metrics collection');
  }

  stopCollection() {
    if (!this.isCollecting) return;
    this.isCollecting = false;

    if (this.collectionInterval) {
      clearInterval(this.collectionInterval);
      this.collectionInterval = null;
    }

    this.log('info', 'monitor', 'Stopped metrics collection');
  }

  async collectMetrics(): Promise<SystemMetrics> {
    const os = await import('os');
    const fs = await import('fs/promises');

    const cpus = os.cpus();
    const totalMemory = os.totalmem();
    const freeMemory = os.freemem();

    // 计算 CPU 使用率
    let totalIdle = 0;
    let totalTick = 0;

    cpus.forEach(cpu => {
      for (const type in cpu.times) {
        totalTick += (cpu.times as any)[type];
      }
      totalIdle += cpu.times.idle;
    });

    const cpuUsage = 100 - ~~(100 * totalIdle / totalTick);

    // 获取磁盘信息（简化版）
    const disks: SystemMetrics['disk'] = [];
    try {
      // 这是一个简化实现，实际需要根据平台使用不同的命令
      disks.push({
        total: totalMemory,
        used: totalMemory - freeMemory,
        free: freeMemory,
        percentage: ((totalMemory - freeMemory) / totalMemory) * 100,
        mountPoint: '/'
      });
    } catch {
      // 忽略磁盘信息获取错误
    }

    const metrics: SystemMetrics = {
      timestamp: Date.now(),
      cpu: {
        usage: cpuUsage,
        cores: cpus.length,
        loadAverage: os.loadavg()
      },
      memory: {
        total: totalMemory,
        used: totalMemory - freeMemory,
        free: freeMemory,
        percentage: ((totalMemory - freeMemory) / totalMemory) * 100
      },
      disk: disks,
      network: {
        interfaces: [] // 简化实现
      },
      process: {
        pid: process.pid,
        uptime: process.uptime(),
        memory: process.memoryUsage()
      }
    };

    this.metricsHistory.push(metrics);

    // 限制历史记录大小
    if (this.metricsHistory.length > this.maxMetricsHistory) {
      this.metricsHistory = this.metricsHistory.slice(-this.maxMetricsHistory);
    }

    this.emit('metrics', metrics);
    this.checkAlerts(metrics);

    return metrics;
  }

  getMetrics(limit: number = 100): SystemMetrics[] {
    return this.metricsHistory.slice(-limit);
  }

  getLatestMetrics(): SystemMetrics | null {
    return this.metricsHistory[this.metricsHistory.length - 1] || null;
  }

  log(level: LogEntry['level'], source: string, message: string, metadata?: Record<string, any>) {
    const entry: LogEntry = {
      id: this.generateId(),
      timestamp: Date.now(),
      level,
      source,
      message,
      metadata
    };

    this.logs.push(entry);

    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs);
    }

    this.emit('log', entry);

    // 错误和致命错误触发告警
    if (level === 'error' || level === 'fatal') {
      this.alert(level === 'fatal' ? 'critical' : 'warning', source, message);
    }
  }

  getLogs(
    limit: number = 100,
    level?: LogEntry['level'],
    source?: string
  ): LogEntry[] {
    let filtered = this.logs;

    if (level) {
      filtered = filtered.filter(log => log.level === level);
    }

    if (source) {
      filtered = filtered.filter(log => log.source === source);
    }

    return filtered.slice(-limit);
  }

  alert(level: Alert['level'], source: string, message: string): Alert {
    const alert: Alert = {
      id: this.generateId(),
      timestamp: Date.now(),
      level,
      source,
      message,
      resolved: false
    };

    this.alerts.push(alert);

    if (this.alerts.length > this.maxAlerts) {
      this.alerts = this.alerts.slice(-this.maxAlerts);
    }

    this.emit('alert', alert);
    return alert;
  }

  resolveAlert(alertId: string): Alert | null {
    const alert = this.alerts.find(a => a.id === alertId);
    if (alert && !alert.resolved) {
      alert.resolved = true;
      alert.resolvedAt = Date.now();
      this.emit('alertResolved', alert);
    }
    return alert || null;
  }

  getAlerts(
    limit: number = 100,
    onlyUnresolved: boolean = false,
    level?: Alert['level']
  ): Alert[] {
    let filtered = this.alerts;

    if (onlyUnresolved) {
      filtered = filtered.filter(alert => !alert.resolved);
    }

    if (level) {
      filtered = filtered.filter(alert => alert.level === level);
    }

    return filtered.slice(-limit);
  }

  private checkAlerts(metrics: SystemMetrics) {
    // CPU 使用率告警
    if (metrics.cpu.usage > 90) {
      this.alert('critical', 'cpu', `High CPU usage: ${metrics.cpu.usage.toFixed(1)}%`);
    } else if (metrics.cpu.usage > 75) {
      this.alert('warning', 'cpu', `Elevated CPU usage: ${metrics.cpu.usage.toFixed(1)}%`);
    }

    // 内存使用率告警
    if (metrics.memory.percentage > 95) {
      this.alert('critical', 'memory', `High memory usage: ${metrics.memory.percentage.toFixed(1)}%`);
    } else if (metrics.memory.percentage > 80) {
      this.alert('warning', 'memory', `Elevated memory usage: ${metrics.memory.percentage.toFixed(1)}%`);
    }
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}

// 单例导出
export const monitorService = new MonitorService();
