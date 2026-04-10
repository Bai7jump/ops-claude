import React, { useState } from 'react';
import { Plus, Play, Square, RotateCcw, Rocket, Server, Clock, CheckCircle, AlertCircle } from 'lucide-react';

// 模拟数据
const mockDeployments = [
  {
    id: '1',
    name: 'Frontend App',
    type: 'docker',
    server: 'web-01',
    status: 'success',
    lastRun: '2024-01-15 10:30:00',
    duration: '2m 30s',
  },
  {
    id: '2',
    name: 'Backend API',
    type: 'shell',
    server: 'app-01',
    status: 'running',
    lastRun: '2024-01-15 11:00:00',
    duration: '进行中',
  },
  {
    id: '3',
    name: 'Database Migration',
    type: 'kubernetes',
    server: 'db-01',
    status: 'failed',
    lastRun: '2024-01-15 09:00:00',
    duration: '1m 15s',
  },
];

const Deploy: React.FC = () => {
  const [deployments, setDeployments] = useState(mockDeployments);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleRunDeployment = (id: string) => {
    setDeployments(
      deployments.map((d) =>
        d.id === id ? { ...d, status: 'running', duration: '进行中' } : d,
      ),
    );
  };

  const handleStopDeployment = (id: string) => {
    setDeployments(
      deployments.map((d) =>
        d.id === id ? { ...d, status: 'cancelled', duration: '已取消' } : d,
      ),
    );
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'success':
        return <span className="badge badge-success">成功</span>;
      case 'running':
        return <span className="badge badge-info">运行中</span>;
      case 'failed':
        return <span className="badge badge-danger">失败</span>;
      default:
        return <span className="badge badge-warning">未知</span>;
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'docker':
        return '🐳';
      case 'kubernetes':
        return '☸';
      case 'shell':
        return '💻';
      default:
        return '📦';
    }
  };

  return (
    <div className="space-y-6">
      {/* 页面标题和操作 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">部署中心</h1>
          <p className="text-gray-600 mt-1">管理和执行您的部署任务</p>
        </div>
        <button onClick={() => setIsModalOpen(true)} className="btn btn-primary flex items-center space-x-2">
          <Plus className="w-4 h-4" />
          <span>创建部署</span>
        </button>
      </div>

      {/* 统计卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="card">
          <div className="card-body">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">总部署数</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">12</p>
              </div>
              <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                <Rocket className="w-5 h-5 text-blue-600" />
              </div>
            </div>
          </div>
        </div>
        <div className="card">
          <div className="card-body">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">运行中</p>
                <p className="text-2xl font-bold text-blue-600 mt-1">2</p>
              </div>
              <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                <Play className="w-5 h-5 text-blue-600" />
              </div>
            </div>
          </div>
        </div>
        <div className="card">
          <div className="card-body">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">成功</p>
                <p className="text-2xl font-bold text-green-600 mt-1">9</p>
              </div>
              <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                <CheckCircle className="w-5 h-5 text-green-600" />
              </div>
            </div>
          </div>
        </div>
        <div className="card">
          <div className="card-body">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">失败</p>
                <p className="text-2xl font-bold text-red-600 mt-1">1</p>
              </div>
              <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                <AlertCircle className="w-5 h-5 text-red-600" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 部署列表 */}
      <div className="card">
        <div className="card-header">
          <h3 className="text-lg font-semibold text-gray-900">部署任务</h3>
        </div>
        <div className="card-body">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 font-medium text-gray-900">部署名称</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">类型</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">服务器</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">状态</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">上次执行</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">耗时</th>
                  <th className="text-right py-3 px-4 font-medium text-gray-900">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {deployments.map((deployment) => (
                  <tr key={deployment.id} className="hover:bg-gray-50">
                    <td className="py-4 px-4">
                      <div className="flex items-center space-x-3">
                        <Rocket className="w-5 h-5 text-gray-400" />
                        <span className="font-medium text-gray-900">{deployment.name}</span>
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <span className="text-lg">{getTypeIcon(deployment.type)}</span>
                      <span className="ml-2 text-gray-600 capitalize">{deployment.type}</span>
                    </td>
                    <td className="py-4 px-4">
                      <div className="flex items-center space-x-2">
                        <Server className="w-4 h-4 text-gray-400" />
                        <span className="text-gray-600">{deployment.server}</span>
                      </div>
                    </td>
                    <td className="py-4 px-4">{getStatusBadge(deployment.status)}</td>
                    <td className="py-4 px-4">
                      <div className="flex items-center space-x-2 text-gray-600">
                        <Clock className="w-4 h-4" />
                        <span>{deployment.lastRun}</span>
                      </div>
                    </td>
                    <td className="py-4 px-4 text-gray-600">{deployment.duration}</td>
                    <td className="py-4 px-4">
                      <div className="flex items-center justify-end space-x-2">
                        {deployment.status === 'running' ? (
                          <button
                            onClick={() => handleStopDeployment(deployment.id)}
                            className="btn btn-danger text-sm py-1 px-3 flex items-center space-x-1"
                          >
                            <Square className="w-3 h-3" />
                            <span>停止</span>
                          </button>
                        ) : (
                          <>
                            <button
                              onClick={() => handleRunDeployment(deployment.id)}
                              className="btn btn-primary text-sm py-1 px-3 flex items-center space-x-1"
                            >
                              <Play className="w-3 h-3" />
                              <span>执行</span>
                            </button>
                            <button className="btn btn-secondary text-sm py-1 px-3 flex items-center space-x-1">
                              <RotateCcw className="w-3 h-3" />
                              <span>重试</span>
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 创建部署模态框 */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl">
            <div className="card-header flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900">创建部署任务</h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            </div>
            <div className="card-body">
              <div className="space-y-4">
                <div>
                  <label className="label">部署名称</label>
                  <input type="text" className="input" placeholder="输入部署名称" />
                </div>
                <div>
                  <label className="label">部署类型</label>
                  <select className="input">
                    <option value="shell">Shell 脚本</option>
                    <option value="docker">Docker</option>
                    <option value="kubernetes">Kubernetes</option>
                  </select>
                </div>
                <div>
                  <label className="label">目标服务器</label>
                  <select className="input">
                    <option value="web-01">web-01</option>
                    <option value="app-01">app-01</option>
                    <option value="db-01">db-01</option>
                  </select>
                </div>
                <div>
                  <label className="label">部署配置</label>
                  <textarea
                    className="input font-mono text-sm"
                    rows={8}
                    placeholder="# 输入部署脚本或配置"
                  />
                </div>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-end space-x-3">
              <button onClick={() => setIsModalOpen(false)} className="btn btn-secondary">
                取消
              </button>
              <button onClick={() => setIsModalOpen(false)} className="btn btn-primary">
                创建
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Deploy;
