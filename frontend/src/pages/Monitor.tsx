import React, { useState } from 'react';
import { Activity, Cpu, HardDrive, Wifi, Server, Clock } from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
} from 'recharts';

// 模拟数据
const mockMetricData = [
  { time: '10:00', cpu: 45, memory: 60, disk: 45, network: 120 },
  { time: '10:05', cpu: 52, memory: 62, disk: 45, network: 135 },
  { time: '10:10', cpu: 48, memory: 58, disk: 45, network: 110 },
  { time: '10:15', cpu: 65, memory: 70, disk: 46, network: 180 },
  { time: '10:20', cpu: 72, memory: 75, disk: 46, network: 210 },
  { time: '10:25', cpu: 58, memory: 68, disk: 46, network: 150 },
  { time: '10:30', cpu: 50, memory: 62, disk: 46, network: 130 },
];

const mockProcesses = [
  { id: '1', name: 'nginx', cpu: 5.2, memory: 128, status: 'running' },
  { id: '2', name: 'node', cpu: 45.8, memory: 512, status: 'running' },
  { id: '3', name: 'postgres', cpu: 12.4, memory: 256, status: 'running' },
  { id: '4', name: 'redis', cpu: 3.1, memory: 64, status: 'running' },
];

const mockLogs = [
  { id: '1', time: '10:30:15', level: 'info', message: 'Request GET /api/health 200' },
  { id: '2', time: '10:30:12', level: 'warn', message: 'Slow query detected: 1.2s' },
  { id: '3', time: '10:30:10', level: 'error', message: 'Failed to connect to cache' },
  { id: '4', time: '10:30:05', level: 'info', message: 'User authenticated: user@example.com' },
  { id: '5', time: '10:30:00', level: 'info', message: 'Cron job started: backup' },
];

const mockServers = [
  { id: '1', name: 'web-01', cpu: 45, memory: 60, disk: 45, status: 'online' },
  { id: '2', name: 'app-01', cpu: 72, memory: 75, disk: 68, status: 'online' },
  { id: '3', name: 'db-01', cpu: 35, memory: 55, disk: 82, status: 'online' },
];

