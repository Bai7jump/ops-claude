/**
 * 智能诊断引擎
 * 基于症状、指标和日志进行智能故障诊断
 */

import * as DiagnosisTypes from '../../types/diagnosis';
const {
  Diagnosis,
  DiagnosisContext,
  DiagnosisRule,
  DiagnosisStatus,
  PossibleCause,
  Severity,
  Symptom,
  SymptomCategory,
  CauseCategory,
  MetricData,
  LogEntry,
  DiagnosisRequest,
} = DiagnosisTypes;

export interface DiagnosisEngineConfig {
  maxCauses?: number;
  minConfidence?: number;
  autoAnalyze?: boolean;
}

export interface DiagnosisSuggestion {
  id: string;
  title: string;
  description: string;
  steps: string[];
  confidence: number;
}

export interface RepairResult {
  success: boolean;
  message: string;
  output?: string;
}

export class DiagnosisEngine {
  private rules: DiagnosisRule[] = [];
  private config: Required<DiagnosisEngineConfig>;
  private symptomRegistry: Map<string, Symptom> = new Map();
  private causeRegistry: Map<string, PossibleCause> = new Map();
  private diagnosisHistory: Map<string, Diagnosis> = new Map();
  private activeDiagnoses: Set<string> = new Set();

  constructor(config: DiagnosisEngineConfig = {}) {
    this.config = {
      maxCauses: config.maxCauses ?? 5,
      minConfidence: config.minConfidence ?? 0.1,
      autoAnalyze: config.autoAnalyze ?? true,
    };
  }

  /**
   * 注册诊断规则
   */
  registerRule(rule: DiagnosisRule): void {
    this.rules.push(rule);
    this.rules.sort((a, b) => b.priority - a.priority);
  }

  /**
   * 注册症状定义
   */
  registerSymptom(symptom: Symptom): void {
    this.symptomRegistry.set(symptom.id, symptom);
  }

  /**
   * 注册可能的原因
   */
  registerCause(cause: PossibleCause): void {
    this.causeRegistry.set(cause.id, cause);
  }

  /**
   * 创建新的诊断会话
   */
  createDiagnosis(target: string): Diagnosis {
    const now = Date.now();
    return {
      id: `diagnosis-${now}-${Math.random().toString(36).substr(2, 9)}`,
      status: DiagnosisStatus.PENDING,
      target,
      symptoms: [],
      possibleCauses: [],
      createdAt: now,
      updatedAt: now,
      confidence: 0,
      serverId: target,
    };
  }

  /**
   * 从指标中检测症状
   */
  detectSymptomsFromMetrics(metrics: MetricData[]): Symptom[] {
    const symptoms: Symptom[] = [];

    for (const metric of metrics) {
      // CPU 使用率过高
      if (metric.name === 'cpu_usage' && metric.value > 80) {
        symptoms.push({
          id: 'high_cpu_usage',
          name: '高 CPU 使用率',
          description: `CPU 使用率达到 ${metric.value.toFixed(1)}%`,
          severity: metric.value > 90 ? Severity.CRITICAL : Severity.ERROR,
          category: SymptomCategory.PERFORMANCE,
          observable: true,
          detectedAt: Date.now(),
          source: metric.source,
          metadata: { metric },
        });
      }

      // 内存使用率过高
      if (metric.name === 'memory_usage' && metric.value > 80) {
        symptoms.push({
          id: 'high_memory_usage',
          name: '高内存使用率',
          description: `内存使用率达到 ${metric.value.toFixed(1)}%`,
          severity: metric.value > 90 ? Severity.CRITICAL : Severity.ERROR,
          category: SymptomCategory.PERFORMANCE,
          observable: true,
          detectedAt: Date.now(),
          source: metric.source,
          metadata: { metric },
        });
      }

      // 磁盘空间不足
      if (metric.name === 'disk_usage' && metric.value > 85) {
        symptoms.push({
          id: 'low_disk_space',
          name: '磁盘空间不足',
          description: `磁盘使用率达到 ${metric.value.toFixed(1)}%`,
          severity: metric.value > 95 ? Severity.CRITICAL : Severity.WARNING,
          category: SymptomCategory.STORAGE,
          observable: true,
          detectedAt: Date.now(),
          source: metric.source,
          metadata: { metric },
        });
      }

      // 响应时间过长
      if (metric.name === 'response_time' && metric.value > 1000) {
        symptoms.push({
          id: 'high_response_time',
          name: '响应时间过长',
          description: `平均响应时间 ${metric.value.toFixed(0)}ms`,
          severity: metric.value > 5000 ? Severity.CRITICAL : Severity.WARNING,
          category: SymptomCategory.PERFORMANCE,
          observable: true,
          detectedAt: Date.now(),
          source: metric.source,
          metadata: { metric },
        });
      }

      // 错误率过高
      if (metric.name === 'error_rate' && metric.value > 5) {
        symptoms.push({
          id: 'high_error_rate',
          name: '错误率过高',
          description: `错误率达到 ${metric.value.toFixed(1)}%`,
          severity: metric.value > 20 ? Severity.CRITICAL : Severity.ERROR,
          category: SymptomCategory.APPLICATION,
          observable: true,
          detectedAt: Date.now(),
          source: metric.source,
          metadata: { metric },
        });
      }
    }

    return symptoms;
  }

