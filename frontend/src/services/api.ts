import axios from 'axios';
import type {
  ServerConfig,
  SSHSession,
  CommandResult,
  Diagnosis,
} from '../types';

const api = axios.create({
  baseURL: 'http://localhost:61096/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// 请求拦截器
api.interceptors.request.use(
  (config) => {
    // 可以在这里添加认证 token
    return config;
  },
  (error) => Promise.reject(error),
);

// 响应拦截器
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    console.error('API Error:', error);
    return Promise.reject(error);
  },
);

// ==================== 服务器 API ====================

export const serverApi = {
  getAll: () => api.get<ServerConfig[]>('/servers'),
  get: (id: string) => api.get<ServerConfig>(`/servers/${id}`),
  create: (server: Omit<ServerConfig, 'id'>) => api.post<ServerConfig>('/servers', server),
  update: (id: string, server: Partial<ServerConfig>) =>
    api.put<ServerConfig>(`/servers/${id}`, server),
  delete: (id: string) => api.delete(`/servers/${id}`),
  testConnection: (id: string) => api.post<{ success: boolean; message: string }>(`/servers/${id}/test`),
};

// ==================== SSH 会话 API ====================

export const sessionApi = {
  getAll: () => api.get<SSHSession[]>('/ssh/sessions'),
  get: (id: string) => api.get<SSHSession>(`/ssh/sessions/${id}`),
  create: (serverId: string) => api.post<SSHSession>('/ssh/sessions', { serverId }),
  close: (id: string) => api.delete(`/ssh/sessions/${id}`),
  executeCommand: (id: string, command: string) =>
    api.post<CommandResult>(`/ssh/sessions/${id}/command`, { command }),
};

// ==================== 诊断 API ====================

export const diagnosisApi = {
  create: (target: string) => api.post<Diagnosis>('/diagnosis', { target }),
  get: (id: string) => api.get<Diagnosis>(`/diagnosis/${id}`),
  analyze: (id: string) => api.post<Diagnosis>(`/diagnosis/${id}/analyze`),
  validate: (id: string, causeId: string) =>
    api.post<Diagnosis>(`/diagnosis/${id}/validate`, { causeId }),
  applySolution: (id: string, solutionId: string) =>
    api.post<Diagnosis>(`/diagnosis/${id}/solution`, { solutionId }),
  list: () => api.get<Diagnosis[]>('/diagnosis'),
};

// ==================== 监控 API ====================

export const monitorApi = {
  getMetrics: (serverId: string) => api.get(`/monitor/${serverId}/metrics`),
  getLogs: (serverId: string, options?: { limit?: number; since?: number }) =>
    api.get(`/monitor/${serverId}/logs`, { params: options }),
  getProcesses: (serverId: string) => api.get(`/monitor/${serverId}/processes`),
};

// ==================== 部署 API ====================

export const deployApi = {
  list: () => api.get('/deploy'),
  create: (config: {
    serverId: string;
    type: 'shell' | 'docker' | 'kubernetes';
    config: unknown;
  }) => api.post('/deploy', config),
  get: (id: string) => api.get(`/deploy/${id}`),
  run: (id: string) => api.post(`/deploy/${id}/run`),
  stop: (id: string) => api.post(`/deploy/${id}/stop`),
};

export default api;
