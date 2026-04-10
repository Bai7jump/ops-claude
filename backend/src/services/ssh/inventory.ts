import { ServerConfig, ServerGroup } from '../../../types';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';

const CONFIG_DIR = join(homedir(), '.ops-claude');
const SERVERS_FILE = join(CONFIG_DIR, 'servers.json');
const GROUPS_FILE = join(CONFIG_DIR, 'groups.json');

export class ServerInventory {
  private servers: Map<string, ServerConfig> = new Map();
  private groups: Map<string, ServerGroup> = new Map();

  constructor() {
    this.ensureConfigDir();
    this.load();
  }

  private ensureConfigDir(): void {
    if (!existsSync(CONFIG_DIR)) {
      mkdirSync(CONFIG_DIR, { recursive: true });
    }
  }

  private load(): void {
    if (existsSync(SERVERS_FILE)) {
      try {
        const content = readFileSync(SERVERS_FILE, 'utf-8');
        if (content.trim()) {
          const data = JSON.parse(content);
          data.forEach((server: ServerConfig) => {
            this.servers.set(server.id, server);
          });
        }
      } catch (e) {
        console.warn('[ServerInventory] Failed to load servers file, starting fresh:', e);
      }
    }

    if (existsSync(GROUPS_FILE)) {
      try {
        const content = readFileSync(GROUPS_FILE, 'utf-8');
        if (content.trim()) {
          const data = JSON.parse(content);
          data.forEach((group: ServerGroup) => {
            this.groups.set(group.id, group);
          });
        }
      } catch (e) {
        console.warn('[ServerInventory] Failed to load groups file, starting fresh:', e);
      }
    }
  }

  private save(): void {
    const servers = Array.from(this.servers.values());
    writeFileSync(SERVERS_FILE, JSON.stringify(servers, null, 2));

    const groups = Array.from(this.groups.values());
    writeFileSync(GROUPS_FILE, JSON.stringify(groups, null, 2));
  }

  addServer(server: Omit<ServerConfig, 'id'>): ServerConfig {
    const id = `server_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const newServer: ServerConfig = { ...server, id };
    this.servers.set(id, newServer);
    this.save();
    return newServer;
  }

  updateServer(id: string, updates: Partial<ServerConfig>): ServerConfig | null {
    const server = this.servers.get(id);
    if (!server) return null;

    const updated = { ...server, ...updates, id };
    this.servers.set(id, updated);
    this.save();
    return updated;
  }

  removeServer(id: string): boolean {
    const deleted = this.servers.delete(id);
    if (deleted) {
      this.groups.forEach(group => {
        group.servers = group.servers.filter(sid => sid !== id);
      });
      this.save();
    }
    return deleted;
  }

  getServer(id: string): ServerConfig | undefined {
    return this.servers.get(id);
  }

  getAllServers(): ServerConfig[] {
    return Array.from(this.servers.values());
  }

  listServers(options?: { group?: string; tag?: string }): ServerConfig[] {
    let servers = Array.from(this.servers.values());

    if (options?.group) {
      const group = this.groups.get(options.group);
      if (group) {
        servers = servers.filter(s => group.servers.includes(s.id));
      }
    }

    if (options?.tag) {
      servers = servers.filter(s => s.tags?.includes(options.tag!));
    }

    return servers;
  }

  addGroup(name: string, serverIds: string[] = []): ServerGroup {
    const id = `group_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const group: ServerGroup = { id, name, servers: serverIds };
    this.groups.set(id, group);
    this.save();
    return group;
  }

  updateGroup(id: string, updates: Partial<ServerGroup>): ServerGroup | null {
    const group = this.groups.get(id);
    if (!group) return null;

    const updated = { ...group, ...updates, id };
    this.groups.set(id, updated);
    this.save();
    return updated;
  }

  removeGroup(id: string): boolean {
    return this.groups.delete(id);
  }

  listGroups(): ServerGroup[] {
    return Array.from(this.groups.values());
  }
}

export const serverInventory = new ServerInventory();
