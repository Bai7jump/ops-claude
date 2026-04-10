import { create } from 'zustand';
import type { ServerConfig, SSHSession, Diagnosis } from '../types';

interface AppState {
  servers: ServerConfig[];
  sessions: SSHSession[];
  currentDiagnosis: Diagnosis | null;
  notifications: Notification[];
  setServers: (servers: ServerConfig[]) => void;
  addServer: (server: ServerConfig) => void;
  updateServer: (id: string, server: Partial<ServerConfig>) => void;
  removeServer: (id: string) => void;
  setSessions: (sessions: SSHSession[]) => void;
  addSession: (session: SSHSession) => void;
  removeSession: (id: string) => void;
  setCurrentDiagnosis: (diagnosis: Diagnosis | null) => void;
  addNotification: (notification: Omit<Notification, 'id' | 'createdAt'>) => void;
  removeNotification: (id: string) => void;
}

export interface Notification {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message?: string;
  createdAt: number;
}

export const useAppStore = create<AppState>((set) => ({
  servers: [],
  sessions: [],
  currentDiagnosis: null,
  notifications: [],

  setServers: (servers) => set({ servers }),
  addServer: (server) => set((state) => ({ servers: [...state.servers, server] })),
  updateServer: (id, server) =>
    set((state) => ({
      servers: state.servers.map((s) => (s.id === id ? { ...s, ...server } : s)),
    })),
  removeServer: (id) =>
    set((state) => ({ servers: state.servers.filter((s) => s.id !== id) })),

  setSessions: (sessions) => set({ sessions }),
  addSession: (session) => set((state) => ({ sessions: [...state.sessions, session] })),
  removeSession: (id) =>
    set((state) => ({ sessions: state.sessions.filter((s) => s.id !== id) })),

  setCurrentDiagnosis: (diagnosis) => set({ currentDiagnosis: diagnosis }),

  addNotification: (notification) =>
    set((state) => ({
      notifications: [
        ...state.notifications,
        {
          ...notification,
          id: Math.random().toString(36).substr(2, 9),
          createdAt: Date.now(),
        },
      ],
    })),
  removeNotification: (id) =>
    set((state) => ({
      notifications: state.notifications.filter((n) => n.id !== id),
    })),
}));