  /**
   * 从日志中检测症状
   */
  detectSymptomsFromLogs(logs: LogEntry[]): Symptom[] {
    const symptoms: Symptom[] = [];
    const errorCounts = new Map<string, number>();

    for (const log of logs) {
      if (log.level === 'error') {
        // 检测常见错误模式
        if (log.message.includes('Connection refused') || log.message.includes('ECONNREFUSED')) {
          errorCounts.set('connection_refused', (errorCounts.get('connection_refused') || 0) + 1);
        }
        if (log.message.includes('timeout') || log.message.includes('ETIMEDOUT')) {
          errorCounts.set('timeout', (errorCounts.get('timeout') || 0) + 1);
        }
        if (log.message.includes('OutOfMemory') || log.message.includes('OOM')) {
          errorCounts.set('out_of_memory', (errorCounts.get('out_of_memory') || 0) + 1);
        }
        if (log.message.includes('500') || log.message.includes('Internal Server Error')) {
          errorCounts.set('server_error', (errorCounts.get('server_error') || 0) + 1);
        }
      }
    }

    for (const [key, count] of errorCounts) {
      if (count >= 3) {
        switch (key) {
          case 'connection_refused':
            symptoms.push({
              id: 'connection_failures',
              name: '连接失败',
              description: `检测到 ${count} 次连接拒绝错误`,
              severity: Severity.ERROR,
              category: SymptomCategory.NETWORK,
              observable: true,
              detectedAt: Date.now(),
              metadata: { count },
            });
            break;
          case 'timeout':
            symptoms.push({
              id: 'timeout_errors',
              name: '超时错误',
              description: `检测到 ${count} 次超时错误`,
              severity: Severity.WARNING,
              category: SymptomCategory.NETWORK,
              observable: true,
              detectedAt: Date.now(),
              metadata: { count },
            });
            break;
          case 'out_of_memory':
            symptoms.push({
              id: 'out_of_memory',
              name: '内存溢出',
              description: '检测到 OOM 错误',
              severity: Severity.CRITICAL,
              category: SymptomCategory.SYSTEM,
              observable: true,
              detectedAt: Date.now(),
            });
            break;
          case 'server_error':
            symptoms.push({
              id: 'server_errors',
              name: '服务器错误',
              description: `检测到 ${count} 次 500 错误`,
              severity: Severity.ERROR,
              category: SymptomCategory.APPLICATION,
              observable: true,
              detectedAt: Date.now(),
              metadata: { count },
            });
            break;
        }
      }
    }

    return symptoms;
  }

