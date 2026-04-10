import { SSHConnection } from './connection';
import { ServerConfig, SSHSession, CommandResult, FileTransferResult } from '../../../../shared/types';
import { ServerInventory } from './inventory';

interface SessionEntry {
  session: SSHSession;
  connection: SSHConnection;
}

export class SessionManager {
  private sessions: Map<string, SessionEntry> = new Map();
  private inventory: ServerInventory;
  private sessionTimeout: number = 30 * 60 * 1000;

  constructor(inventory: ServerInventory) {
    this.inventory = inventory;
    this.startSessionCleanup();
  }

  async createSession(serverId: string): Promise<SSHSession> {
    const server = this.inventory.getServer(serverId);
    if (!server) {
      throw new Error(`Server ${serverId} not found`);
    }

    const existing = this.findSessionByServer(serverId);
    if (existing) {
      if (existing.connection.isConnected()) {
        existing.session.lastActivityAt = new Date();
        return existing.session;
      } else {
        this.removeSession(existing.session.id);
      }
    }

    const connection = new SSHConnection(server);

    const session: SSHSession = {
      id: `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      serverId,
      connected: false,
      connectedAt: new Date(),
      lastActivityAt: new Date(),
    };

    this.sessions.set(session.id, { session, connection });
    return session;
  }

  async connectSession(sessionId: string): Promise<SSHSession> {
    const entry = this.sessions.get(sessionId);
    if (!entry) {
      throw new Error(`Session ${sessionId} not found`);
    }

    if (!entry.connection.isConnected()) {
      await entry.connection.connect();
      entry.session.connected = true;
    }

    entry.session.lastActivityAt = new Date();
    return entry.session;
  }

  async disconnectSession(sessionId: string): Promise<void> {
    const entry = this.sessions.get(sessionId);
    if (!entry) {
      throw new Error(`Session ${sessionId} not found`);
    }

    entry.connection.disconnect();
    entry.session.connected = false;
  }

  async executeCommand(sessionId: string, command: string, timeout?: number): Promise<CommandResult> {
    const entry = this.sessions.get(sessionId);
    if (!entry) {
      throw new Error(`Session ${sessionId} not found`);
    }

    if (!entry.connection.isConnected()) {
      throw new Error(`Session ${sessionId} is not connected`);
    }

    entry.session.lastActivityAt = new Date();
    return await entry.connection.executeCommand(command);
  }

  async uploadFile(sessionId: string, localPath: string, remotePath: string): Promise<FileTransferResult> {
    const entry = this.sessions.get(sessionId);
    if (!entry) {
      throw new Error(`Session ${sessionId} not found`);
    }

    if (!entry.connection.isConnected()) {
      throw new Error(`Session ${sessionId} is not connected`);
    }

    entry.session.lastActivityAt = new Date();
    return await entry.connection.uploadFile(localPath, remotePath);
  }

  async downloadFile(sessionId: string, remotePath: string, localPath: string): Promise<FileTransferResult> {
    const entry = this.sessions.get(sessionId);
    if (!entry) {
      throw new Error(`Session ${sessionId} not found`);
    }

    if (!entry.connection.isConnected()) {
      throw new Error(`Session ${sessionId} is not connected`);
    }

    entry.session.lastActivityAt = new Date();
    return await entry.connection.downloadFile(remotePath, localPath);
  }

  getSession(sessionId: string): SSHSession | undefined {
    return this.sessions.get(sessionId)?.session;
  }

  getAllSessions(): SSHSession[] {
    return Array.from(this.sessions.values()).map(e => e.session);
  }

  getConnection(sessionId: string): SSHConnection | undefined {
    return this.sessions.get(sessionId)?.connection;
  }

  async closeSession(sessionId: string): Promise<void> {
    const entry = this.sessions.get(sessionId);
    if (entry) {
      entry.connection.disconnect();
      this.sessions.delete(sessionId);
    }
  }

  listSessions(): SSHSession[] {
    return Array.from(this.sessions.values()).map(e => e.session);
  }

  refreshSession(sessionId: string): boolean {
    const entry = this.sessions.get(sessionId);
    if (entry) {
      entry.session.lastActivityAt = new Date();
      return true;
    }
    return false;
  }

  private findSessionByServer(serverId: string): SessionEntry | undefined {
    for (const entry of this.sessions.values()) {
      if (entry.session.serverId === serverId) {
        return entry;
      }
    }
    return undefined;
  }

  private removeSession(sessionId: string): void {
    this.sessions.delete(sessionId);
  }

  private startSessionCleanup(): void {
    setInterval(() => {
      const now = Date.now();
      for (const [id, entry] of this.sessions.entries()) {
        const inactive = now - entry.session.lastActivityAt.getTime();
        if (inactive > this.sessionTimeout) {
          this.closeSession(id);
        }
      }
    }, 60 * 1000);
  }

  closeAll(): void {
    for (const [id] of this.sessions) {
      this.closeSession(id);
    }
  }
}
