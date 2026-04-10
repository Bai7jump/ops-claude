/**
 * Deployment Assistant
 * AI-powered deployment configuration generator and executor
 */

import { QueryEngine, buildDeploymentPrompt, DEPLOYMENT_ASSISTANT_PROMPT } from '../llm'

export interface DeploymentRequest {
  applicationType: string
  applicationName?: string
  requirements: string
  sourcePath?: string
  targetServer?: string
  preferredTool?: 'docker' | 'k8s' | 'ansible' | 'terraform' | 'shell'
  environment?: 'development' | 'staging' | 'production'
}

export interface DeploymentConfig {
  tool: string
  files: DeploymentFile[]
  steps: DeploymentStep[]
  healthCheck?: HealthCheckConfig
  rollback?: RollbackConfig
}

export interface DeploymentFile {
  path: string
  content: string
  description: string
}

export interface DeploymentStep {
  order: number
  command: string
  description: string
  critical?: boolean
}

export interface HealthCheckConfig {
  type: 'http' | 'tcp' | 'command'
  endpoint?: string
  port?: number
  command?: string
  intervalSeconds: number
  timeoutSeconds: number
  maxRetries: number
}

export interface RollbackConfig {
  strategy: 'previous_version' | 'snapshot' | 'manual'
  steps: string[]
}

export interface DeploymentResult {
  success: boolean
  config?: DeploymentConfig
  executedSteps?: number
  error?: string
  logs?: string[]
}

export class DeploymentAssistant {
  private queryEngine: QueryEngine

  constructor(config?: { apiKey?: string; provider?: string; model?: string }) {
    this.queryEngine = new QueryEngine({
      defaultConfig: {
        provider: (config?.provider as any) || 'anthropic',
        apiKey: config?.apiKey,
        model: config?.model,
        maxTokens: 8192,
        temperature: 0.4,
      },
    })

    this.queryEngine.setSystemPrompt(DEPLOYMENT_ASSISTANT_PROMPT)
  }

  /**
   * Generate deployment configuration based on requirements
   */
  async generateConfig(request: DeploymentRequest): Promise<DeploymentConfig> {
    const prompt = this.buildGenerationPrompt(request)

    const result = await this.queryEngine.query(prompt)

    if (!result.success) {
      throw new Error(`Failed to generate deployment config: ${result.error}`)
    }

    return this.parseDeploymentConfig(result.content, request.preferredTool || 'docker')
  }

  /**
   * Build the prompt for config generation
   */
  private buildGenerationPrompt(request: DeploymentRequest): string {
    const parts: string[] = []

    parts.push(`# Deployment Request

## Application Type
${request.applicationType}

## Requirements
${request.requirements}

## Environment
${request.environment || 'development'}`)

    if (request.applicationName) {
      parts.push(`## Application Name
${request.applicationName}`)
    }

    if (request.sourcePath) {
      parts.push(`## Source Path
${request.sourcePath}`)
    }

    if (request.targetServer) {
      parts.push(`## Target Server
${request.targetServer}`)
    }

    parts.push(`
Please generate a complete deployment configuration. Include:
1. Configuration files with complete content
2. Step-by-step deployment commands
3. Health check configuration
4. Rollback strategy

Format each file clearly with its path and content.`)

    return parts.join('\n\n')
  }

  /**
   * Parse the LLM response into a DeploymentConfig
   */
  private parseDeploymentConfig(content: string, defaultTool: string): DeploymentConfig {
    const config: DeploymentConfig = {
      tool: defaultTool,
      files: [],
      steps: [],
    }

    // Extract code blocks as files
    const fileMatches = content.matchAll(/```(\w+)?\s*(?:#|\/\/)?\s*([^\n]+)?\n([\s\S]*?)```/g)

    let order = 0
    for (const match of fileMatches) {
      const [, , pathHint, fileContent] = match
      const trimmedContent = fileContent.trim()

      if (!trimmedContent) continue

      // Try to determine if this is a config file or a command
      const firstLine = trimmedContent.split('\n')[0] || ''
      if (
        trimmedContent.includes('FROM ') || // Dockerfile
        trimmedContent.includes('version:') || // docker-compose, k8s
        trimmedContent.includes('apiVersion:') || // k8s
        trimmedContent.includes('---') // YAML
      ) {
        // It's a config file
        let path = pathHint?.trim() || this.guessFilePath(trimmedContent, defaultTool)
        config.files.push({
          path,
          content: trimmedContent,
          description: this.describeFile(path, trimmedContent),
        })
      } else if (
        trimmedContent.startsWith('$ ') ||
        trimmedContent.startsWith('#!/') ||
        /^(docker|kubectl|ansible|terraform|make|npm|yarn|pip|apt|yum)\s/.test(trimmedContent)
      ) {
        // It's a command
        const lines = trimmedContent.split('\n').filter((l) => l.trim() && !l.trim().startsWith('#'))
        for (const line of lines) {
          const cmd = line.replace(/^\$\s*/, '')
          if (cmd.trim()) {
            config.steps.push({
              order: order++,
              command: cmd,
              description: '',
              critical: true,
            })
          }
        }
      }
    }

    // If no files/commands found, try to parse differently
    if (config.files.length === 0 && config.steps.length === 0) {
      config.steps.push({
        order: 0,
        command: '# Manual deployment required',
        description: content,
      })
    }

    // Add default health check if not specified
    config.healthCheck = {
      type: 'tcp',
      port: 80,
      intervalSeconds: 30,
      timeoutSeconds: 5,
      maxRetries: 3,
    }

    // Add default rollback config
    config.rollback = {
      strategy: 'previous_version',
      steps: ['Stop current version', 'Restore previous version', 'Restart service'],
    }

    return config
  }

