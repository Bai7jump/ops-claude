/**
 * Simplified QueryEngine
 * Core LLM query orchestration for ops-claude
 */

import { LLMClient } from './client.js'
import {
  LLMConfig,
  Message,
  QueryOptions,
  QueryResult,
  QueryEngineConfig,
  StreamEvent,
  Tool,
} from './types.js'
import { createLLMConfigFromEnv, validateLLMConfig } from './providers.js'

export class QueryEngine {
  private client: LLMClient
  private config: QueryEngineConfig
  private messages: Message[] = []
  private verbose: boolean

  constructor(config?: Partial<QueryEngineConfig>) {
    const defaultLLMConfig = createLLMConfigFromEnv()

    this.config = {
      defaultConfig: config?.defaultConfig || defaultLLMConfig,
      cwd: config?.cwd || process.cwd(),
      verbose: config?.verbose ?? false,
    }

    this.verbose = this.config.verbose ?? false

    // Validate config
    const validation = validateLLMConfig(this.config.defaultConfig)
    if (!validation.valid) {
      console.warn('LLM config validation warnings:', validation.errors)
    }

    this.client = new LLMClient(this.config.defaultConfig)
  }

  /**
   * Get the LLM client
   */
  getClient(): LLMClient {
    return this.client
  }

  /**
   * Get current messages
   */
  getMessages(): readonly Message[] {
    return [...this.messages]
  }

  /**
   * Clear message history
   */
  clearHistory(): void {
    this.messages = []
  }

  /**
   * Add a message to the history
   */
  addMessage(message: Message): void {
    this.messages.push({
      ...message,
      timestamp: message.timestamp || Date.now(),
    })
  }

  /**
   * Add a user message to the history
   */
  addUserMessage(content: string | Message['content']): void {
    this.addMessage({
      role: 'user',
      content,
      timestamp: Date.now(),
    })
  }

  /**
   * Add an assistant message to the history
   */
  addAssistantMessage(content: string | Message['content']): void {
    this.addMessage({
      role: 'assistant',
      content,
      timestamp: Date.now(),
    })
  }

  /**
   * Add a system message
   */
  addSystemMessage(content: string): void {
    this.addMessage({
      role: 'system',
      content,
      timestamp: Date.now(),
    })
  }

  /**
   * Set the system prompt (replaces any existing system message)
   */
  setSystemPrompt(prompt: string): void {
    // Remove existing system messages
    this.messages = this.messages.filter((m) => m.role !== 'system')
    // Add new system message at the beginning
    this.messages.unshift({
      role: 'system',
      content: prompt,
      timestamp: Date.now(),
    })
  }

  /**
   * Submit a query and get a response
   */
  async query(
    prompt: string | Message['content'],
    options: QueryOptions = {}
  ): Promise<QueryResult> {
    // Add user message if provided
    if (prompt) {
      if (typeof prompt === 'string' || Array.isArray(prompt)) {
        this.addUserMessage(prompt)
      }
    }

    // Build messages to send - filter and format appropriately
    const messagesToSend = this.prepareMessagesForQuery(options.systemPrompt)

    if (this.verbose) {
      console.log('[QueryEngine] Sending', messagesToSend.length, 'messages')
    }

    const result = await this.client.query(messagesToSend, options)

    // Add assistant response to history
    if (result.success) {
      this.addAssistantMessage(result.content)
    }

    return result
  }

  /**
   * Stream a query and get incremental responses
   */
  async *stream(
    prompt: string | Message['content'],
    options: QueryOptions = {}
  ): AsyncGenerator<StreamEvent, void, unknown> {
    // Add user message if provided
    if (prompt) {
      if (typeof prompt === 'string' || Array.isArray(prompt)) {
        this.addUserMessage(prompt)
      }
    }

    // Build messages to send
    const messagesToSend = this.prepareMessagesForQuery(options.systemPrompt)

    if (this.verbose) {
      console.log('[QueryEngine] Streaming', messagesToSend.length, 'messages')
    }

    let fullContent = ''

    for await (const event of this.client.stream(messagesToSend, options)) {
      if (event.type === 'content_delta') {
        fullContent += event.delta
      } else if (event.type === 'done' && event.result.success) {
        // Add assistant response to history when done
        this.addAssistantMessage(fullContent || event.result.content)
      }

      yield event
    }
  }

  /**
   * Prepare messages for query - handle system prompt specially
   */
  private prepareMessagesForQuery(overrideSystemPrompt?: string): Message[] {
    const messages: Message[] = []

    // Find system message
    const systemMessage = this.messages.find((m) => m.role === 'system')

    // If override is provided, use that instead
    if (overrideSystemPrompt) {
      // Don't add system message to the array - it will be passed separately
      // to the API via options.systemPrompt
    } else if (systemMessage) {
      // Also don't add to array - will be passed via options
    }

    // Add all non-system messages
    for (const msg of this.messages) {
      if (msg.role !== 'system') {
        messages.push(msg)
      }
    }

    return messages
  }

  /**
   * Update LLM configuration
   */
  updateConfig(config: Partial<LLMConfig>): void {
    this.config.defaultConfig = { ...this.config.defaultConfig, ...config }
    this.client.updateConfig(this.config.defaultConfig)
  }

  /**
   * Get current configuration
   */
  getConfig(): QueryEngineConfig {
    return {
      ...this.config,
      defaultConfig: { ...this.config.defaultConfig },
    }
  }

  /**
   * Create a new QueryEngine with the same config but fresh state
   */
  fork(): QueryEngine {
    return new QueryEngine(this.getConfig())
  }
}

// Convenience function for one-off queries
export async function singleQuery(
  prompt: string,
  options: QueryOptions & { config?: Partial<LLMConfig> } = {}
): Promise<QueryResult> {
  const engine = new QueryEngine({
    defaultConfig: options.config
      ? createLLMConfigFromEnv(options.config)
      : undefined,
  })

  if (options.systemPrompt) {
    engine.setSystemPrompt(options.systemPrompt)
  }

  return await engine.query(prompt, options)
}