  /**
   * 分析症状并找出可能的原因
   */
  analyzeSymptoms(symptoms: Symptom[]): PossibleCause[] {
    const causes: PossibleCause[] = [];
    const symptomIds = new Set(symptoms.map(s => s.id));

    // 预定义的原因分析规则
    const causeDefinitions: Omit<PossibleCause, 'probability'>[] = [
      {
        id: 'resource_exhaustion',
        name: '资源耗尽',
        description: 'CPU、内存或磁盘资源不足',
        category: CauseCategory.RESOURCE_EXHAUSTION,
        relatedSymptoms: ['high_cpu_usage', 'high_memory_usage', 'low_disk_space'],
      },
      {
        id: 'network_issues',
        name: '网络问题',
        description: '网络连接或配置问题',
        category: CauseCategory.NETWORK_ISSUE,
        relatedSymptoms: ['connection_failures', 'timeout_errors'],
      },
      {
        id: 'application_errors',
        name: '应用程序错误',
        description: '应用代码或配置错误',
        category: CauseCategory.SOFTWARE_BUG,
        relatedSymptoms: ['server_errors', 'high_error_rate'],
      },
      {
        id: 'performance_degradation',
        name: '性能下降',
        description: '系统响应变慢或吞吐量下降',
        category: CauseCategory.RESOURCE_EXHAUSTION,
        relatedSymptoms: ['high_response_time', 'high_cpu_usage'],
      },
    ];

    for (const def of causeDefinitions) {
      const matchedSymptoms = def.relatedSymptoms.filter(id => symptomIds.has(id));
      if (matchedSymptoms.length > 0) {
        const probability = matchedSymptoms.length / def.relatedSymptoms.length;
        causes.push({
          ...def,
          probability,
        });
      }
    }

    // 按概率排序并限制数量
    causes.sort((a, b) => b.probability - a.probability);
    return causes.slice(0, this.config.maxCauses);
  }

  /**
   * 执行完整的诊断流程
   */
  async diagnose(request: DiagnosisRequest): Promise<Diagnosis> {
    const context: DiagnosisContext = {
      target: request.serverId,
      symptoms: request.symptoms || [],
      metrics: request.metrics || [],
      logs: request.logs || [],
    };

    const diagnosis = this.createDiagnosis(context.target);
    this.diagnosisHistory.set(diagnosis.id, diagnosis);
    this.activeDiagnoses.add(diagnosis.id);

    diagnosis.status = DiagnosisStatus.ANALYZING;
    diagnosis.startedAt = Date.now();

    // 收集所有症状
    const metricSymptoms = this.detectSymptomsFromMetrics(context.metrics);
    const logSymptoms = this.detectSymptomsFromLogs(context.logs);
    const allSymptoms = [...metricSymptoms, ...logSymptoms, ...context.symptoms];

    // 去重
    const seen = new Set<string>();
    diagnosis.symptoms = allSymptoms.filter(s => {
      if (seen.has(s.id)) return false;
      seen.add(s.id);
      return true;
    });

    // 分析可能的原因
    diagnosis.possibleCauses = this.analyzeSymptoms(diagnosis.symptoms);

    // 计算置信度
    if (diagnosis.possibleCauses.length > 0) {
      diagnosis.confidence = diagnosis.possibleCauses[0].probability;
      if (diagnosis.confidence >= 0.6) {
        diagnosis.status = DiagnosisStatus.CONFIRMED;
        diagnosis.confirmedCause = diagnosis.possibleCauses[0];
      } else {
        diagnosis.status = DiagnosisStatus.PENDING;
      }
    }

    diagnosis.updatedAt = Date.now();
    this.activeDiagnoses.delete(diagnosis.id);
    return diagnosis;
  }

  /**
   * 获取诊断结果
   */
  getDiagnosis(id: string): Diagnosis | undefined {
    return this.diagnosisHistory.get(id);
  }

