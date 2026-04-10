import { Client, ConnectConfig } from 'ssh2';
import { ReadFileOptions, WriteFileOptions } from 'ssh2-streams';
import { ServerConfig, CommandResult, FileTransferResult } from '../../../types';
import { readFileSync } from 'fs';

export class SSHConnection {
  private client: Client;
  private config: ServerConfig;
  private connected: boolean = false;

  constructor(config: ServerConfig) {
    this.config = config;
    this.client = new Client();
  }

  async connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      const connectConfig: ConnectConfig = {
        host: this.config.host,
        port: this.config.port,
        username: this.config.username,
      };

      if (this.config.privateKeyPath) {
        connectConfig.privateKey = readFileSync(this.config.privateKeyPath);
        if (this.config.passphrase) {
          connectConfig.passphrase = this.config.passphrase;
        }
      } else if (this.config.password) {
        connectConfig.password = this.config.password;
      }

      this.client
        .on('ready', () => {
          this.connected = true;
          resolve();
        })
        .on('error', (err) => {
          this.connected = false;
          reject(err);
        })
        .on('close', () => {
          this.connected = false;
        })
        .connect(connectConfig);
    });
  }

  disconnect(): void {
    this.client.end();
    this.connected = false;
  }

  isConnected(): boolean {
    return this.connected;
  }

  async executeCommand(command: string): Promise<CommandResult> {
    const startTime = Date.now();

    return new Promise((resolve) => {
      if (!this.connected) {
        resolve({
          success: false,
          stdout: '',
          stderr: 'Not connected',
          exitCode: -1,
          executedAt: new Date(),
          duration: 0,
        });
        return;
      }

      let stdout = '';
      let stderr = '';
      let exitCode: number | null = null;

      this.client.exec(command, (err, stream) => {
        if (err) {
          resolve({
            success: false,
            stdout: '',
            stderr: err.message,
            exitCode: null,
            executedAt: new Date(),
            duration: Date.now() - startTime,
          });
          return;
        }

        stream
          .on('close', (code) => {
            exitCode = code;
            const duration = Date.now() - startTime;
            resolve({
              success: code === 0,
              stdout,
              stderr,
              exitCode,
              executedAt: new Date(),
              duration,
            });
          })
          .on('data', (data) => {
            stdout += data.toString();
          })
          .stderr.on('data', (data) => {
            stderr += data.toString();
          });
      });
    });
  }

  async uploadFile(localPath: string, remotePath: string): Promise<FileTransferResult> {
    return new Promise((resolve) => {
      if (!this.connected) {
        resolve({
          success: false,
          localPath,
          remotePath,
          error: 'Not connected',
        });
        return;
      }

      this.client.sftp((err, sftp) => {
        if (err) {
          resolve({
            success: false,
            localPath,
            remotePath,
            error: err.message,
          });
          return;
        }

        sftp.fastPut(localPath, remotePath, (err) => {
          if (err) {
            resolve({
              success: false,
              localPath,
              remotePath,
              error: err.message,
            });
          } else {
            sftp.stat(remotePath, (statErr, stats) => {
              resolve({
                success: true,
                localPath,
                remotePath,
                size: stats?.size,
              });
            });
          }
        });
      });
    });
  }

  async downloadFile(remotePath: string, localPath: string): Promise<FileTransferResult> {
    return new Promise((resolve) => {
      if (!this.connected) {
        resolve({
          success: false,
          localPath,
          remotePath,
          error: 'Not connected',
        });
        return;
      }

      this.client.sftp((err, sftp) => {
        if (err) {
          resolve({
            success: false,
            localPath,
            remotePath,
            error: err.message,
          });
          return;
        }

        sftp.fastGet(remotePath, localPath, (err) => {
          if (err) {
            resolve({
              success: false,
              localPath,
              remotePath,
              error: err.message,
            });
          } else {
            resolve({
              success: true,
              localPath,
              remotePath,
            });
          }
        });
      });
    });
  }
}
