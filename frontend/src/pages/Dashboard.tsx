import React from 'react';
import { Link } from 'react-router-dom';
import {
  Server,
  Activity,
  AlertTriangle,
  CheckCircle,
  Clock,
  Rocket,
} from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

// 模拟数据
const mockMetricData = [
  { time: '00:00', cpu: 30, memory: 45 },
  { time: '04:00', cpu: 25, memory: 42 },
  { time: '08:00', cpu: 45, memory: 55 },
  { time: '12:00', cpu: 65, memory: 68 },
  { time: '16:00', cpu: 55, memory: 60 },
  { time: '20:00', cpu: 40, memory: 50 },
  { time: '24:00', cpu: 35, memory: 48 },
];

const recentActivities = [
  { id: '1', type: 'success', message: '服务器 web-01 部署成功', time: '2 分钟前' },
  { id: '2', type: 'warning', message: '数据库 db-01 CPU 使用率超过 80%', time: '5 分钟前' },
  { id: '3', type: 'error', message: '服务 app-02 心跳检测失败', time: '10 分钟前' },
  { id: '4', type: 'success', message: '备份任务完成', time: '30 分钟前' },
];

const Dashboard: React.FC = () => {
  return (
    <div className="space-y-6">
      {/* 统计卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Link to="/servers" className="card hover:shadow-md transition-shadow">
          <div className="card-body">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">服务器总数</p>
                <p className="text-3xl font-bold text-gray-900 mt-1">12</p>
              </div>
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                <Server className="w-6 h-6 text-blue-600" />
              </div>
            </div>
            <p className="text-sm text-green-600 mt-4 flex items-center">
              <CheckCircle className="w-4 h-4 mr-1" />
              10 台在线
            </p>
          </div>
        </Link>

        <Link to="/monitor" className="card hover:shadow-md transition-shadow">
          <div className="card-body">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">平均 CPU</p>
                <p className="text-3xl font-bold text-gray-900 mt-1">45%</p>
              </div>
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                <Activity className="w-6 h-6 text-green-600" />
              </div>
            </div>
            <p className="text-sm text-gray-500 mt-4 flex items-center">
              <Clock className="w-4 h-4 mr-1" />
              最近 24 小时
            </p>
          </div>
        </Link>

        <div className="card">
          <div className="card-body">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">活动告警</p>
                <p className="text-3xl font-bold text-yellow-600 mt-1">3</p>
              </div>
              <div className="w-12 h-12 bg-yellow-100 rounded-lg flex items-center justify-center">
                <AlertTriangle className="w-6 h-6 text-yellow-600" />
              </div>
            </div>
            <p className="text-sm text-red-600 mt-4 flex items-center">
              <AlertTriangle className="w-4 h-4 mr-1" />
              1 个严重
            </p>
          </div>
        </div>

        <Link to="/deploy" className="card hover:shadow-md transition-shadow">
          <div className="card-body">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">部署任务</p>
                <p className="text-3xl font-bold text-gray-900 mt-1">8</p>
              </div>
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                <Rocket className="w-6 h-6 text-blue-600" />
              </div>
            </div>
            <p className="text-sm text-green-600 mt-4 flex items-center">
              <CheckCircle className="w-4 h-4 mr-1" />
              5 个成功
            </p>
          </div>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 资源使用趋势 */}
        <div className="lg:col-span-2 card">
          <div className="card-header">
            <h3 className="text-lg font-semibold text-gray-900">资源使用趋势</h3>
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
                    dataKey="cpu"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    name="CPU %"
                  />
                  <Line
                    type="monotone"
                    dataKey="memory"
                    stroke="#22c55e"
                    strokeWidth={2}
                    name="内存 %"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* 最近活动 */}
        <div className="card">
          <div className="card-header">
            <h3 className="text-lg font-semibold text-gray-900">最近活动</h3>
          </div>
          <div className="card-body">
            <div className="space-y-4">
              {recentActivities.map((activity) => (
                <div key={activity.id} className="flex items-start space-x-3">
                  <div
                    className={`mt-0.5 w-2 h-2 rounded-full ${
                      activity.type === 'success'
                        ? 'bg-green-500'
                        : activity.type === 'warning'
                        ? 'bg-yellow-500'
                        : 'bg-red-500'
                    }`}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-900">{activity.message}</p>
                    <p className="text-xs text-gray-500 mt-1">{activity.time}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 快速操作 */}
      <div className="card">
        <div className="card-header">
          <h3 className="text-lg font-semibold text-gray-900">快速操作</h3>
        </div>
        <div className="card-body">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Link to="/servers" className="btn btn-secondary text-center">
              添加服务器
            </Link>
            <Link to="/deploy" className="btn btn-secondary text-center">
              创建部署
            </Link>
            <Link to="/diagnose" className="btn btn-secondary text-center">
              开始诊断
            </Link>
            <Link to="/monitor" className="btn btn-secondary text-center">
              查看监控
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