  /**
   * Guess a file path based on content
   */
  private guessFilePath(content: string, tool: string): string {
    if (content.includes('FROM ')) {
      return 'Dockerfile'
    }
    if (content.includes('version:') && content.includes('services:')) {
      return 'docker-compose.yml'
    }
    if (content.includes('apiVersion:')) {
      if (content.includes('Deployment')) {
        return 'k8s/deployment.yaml'
      }
      if (content.includes('Service')) {
        return 'k8s/service.yaml'
      }
      return 'k8s/manifest.yaml'
    }
    if (content.startsWith('#!/bin/bash') || content.startsWith('#!/bin/sh')) {
      return 'deploy.sh'
    }
    if (tool === 'ansible') {
      return 'playbook.yml'
    }
    if (tool === 'terraform') {
      return 'main.tf'
    }
    return 'config.txt'
  }

  /**
   * Describe a file based on its path and content
   */
  private describeFile(path: string, content: string): string {
    if (path === 'Dockerfile') {
      return 'Docker image definition'
    }
    if (path.includes('docker-compose')) {
      return 'Docker Compose configuration'
    }
    if (path.includes('k8s') || path.includes('kubernetes')) {
      if (path.includes('deployment')) return 'Kubernetes Deployment manifest'
      if (path.includes('service')) return 'Kubernetes Service manifest'
      return 'Kubernetes manifest'
    }
    if (path.includes('ansible') || path.endsWith('.yml') && content.includes('hosts:')) {
      return 'Ansible playbook'
    }
    if (path.endsWith('.tf')) {
      return 'Terraform configuration'
    }
    if (path.endsWith('.sh')) {
      return 'Deployment shell script'
    }
    return 'Configuration file'
  }

  /**
   * Validate a deployment configuration
   */
  validateConfig(config: DeploymentConfig): { valid: boolean; errors: string[] } {
    const errors: string[] = []

    if (!config.files || config.files.length === 0) {
      errors.push('No configuration files specified')
    }

    if (!config.steps || config.steps.length === 0) {
      errors.push('No deployment steps specified')
    }

    // Check for critical files based on tool
    switch (config.tool) {
      case 'docker':
        const hasDockerfile = config.files.some((f) => f.path === 'Dockerfile')
        if (!hasDockerfile) {
          errors.push('Docker deployment requires a Dockerfile')
        }
        break
      case 'k8s':
        const hasManifest = config.files.some((f) => f.path.includes('k8s'))
        if (!hasManifest) {
          errors.push('Kubernetes deployment requires manifest files')
        }
        break
    }

    return {
      valid: errors.length === 0,
      errors,
    }
  }

  /**
   * Get deployment template for common application types
   */
  getTemplate(applicationType: string, tool: string): DeploymentConfig | null {
    const templates: Record<string, Record<string, DeploymentConfig>> = {
      'nodejs': {
        'docker': {
          tool: 'docker',
          files: [
            {
              path: 'Dockerfile',
              description: 'Node.js Docker image',
              content: `FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3000
CMD ["npm", "start"]`,
            },
            {
              path: 'docker-compose.yml',
              description: 'Docker Compose setup',
              content: `version: '3.8'
services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
    restart: unless-stopped`,
            },
          ],
          steps: [
            { order: 0, command: 'docker-compose up -d --build', description: 'Build and start the service', critical: true },
            { order: 1, command: 'docker-compose ps', description: 'Verify service is running', critical: false },
          ],
          healthCheck: {
            type: 'http',
            endpoint: '/health',
            port: 3000,
            intervalSeconds: 30,
            timeoutSeconds: 5,
            maxRetries: 3,
          },
          rollback: {
            strategy: 'previous_version',
            steps: ['docker-compose stop', 'docker-compose up -d --build'],
          },
        },
      },
      'python': {
        'docker': {
          tool: 'docker',
          files: [
            {
              path: 'Dockerfile',
              description: 'Python Docker image',
              content: `FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
EXPOSE 8000
CMD ["gunicorn", "app:app", "--bind", "0.0.0.0:8000"]`,
            },
          ],
          steps: [
            { order: 0, command: 'docker build -t myapp .', description: 'Build the image', critical: true },
            { order: 1, command: 'docker run -d -p 8000:8000 myapp', description: 'Run the container', critical: true },
          ],
          healthCheck: {
            type: 'http',
            endpoint: '/health',
            port: 8000,
            intervalSeconds: 30,
            timeoutSeconds: 5,
            maxRetries: 3,
          },
          rollback: {
            strategy: 'previous_version',
            steps: [],
          },
        },
      },
    }

    return templates[applicationType]?.[tool] || null
  }

  /**
   * List available deployment tools
   */
  listAvailableTools(): string[] {
    return ['docker', 'k8s', 'ansible', 'terraform', 'shell']
  }
}
