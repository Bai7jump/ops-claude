import { Server as HttpServer } from 'http';
import { WebSocketServer } from 'ws';
import { monitorService, SystemMetrics, LogEntry, Alert } from '../monitor';

interface WebSocketClient extends WebSocket {
  id: string;
  isAlive: boolean;
  subscriptions: Set<string>;
}

export class WebSocketService {
  private wss: WebSocketServer | null = null;
  private clients: Map<string, WebSocketClient> = new Map();
  private heartbeatInterval: NodeJS.Timeout | null = null;

  constructor() {}

  attach(server: HttpServer) {
    this.wss = new WebSocketServer({ server, path: '/ws' });

    this.wss.on('connection', (ws: WebSocket) => {
      const client = ws as WebSocketClient;
      client.id = this.generateId();
      client.isAlive = true;
      client.subscriptions = new Set();

      this.clients.set(client.id, client);
      console.log(`WebSocket client connected: ${client.id}`);

      client.send(JSON.stringify({
        type: 'connected',
        clientId: client.id
      }));

      client.on('pong', () => {
        client.isAlive = true;
      });

      client.on('message', (data) => {
        this.handleMessage(client, data);
      });

      client.on('close', () => {
        this.clients.delete(client.id);
        console.log(`WebSocket client disconnected: ${client.id}`);
      });

      client.on('error', (error) => {
        console.error(`WebSocket client error: ${client.id}`, error);
      });
    });

    // 心跳检测
    this.heartbeatInterval = setInterval(() => {
      this.clients.forEach((client) => {
        if (!client.isAlive) {
          client.terminate();
          return;
        }
        client.isAlive = false;
        client.ping();
      });
    }, 30000);

    // 监听监控服务事件
    this.setupMonitorListeners();

    console.log('WebSocket service attached');
  }

  private setupMonitorListeners() {
    monitorService.on('metrics', (metrics: SystemMetrics) => {
      this.broadcastToSubscribers('metrics', {
        type: 'metrics',
        data: metrics
      });
    });

    monitorService.on('log', (log: LogEntry) => {
      this.broadcastToSubscribers('logs', {
        type: 'log',
        data: log
      });
    });

    monitorService.on('alert', (alert: Alert) => {
      this.broadcastToSubscribers('alerts', {
        type: 'alert',
        data: alert
      });
    });

    monitorService.on('alertResolved', (alert: Alert) => {
      this.broadcastToSubscribers('alerts', {
        type: 'alertResolved',
        data: alert
      });
    });
  }

  private handleMessage(client: WebSocketClient, data: WebSocket.Data) {
    try {
      const message = JSON.parse(data.toString());

      switch (message.action) {
        case 'subscribe':
          if (message.channel) {
            client.subscriptions.add(message.channel);
            client.send(JSON.stringify({
              type: 'subscribed',
              channel: message.channel
            }));
          }
          break;

        case 'unsubscribe':
          if (message.channel) {
            client.subscriptions.delete(message.channel);
            client.send(JSON.stringify({
              type: 'unsubscribed',
              channel: message.channel
            }));
          }
          break;

        case 'ping':
          client.send(JSON.stringify({
            type: 'pong',
            timestamp: Date.now()
          }));
          break;

        default:
          client.send(JSON.stringify({
            type: 'error',
            message: 'Unknown action'
          }));
      }
    } catch (error) {
      client.send(JSON.stringify({
        type: 'error',
        message: 'Invalid message format'
      }));
    }
  }

  private broadcastToSubscribers(channel: string, message: any) {
    this.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN && client.subscriptions.has(channel)) {
        client.send(JSON.stringify(message));
      }
    });
  }

  broadcast(message: any) {
    const data = JSON.stringify(message);
    this.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(data);
      }
    });
  }

  sendToClient(clientId: string, message: any) {
    const client = this.clients.get(clientId);
    if (client && client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(message));
    }
  }

  close() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }

    if (this.wss) {
      this.wss.close();
    }

    this.clients.forEach((client) => {
      client.terminate();
    });
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}

export const webSocketService = new WebSocketService();
