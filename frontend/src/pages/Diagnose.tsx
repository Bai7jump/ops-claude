import React, { useState } from 'react';
import {
  Search,
  Activity,
  AlertTriangle,
  XCircle,
  ChevronRight,
  Clock,
  Play,
  RefreshCw,
  Wrench,
  Server,
} from 'lucide-react';
import {
  Diagnosis,
  Symptom,
  PossibleCause,
  Solution,
  Severity,
  SymptomCategory,
  CauseCategory,
  DiagnosisStatus,
  ValidationStatus,
} from '../types';

// 模拟数据
const mockSymptoms: Symptom[] = [
  {
    id: '1',
    name: 'CPU 使用率过高',
    description: 'CPU 使用率持续超过 80%',
    severity: Severity.WARNING,
    category: SymptomCategory.PERFORMANCE,
    observable: true,
    detectedAt: Date.now() - 300000,
    source: 'cpu metric',
  },
  {
    id: '2',
    name: '响应时间增加',
    description: 'API 平均响应时间从 100ms 增加到 500ms',
    severity: Severity.WARNING,
    category: SymptomCategory.PERFORMANCE,
    observable: true,
    detectedAt: Date.now() - 600000,
    source: 'access logs',
  },
  {
    id: '3',
    name: '内存使用率过高',
    description: '内存使用率超过 90%',
    severity: Severity.ERROR,
    category: SymptomCategory.SYSTEM,
    observable: true,
    detectedAt: Date.now() - 180000,
    source: 'memory metric',
  },
];

const mockPossibleCauses: PossibleCause[] = [
  {
    id: '1',
    name: '内存泄漏',
    description: '应用程序存在内存泄漏',
    category: CauseCategory.SOFTWARE_BUG,
    probability: 0.85,
    relatedSymptoms: ['3'],
    validationSteps: [
      {
        id: 'v1',
        description: '检查进程内存使用趋势',
        command: 'ps aux --sort=-%mem',
        status: ValidationStatus.NOT_STARTED,
      },
    ],
    solutions: ['s1'],
  },
  {
    id: '2',
    name: '数据库连接池耗尽',
    description: '数据库连接数达到上限',
    category: CauseCategory.RESOURCE_EXHAUSTION,
    probability: 0.65,
    relatedSymptoms: ['1', '2'],
    validationSteps: [
      {
        id: 'v2',
        description: '检查数据库连接数',
        command: 'netstat -an | grep ESTABLISHED | wc -l',
        status: ValidationStatus.NOT_STARTED,
      },
    ],
    solutions: ['s2'],
  },
  {
    id: '3',
    name: '日志文件过大',
    description: '日志文件占用大量磁盘 I/O',
    category: CauseCategory.CONFIGURATION,
    probability: 0.45,
    relatedSymptoms: ['1'],
    validationSteps: [
      {
        id: 'v3',
        description: '检查日志文件大小',
        command: 'du -h /var/log/',
        status: ValidationStatus.NOT_STARTED,
      },
    ],
    solutions: ['s3'],
  },
];

const mockSolutions: Solution[] = [
  {
    id: 's1',
    name: '重启应用程序',
    description: '重启应用程序释放内存',
    riskLevel: 'medium',
    steps: [
      { id: 'step1', description: '停止应用服务', command: 'systemctl stop app' },
      { id: 'step2', description: '等待 10 秒', command: 'sleep 10' },
      { id: 'step3', description: '启动应用服务', command: 'systemctl start app' },
    ],
  },
  {
    id: 's2',
    name: '增加连接池大小',
    description: '修改配置增加数据库连接池',
    riskLevel: 'low',
    steps: [
      { id: 'step1', description: '备份配置文件', command: 'cp config.json config.json.bak' },
      { id: 'step2', description: '修改连接池配置', command: 'sed -i "s/maxConnections: 10/maxConnections: 20/" config.json' },
      { id: 'step3', description: '重启服务', command: 'systemctl restart app' },
    ],
  },
  {
    id: 's3',
    name: '清理日志文件',
    description: '清理旧的日志文件',
    riskLevel: 'low',
    steps: [
      { id: 'step1', description: '查看当前日志文件大小', command: 'ls -lh /var/log/app/' },
      { id: 'step2', description: '清理 7 天前的日志', command: 'find /var/log/app/ -name "*.log" -mtime +7 -delete' },
      { id: 'step3', description: '配置日志轮转', command: 'logrotate -f /etc/logrotate.d/app' },
    ],
  },
];