  /**
   * 获取诊断历史
   */
  getHistory(limit: number = 50): Diagnosis[] {
    return Array.from(this.diagnosisHistory.values())
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, limit);
  }

  /**
   * 获取诊断统计
   */
  getStats() {
    const all = Array.from(this.diagnosisHistory.values());
    const byStatus = new Map<string, number>();
    const bySeverity = new Map<string, number>();

    all.forEach(d => {
      byStatus.set(d.status, (byStatus.get(d.status) || 0) + 1);
      d.symptoms.forEach(s => {
        bySeverity.set(s.severity, (bySeverity.get(s.severity) || 0) + 1);
      });
    });

    return {
      total: all.length,
      byStatus: Object.fromEntries(byStatus),
      bySeverity: Object.fromEntries(bySeverity),
    };
  }

  /**
   * 获取建议的修复方案
   */
  async getSuggestions(diagnosisId: string): Promise<DiagnosisSuggestion[]> {
    const diagnosis = this.diagnosisHistory.get(diagnosisId);
    if (!diagnosis) {
      throw new Error(`Diagnosis ${diagnosisId} not found`);
    }

    const suggestions: DiagnosisSuggestion[] = [];

    if (diagnosis.confirmedCause) {
      const cause = diagnosis.confirmedCause;

      switch (cause.id) {
        case 'resource_exhaustion':
          suggestions.push({
            id: 'check-processes',
            title: '检查高资源占用进程',
            description: '查找并分析占用资源最多的进程',
            steps: ['运行 top/htop 查看进程', '识别异常进程', '分析进程日志'],
            confidence: 0.9,
          });
          suggestions.push({
            id: 'extend-resources',
            title: '扩展系统资源',
            description: '增加 CPU、内存或磁盘空间',
            steps: ['评估资源需求', '扩容资源', '验证效果'],
            confidence: 0.7,
          });
          break;

        case 'network_issues':
          suggestions.push({
            id: 'check-network',
            title: '检查网络连接',
            description: '验证网络配置和连接性',
            steps: ['ping 测试', '检查防火墙', '验证 DNS'],
            confidence: 0.85,
          });
          break;

        case 'application_errors':
          suggestions.push({
            id: 'check-logs',
            title: '检查应用日志',
            description: '获取详细的错误信息',
            steps: ['查看应用日志', '查找错误堆栈', '分析错误模式'],
            confidence: 0.9,
          });
          suggestions.push({
            id: 'rollback',
            title: '回滚最近变更',
            description: '恢复到之前的正常状态',
            steps: ['确认回滚点', '执行回滚', '验证功能'],
            confidence: 0.6,
          });
          break;
      }
    }

    return suggestions;
  }

  /**
   * 执行修复
   */
  async executeRepair(diagnosisId: string, suggestionId?: string): Promise<RepairResult> {
    const diagnosis = this.diagnosisHistory.get(diagnosisId);
    if (!diagnosis) {
      throw new Error(`Diagnosis ${diagnosisId} not found`);
    }

    // 这里是简化实现，实际应该根据 suggestionId 执行具体的修复操作
    return {
      success: false,
      message: 'Automatic repair not implemented yet',
    };
  }

  /**
   * 取消诊断
   */
  cancelDiagnosis(diagnosisId: string): boolean {
    if (this.activeDiagnoses.has(diagnosisId)) {
      const diagnosis = this.diagnosisHistory.get(diagnosisId);
      if (diagnosis) {
        diagnosis.status = DiagnosisStatus.CANCELLED;
        diagnosis.updatedAt = Date.now();
      }
      this.activeDiagnoses.delete(diagnosisId);
      return true;
    }
    return false;
  }

  /**
   * 获取推荐的解决方案（基于诊断结果）
   */
  getRecommendedSolutions(diagnosis: Diagnosis): string[] {
    const solutions: string[] = [];

    if (!diagnosis.confirmedCause) {
      solutions.push('收集更多诊断信息以确认问题根源');
      return solutions;
    }

    const cause = diagnosis.confirmedCause;

    switch (cause.id) {
      case 'resource_exhaustion':
        solutions.push('检查并终止占用资源过多的进程');
        solutions.push('考虑扩展系统资源（CPU/内存/磁盘）');
        solutions.push('优化应用程序资源使用');
        break;
      case 'network_issues':
        solutions.push('检查网络连接和防火墙规则');
        solutions.push('验证 DNS 配置');
        solutions.push('检查依赖服务是否正常运行');
        break;
      case 'application_errors':
        solutions.push('检查应用程序日志获取详细错误信息');
        solutions.push('验证应用配置是否正确');
        solutions.push('考虑回滚最近的部署');
        break;
      case 'performance_degradation':
        solutions.push('分析应用性能瓶颈');
        solutions.push('检查数据库查询性能');
        solutions.push('考虑启用缓存');
        break;
    }

    return solutions;
  }
}

export const diagnosisEngine = new DiagnosisEngine();