const Monitor: React.FC = () => {
  const [selectedServer, setSelectedServer] = useState('app-01');
  const [timeRange, setTimeRange] = useState('1h');

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'online':
        return 'bg-green-500';
      case 'warning':
        return 'bg-yellow-500';
      case 'offline':
        return 'bg-red-500';
      default:
        return 'bg-gray-400';
    }
  };

  const getLogLevelColor = (level: string) => {
    switch (level) {
      case 'info':
        return 'text-blue-600 bg-blue-50';
      case 'warn':
        return 'text-yellow-600 bg-yellow-50';
      case 'error':
        return 'text-red-600 bg-red-50';
      default:
        return 'text-gray-600 bg-gray-50';
    }
  };

  const getProgressColor = (value: number) => {
    if (value >= 80) return 'bg-red-500';
    if (value >= 60) return 'bg-yellow-500';
    return 'bg-green-500';
  };

  return (
    <div className="space-y-6">
      {/* 页面标题和操作 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">监控面板</h1>
          <p className="text-gray-600 mt-1">实时监控服务器性能和状态</p>
        </div>
        <div className="flex items-center space-x-3">
          <select
            className="input"
            value={selectedServer}
            onChange={(e) => setSelectedServer(e.target.value)}
          >
            {mockServers.map((server) => (
              <option key={server.id} value={server.name}>
                {server.name}
              </option>
            ))}
          </select>
          <select
            className="input"
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value)}
          >
            <option value="1h">最近 1 小时</option>
            <option value="6h">最近 6 小时</option>
            <option value="24h">最近 24 小时</option>
            <option value="7d">最近 7 天</option>
          </select>
        </div>
      </div>

      {/* 服务器状态卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {mockServers.map((server) => (
          <div key={server.id} className="card">
            <div className="card-body">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                    <Server className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">{server.name}</h3>
                    <div className="flex items-center space-x-2">
                      <div className={`w-2 h-2 rounded-full ${getStatusColor(server.status)}`} />
                      <span className="text-sm text-gray-500 capitalize">{server.status}</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="text-gray-500">CPU</span>
                    <span className="font-medium">{server.cpu}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full ${getProgressColor(server.cpu)}`}
                      style={{ width: `${server.cpu}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="text-gray-500">内存</span>
                    <span className="font-medium">{server.memory}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full ${getProgressColor(server.memory)}`}
                      style={{ width: `${server.memory}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="text-gray-500">磁盘</span>
                    <span className="font-medium">{server.disk}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full ${getProgressColor(server.disk)}`}
                      style={{ width: `${server.disk}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* 指标图表 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* CPU 使用率 */}
        <div className="card">
          <div className="card-header">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Cpu className="w-5 h-5 text-blue-600" />
                <h3 className="text-lg font-semibold text-gray-900">CPU 使用率</h3>
              </div>
            </div>
          </div>
          <div className="card-body">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={mockMetricData}>
                  <defs>
                    <linearGradient id="cpuGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="time" stroke="#6b7280" />
                  <YAxis stroke="#6b7280" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'white',
                      border: '1px solid #e5e7eb',
                      borderRadius: '8px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="cpu"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#cpuGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* 内存使用率 */}
        <div className="card">
          <div className="card-header">
            <div className="flex items-center space-x-2">
              <Activity className="w-5 h-5 text-green-600" />
              <h3 className="text-lg font-semibold text-gray-900">内存使用率</h3>
            </div>
          </div>
          <div className="card-body">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={mockMetricData}>
                  <defs>
                    <linearGradient id="memoryGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="time" stroke="#6b7280" />
                  <YAxis stroke="#6b7280" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'white',
                      border: '1px solid #e5e7eb',
                      borderRadius: '8px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="memory"
                    stroke="#22c55e"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#memoryGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* 磁盘使用 */}
        <div className="card">
          <div className="card-header">
            <div className="flex items-center space-x-2">
              <HardDrive className="w-5 h-5 text-yellow-600" />
              <h3 className="text-lg font-semibold text-gray-900">磁盘使用</h3>
            </div>
          </div>
          <div className="card-body">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={mockMetricData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="time" stroke="#6b7280" />
                  <YAxis stroke="#6b7280" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'white',
                      border: '1px solid #e5e7eb',
                      borderRadius: '8px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="disk"
                    stroke="#f59e0b"
                    strokeWidth={2}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* 网络流量 */}
        <div className="card">
          <div className="card-header">
            <div className="flex items-center space-x-2">
              <Wifi className="w-5 h-5 text-purple-600" />
              <h3 className="text-lg font-semibold text-gray-900">网络流量 (MB/s)</h3>
            </div>
          </div>
          <div className="card-body">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={mockMetricData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="time" stroke="#6b7280" />
                  <YAxis stroke="#6b7280" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'white',
                      border: '1px solid #e5e7eb',
                      borderRadius: '8px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="network"
                    stroke="#a855f7"
                    strokeWidth={2}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 进程列表 */}
        <div className="card">
          <div className="card-header">
            <h3 className="text-lg font-semibold text-gray-900">进程列表</h3>
          </div>
          <div className="card-body">
            <div className="space-y-3">
              {mockProcesses.map((process) => (
                <div key={process.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div>
                    <p className="font-medium text-gray-900">{process.name}</p>
                    <p className="text-sm text-gray-500">PID: {process.id}</p>
                  </div>
                  <div className="flex items-center space-x-4">
                    <div className="text-right">
                      <p className="text-sm text-gray-600">CPU</p>
                      <p className="font-medium text-gray-900">{process.cpu}%</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-gray-600">内存</p>
                      <p className="font-medium text-gray-900">{process.memory} MB</p>
                    </div>
                    <span className="badge badge-success">{process.status}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 实时日志 */}
        <div className="card">
          <div className="card-header flex items-center justify-between">
            <h3 className="text-lg font-semibold text-gray-900">实时日志</h3>
            <button className="btn btn-secondary text-sm py-1 px-3">查看全部</button>
          </div>
          <div className="card-body">
            <div className="space-y-2 font-mono text-sm">
              {mockLogs.map((log) => (
                <div key={log.id} className="flex items-start space-x-3 p-2 rounded hover:bg-gray-50">
                  <span className="text-gray-400 whitespace-nowrap flex items-center">
                    <Clock className="w-3 h-3 mr-1" />
                    {log.time}
                  </span>
                  <span className={`px-2 py-0.5 rounded text-xs font-medium ${getLogLevelColor(log.level)}`}>
                    {log.level.toUpperCase()}
                  </span>
                  <span className="text-gray-700">{log.message}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Monitor;