const mockDiagnosis: Diagnosis = {
  id: 'd1',
  status: DiagnosisStatus.ANALYZING,
  target: 'app-01',
  symptoms: mockSymptoms,
  possibleCauses: mockPossibleCauses,
  createdAt: Date.now() - 1200000,
  updatedAt: Date.now(),
  confidence: 0.75,
};

const Diagnose: React.FC = () => {
  const [selectedServer, setSelectedServer] = useState('app-01');
  const [isDiagnosing, setIsDiagnosing] = useState(false);
  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(mockDiagnosis);
  const [selectedCause, setSelectedCause] = useState<string | null>(null);
  const [expandedSymptom, setExpandedSymptom] = useState<string | null>(null);

  const handleStartDiagnosis = () => {
    setIsDiagnosing(true);
    setTimeout(() => {
      setIsDiagnosing(false);
      setDiagnosis(mockDiagnosis);
    }, 3000);
  };

  const handleValidateCause = (causeId: string) => {
    setSelectedCause(causeId);
  };

  const handleApplySolution = (_solutionId: string) => {
    if (confirm('确定要执行此解决方案吗?')) {
      // 模拟执行
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'info':
        return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'warning':
        return 'bg-yellow-100 text-yellow-700 border-yellow-200';
      case 'error':
        return 'bg-red-100 text-red-700 border-red-200';
      case 'critical':
        return 'bg-red-200 text-red-800 border-red-300';
      default:
        return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'info':
        return <Activity className="w-5 h-5" />;
      case 'warning':
        return <AlertTriangle className="w-5 h-5" />;
      case 'error':
        return <XCircle className="w-5 h-5" />;
      case 'critical':
        return <AlertTriangle className="w-5 h-5" />;
      default:
        return <Activity className="w-5 h-5" />;
    }
  };

  const getProbabilityColor = (probability: number) => {
    if (probability >= 0.7) return 'text-red-600';
    if (probability >= 0.5) return 'text-yellow-600';
    return 'text-gray-600';
  };

  const getCategoryLabel = (category: string) => {
    const labels: Record<string, string> = {
      performance: '性能',
      network: '网络',
      storage: '存储',
      security: '安全',
      application: '应用',
      system: '系统',
      database: '数据库',
      configuration: '配置',
      resource_exhaustion: '资源耗尽',
      software_bug: '软件 Bug',
    };
    return labels[category] || category;
  };

  return (
    <div className="space-y-6">
      {/* 页面标题和操作 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">智能诊断</h1>
          <p className="text-gray-600 mt-1">AI 驱动的问题分析和解决方案</p>
        </div>
        <div className="flex items-center space-x-3">
          <select
            className="input"
            value={selectedServer}
            onChange={(e) => setSelectedServer(e.target.value)}
          >
            <option value="web-01">web-01</option>
            <option value="app-01">app-01</option>
            <option value="db-01">db-01</option>
          </select>
          <button
            onClick={handleStartDiagnosis}
            disabled={isDiagnosing}
            className="btn btn-primary flex items-center space-x-2"
          >
            {isDiagnosing ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>诊断中...</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                <span>开始诊断</span>
              </>
            )}
          </button>
        </div>
      </div>

      {!diagnosis ? (
        // 空状态
        <div className="card">
          <div className="card-body flex flex-col items-center justify-center py-12">
            <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mb-4">
              <Search className="w-10 h-10 text-gray-400" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">开始新的诊断</h3>
            <p className="text-gray-500 mb-6 text-center max-w-md">
              选择目标服务器，点击"开始诊断"按钮，AI 将自动分析系统状态并识别潜在问题。
            </p>
            <button onClick={handleStartDiagnosis} className="btn btn-primary">
              开始诊断
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* 诊断概览 */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="card">
              <div className="card-body">
                <p className="text-sm text-gray-500">目标服务器</p>
                <div className="flex items-center space-x-2 mt-2">
                  <Server className="w-5 h-5 text-blue-600" />
                  <span className="text-xl font-bold text-gray-900">{diagnosis.target}</span>
                </div>
              </div>
            </div>
            <div className="card">
              <div className="card-body">
                <p className="text-sm text-gray-500">检测到症状</p>
                <p className="text-xl font-bold text-yellow-600 mt-2">
                  {diagnosis.symptoms.length}
                </p>
              </div>
            </div>
            <div className="card">
              <div className="card-body">
                <p className="text-sm text-gray-500">可能原因</p>
                <p className="text-xl font-bold text-gray-900 mt-2">
                  {diagnosis.possibleCauses.length}
                </p>
              </div>
            </div>
            <div className="card">
              <div className="card-body">
                <p className="text-sm text-gray-500">置信度</p>
                <p className="text-xl font-bold text-blue-600 mt-2">
                  {(diagnosis.confidence * 100).toFixed(0)}%
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 症状列表 */}
            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-semibold text-gray-900">检测到的症状</h3>
              </div>
              <div className="card-body">
                <div className="space-y-3">
                  {diagnosis.symptoms.map((symptom) => (
                    <div
                      key={symptom.id}
                      className={`border rounded-lg p-4 ${getSeverityColor(symptom.severity)}`}
                    >
                      <div
                        className="flex items-center justify-between cursor-pointer"
                        onClick={() =>
                          setExpandedSymptom(
                            expandedSymptom === symptom.id ? null : symptom.id,
                          )
                        }
                      >
                        <div className="flex items-center space-x-3">
                          {getSeverityIcon(symptom.severity)}
                          <div>
                            <h4 className="font-medium">{symptom.name}</h4>
                            <p className="text-sm opacity-75">{symptom.description}</p>
                          </div>
                        </div>
                        <ChevronRight
                          className={`w-5 h-5 transition-transform ${
                            expandedSymptom === symptom.id ? 'rotate-90' : ''
                          }`}
                        />
                      </div>
                      {expandedSymptom === symptom.id && (
                        <div className="mt-4 pt-4 border-t border-opacity-20 border-current">
                          <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                              <span className="opacity-75">类别:</span>{' '}
                              {getCategoryLabel(symptom.category)}
                            </div>
                            <div>
                              <span className="opacity-75">来源:</span> {symptom.source}
                            </div>
                            <div className="col-span-2 flex items-center space-x-1">
                              <Clock className="w-4 h-4" />
                              <span className="opacity-75">
                                检测于: {new Date(symptom.detectedAt).toLocaleTimeString()}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 可能原因 */}
            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-semibold text-gray-900">可能的原因</h3>
              </div>
              <div className="card-body">
                <div className="space-y-4">
                  {diagnosis.possibleCauses
                    .sort((a, b) => b.probability - a.probability)
                    .map((cause) => (
                      <div
                        key={cause.id}
                        className={`border rounded-lg p-4 ${
                          selectedCause === cause.id
                            ? 'border-blue-500 bg-blue-50'
                            : 'border-gray-200'
                        }`}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center space-x-2 mb-2">
                              <h4 className="font-medium text-gray-900">{cause.name}</h4>
                              <span className={`font-bold ${getProbabilityColor(cause.probability)}`}>
                                {(cause.probability * 100).toFixed(0)}%
                              </span>
                            </div>
                            <p className="text-sm text-gray-600 mb-2">{cause.description}</p>
                            <div className="flex items-center space-x-4 text-sm">
                              <span className="badge badge-info">
                                {getCategoryLabel(cause.category)}
                              </span>
                              <span className="text-gray-500">
                                关联症状: {cause.relatedSymptoms.length}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="mt-4 flex items-center space-x-3">
                          <button
                            onClick={() => handleValidateCause(cause.id)}
                            className="btn btn-primary text-sm py-1 px-3"
                          >
                            验证
                          </button>
                          {cause.solutions && cause.solutions.length > 0 && (
                            <button className="btn btn-secondary text-sm py-1 px-3">
                              查看解决方案
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>

          {/* 推荐解决方案 */}
          <div className="card">
            <div className="card-header">
              <h3 className="text-lg font-semibold text-gray-900">推荐解决方案</h3>
            </div>
            <div className="card-body">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {mockSolutions.map((solution) => (
                  <div key={solution.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex items-center space-x-2 mb-3">
                      <Wrench className="w-5 h-5 text-blue-600" />
                      <h4 className="font-medium text-gray-900">{solution.name}</h4>
                    </div>
                    <p className="text-sm text-gray-600 mb-4">{solution.description}</p>
                    <div className="flex items-center justify-between mb-4">
                      <span
                        className={`badge ${
                          solution.riskLevel === 'high'
                            ? 'badge-danger'
                            : solution.riskLevel === 'medium'
                            ? 'badge-warning'
                            : 'badge-success'
                        }`}
                      >
                        风险: {solution.riskLevel === 'high' ? '高' : solution.riskLevel === 'medium' ? '中' : '低'}
                      </span>
                      <span className="text-sm text-gray-500">
                        步骤: {solution.steps.length}
                      </span>
                    </div>
                    <button
                      onClick={() => handleApplySolution(solution.id)}
                      className="w-full btn btn-primary"
                    >
                      执行方案
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default Diagnose;
