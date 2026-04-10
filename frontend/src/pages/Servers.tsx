import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Edit, Trash2, Server, Terminal, Activity } from 'lucide-react';
import type { ServerConfig } from '../types';
import { sessionApi, serverApi } from '../services/api';

const Servers: React.FC = () => {
  const [servers, setServers] = useState<ServerConfig[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingServer, setEditingServer] = useState<ServerConfig | null>(null);
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: '',
    host: '',
    port: 22,
    username: '',
    password: '',
    privateKeyPath: '',
    tags: '',
    group: '',
  });

  // 从后端加载服务器
  useEffect(() => {
    loadServers();
  }, []);

  const loadServers = async () => {
    console.log('[Servers] Loading servers from backend...');
    try {
      setIsLoading(true);
      const response: any = await serverApi.getAll();
      console.log('[Servers] Servers loaded:', response);
      if (response.success && response.data) {
        setServers(response.data);
      }
    } catch (error) {
      console.error('[Servers] Failed to load servers:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddServer = () => {
    setEditingServer(null);
    setFormData({
      name: '',
      host: '',
      port: 22,
      username: '',
      password: '',
      privateKeyPath: '',
      tags: '',
      group: '',
    });
    setIsModalOpen(true);
  };

  const handleEditServer = (server: ServerConfig) => {
    setEditingServer(server);
    setFormData({
      name: server.name,
      host: server.host,
      port: server.port,
      username: server.username,
      password: server.password || '',
      privateKeyPath: server.privateKeyPath || '',
      tags: server.tags?.join(', ') || '',
      group: server.group || '',
    });
    setIsModalOpen(true);
  };

  const handleDeleteServer = (id: string) => {
    console.log('[Servers] Deleting server:', id);
    if (confirm('确定要删除这个服务器吗?')) {
      setServers(servers.filter((s) => s.id !== id));
    }
  };

  const handleConnect = async (server: ServerConfig) => {
    console.log('[Servers] Connect button clicked for server:', server);
    console.log('[Servers] Server details:', {
      id: server.id,
      name: server.name,
      host: server.host,
      port: server.port,
      username: server.username
    });

    try {
      console.log('[Servers] Attempting to create SSH session...');
      const response: any = await sessionApi.create(server.id);
      console.log('[Servers] SSH session created successfully:', response);

      if (response.success && response.data) {
        const sessionId = response.data.id;
        navigate(`/terminal/${sessionId}`);
      }
    } catch (error) {
      console.error('[Servers] Failed to connect to server:', error);
      alert(`连接服务器失败: ${server.name}\n\n错误信息: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const serverData: ServerConfig = {
      id: editingServer ? editingServer.id : Math.random().toString(36).substr(2, 9),
      name: formData.name,
      host: formData.host,
      port: formData.port,
      username: formData.username,
      password: formData.password || undefined,
      privateKeyPath: formData.privateKeyPath || undefined,
      tags: formData.tags ? formData.tags.split(',').map((t) => t.trim()) : undefined,
      group: formData.group || undefined,
    };

    if (editingServer) {
      setServers(servers.map((s) => (s.id === editingServer.id ? serverData : s)));
    } else {
      setServers([...servers, serverData]);
    }
    setIsModalOpen(false);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'online':
        return 'bg-green-500';
      case 'offline':
        return 'bg-red-500';
      default:
        return 'bg-gray-400';
    }
  };

  return (
    <div className="space-y-6">
      {/* 页面标题和操作 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">服务器管理</h1>
          <p className="text-gray-600 mt-1">管理您的所有服务器连接</p>
        </div>
        <button onClick={handleAddServer} className="btn btn-primary flex items-center space-x-2">
          <Plus className="w-4 h-4" />
          <span>添加服务器</span>
        </button>
      </div>

      {/* 加载状态 */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">加载服务器列表...</p>
          </div>
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {servers.map((server) => (
          <div key={server.id} className="card hover:shadow-md transition-shadow">
            <div className="card-body">
              <div className="flex items-start justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                    <Server className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">{server.name}</h3>
                    <p className="text-sm text-gray-500">
                      {server.host}:{server.port}
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <div className={`w-2 h-2 rounded-full ${getStatusColor('online')}`} />
                </div>
              </div>

              {server.tags && server.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-4">
                  {server.tags.map((tag) => (
                    <span key={tag} className="badge badge-info">
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {server.group && (
                <p className="text-sm text-gray-500 mt-3">分组: {server.group}</p>
              )}

              <div className="flex items-center space-x-2 mt-4 pt-4 border-t border-gray-100">
                <button
                  onClick={() => handleConnect(server)}
                  className="flex-1 btn btn-secondary text-sm py-2 flex items-center justify-center space-x-1"
                >
                  <Terminal className="w-4 h-4" />
                  <span>连接</span>
                </button>
                <button className="flex-1 btn btn-secondary text-sm py-2 flex items-center justify-center space-x-1">
                  <Activity className="w-4 h-4" />
                  <span>监控</span>
                </button>
                <button
                  onClick={() => handleEditServer(server)}
                  className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg"
                >
                  <Edit className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDeleteServer(server.id)}
                  className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
      )}

      {/* 添加/编辑服务器模态框 */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-lg">
            <div className="card-header flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900">
                {editingServer ? '编辑服务器' : '添加服务器'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="card-body space-y-4">
                <div>
                  <label className="label">服务器名称</label>
                  <input
                    type="text"
                    className="input"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">主机地址</label>
                    <input
                      type="text"
                      className="input"
                      value={formData.host}
                      onChange={(e) => setFormData({ ...formData, host: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className="label">端口</label>
                    <input
                      type="number"
                      className="input"
                      value={formData.port}
                      onChange={(e) => setFormData({ ...formData, port: parseInt(e.target.value) })}
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="label">用户名</label>
                  <input
                    type="text"
                    className="input"
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="label">密码 (可选)</label>
                  <input
                    type="password"
                    className="input"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label">私钥路径 (可选)</label>
                  <input
                    type="text"
                    className="input"
                    value={formData.privateKeyPath}
                    onChange={(e) => setFormData({ ...formData, privateKeyPath: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label">标签 (逗号分隔)</label>
                  <input
                    type="text"
                    className="input"
                    value={formData.tags}
                    onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                    placeholder="web, production"
                  />
                </div>
                <div>
                  <label className="label">分组</label>
                  <input
                    type="text"
                    className="input"
                    value={formData.group}
                    onChange={(e) => setFormData({ ...formData, group: e.target.value })}
                  />
                </div>
              </div>
              <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="btn btn-secondary"
                >
                  取消
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingServer ? '保存' : '添加'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Servers;
