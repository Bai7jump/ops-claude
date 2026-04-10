/**
 * LLM Client
 * Core client for interacting with LLMs across multiple providers
 */

import Anthropic from '@anthropic-ai/sdk'
import type {
  ContentBlockParam,
  MessageParam,
  Tool,
} from '@anthropic-ai/sdk/resources/messages.mjs'
import {
  LLMConfig,
  Message,
  QueryOptions,
  QueryResult,
  UsageInfo,
  StreamEvent,
  Tool as ToolType,
} from './types.js'

export class LLMClient {
  private config: LLMConfig
  private anthropicClient: Anthropic | null = null

  constructor(config: LLMConfig) {
    this.config = config
    this.initClient()
  }

  /**
   * Initialize the appropriate client based on provider
   */
  private initClient(): void {
    switch (this.config.provider) {
      case 'anthropic':
      case 'bedrock':
      case 'vertex':
      case 'foundry':
        this.initAnthropicClient()
        break
      case 'openai':
        // OpenAI will be handled via adapter
        this.initAnthropicClient() // Fallback for now
        break
    }
  }

  /**
   * Initialize Anthropic SDK client
   */
  private initAnthropicClient(): void {
    const options: Anthropic.ClientOptions = {}

    if (this.config.apiKey) {
      options.apiKey = this.config.apiKey
    }

    if (this.config.baseUrl) {
      options.baseURL = this.config.baseUrl
    }

    this.anthropicClient = new Anthropic(options)
  }

  /**
   * Update the LLM configuration
   */
  updateConfig(config: Partial<LLMConfig>): void {
    this.config = { ...this.config, ...config }
    this.initClient()
  }

  /**
   * Get current configuration
   */
  getConfig(): LLMConfig {
    return { ...this.config }
  }

  /**
   * Send a query to the LLM and get a response
   */
  async query(
    messages: Message[],
    options: QueryOptions = {}
  ): Promise<QueryResult> {
    try {
      if (!this.anthropicClient) {
        throw new Error('Client not initialized')
      }

      const systemPrompt = options.systemPrompt || ''
      const tools = this.convertTools(options.tools || [])
      const model = this.config.model || this.getDefaultModel()

      const anthropicMessages = this.convertMessages(messages)

      const params: Anthropic.MessageCreateParamsNonStreaming = {
        model,
        messages: anthropicMessages,
        max_tokens: this.config.maxTokens || 8192,
        temperature: this.config.temperature,
        top_p: this.config.topP,
        top_k: this.config.topK,
        stop_sequences: this.config.stopSequences,
      }

      if (systemPrompt) {
        params.system = systemPrompt
      }

      if (tools && tools.length > 0) {
        params.tools = tools
      }

      const response = await this.anthropicClient.messages.create(params)

      return this.convertResponse(response)
    } catch (error) {
      return {
        success: false,
        content: '',
        error: error instanceof Error ? error.message : String(error),
      }
    }
  }

  /**
   * Stream a query to the LLM
   */
  async *stream(
    messages: Message[],
    options: QueryOptions = {}
  ): AsyncGenerator<StreamEvent, void, unknown> {
    try {
      if (!this.anthropicClient) {
        throw new Error('Client not initialized')
      }

      const systemPrompt = options.systemPrompt || ''
      const tools = this.convertTools(options.tools || [])
      const model = this.config.model || this.getDefaultModel()

      const anthropicMessages = this.convertMessages(messages)

      const params: Anthropic.MessageCreateParamsStreaming = {
        model,
        messages: anthropicMessages,
        max_tokens: this.config.maxTokens || 8192,
        temperature: this.config.temperature,
        top_p: this.config.topP,
        top_k: this.config.topK,
        stop_sequences: this.config.stopSequences,
        stream: true,
      }

      if (systemPrompt) {
        params.system = systemPrompt
      }

      if (tools && tools.length > 0) {
        params.tools = tools
      }

      const stream = await this.anthropicClient.messages.create(params)

      let fullContent = ''
      let currentUsage: UsageInfo = { inputTokens: 0, outputTokens: 0, totalTokens: 0 }

      for await (const event of stream) {
        switch (event.type) {
          case 'message_start':
            yield { type: 'content_start' }
            if (event.message.usage) {
              currentUsage.inputTokens = event.message.usage.input_tokens
              currentUsage.outputTokens = event.message.usage.output_tokens
              currentUsage.totalTokens =
                currentUsage.inputTokens + currentUsage.outputTokens
            }
            break

          case 'content_block_delta':
            if (event.delta.type === 'text_delta') {
              const delta = event.delta.text
              fullContent += delta
              yield { type: 'content_delta', delta }
            }
            break

          case 'message_delta':
            if (event.usage) {
              currentUsage.outputTokens = event.usage.output_tokens
              currentUsage.totalTokens =
                currentUsage.inputTokens + currentUsage.outputTokens
              yield { type: 'usage', usage: { ...currentUsage } }
            }
            break

          case 'message_stop':
            yield { type: 'content_stop', content: fullContent }
            yield {
              type: 'done',
              result: {
                success: true,
                content: fullContent,
                usage: currentUsage,
              },
            }
            break
        }
      }
    } catch (error) {
      yield {
        type: 'error',
        error: error instanceof Error ? error.message : String(error),
      }
      yield {
        type: 'done',
        result: {
          success: false,
          content: '',
          error: error instanceof Error ? error.message : String(error),
        },
      }
    }
  }

  /**
   * Convert internal messages to Anthropic format
   */
  private convertMessages(messages: Message[]): MessageParam[] {
    return messages.map((msg) => {
      let content: string | ContentBlockParam[]

      if (typeof msg.content === 'string') {
        content = msg.content
      } else {
        content = msg.content.map((block): ContentBlockParam => {
          switch (block.type) {
            case 'text':
              return { type: 'text', text: block.text }
            case 'tool_use':
              return {
                type: 'tool_use',
                id: block.id,
                name: block.name,
                input: block.input,
              }
            case 'tool_result':
              return {
                type: 'tool_result',
                tool_use_id: block.tool_use_id,
                content: block.content,
                is_error: block.is_error,
              }
            default:
              return { type: 'text', text: '' }
          }
        })
      }

      return {
        role: msg.role === 'system' ? 'user' : msg.role,
        content,
      }
    })
  }

  /**
   * Convert internal tools to Anthropic format
   */
  private convertTools(tools: ToolType[]): Tool[] {
    return tools.map((tool) => ({
      name: tool.name,
      description: tool.description,
      input_schema: tool.input_schema as Tool.InputSchema,
    }))
  }

  /**
   * Convert Anthropic response to internal format
   */
  private convertResponse(response: Anthropic.Message): QueryResult {
    let content = ''
    const toolUses: any[] = []

    for (const block of response.content) {
      if (block.type === 'text') {
        content += block.text
      } else if (block.type === 'tool_use') {
        toolUses.push({
          type: 'tool_use',
          id: block.id,
          name: block.name,
          input: block.input,
        })
      }
    }

    const usage: UsageInfo = {
      inputTokens: response.usage?.input_tokens || 0,
      outputTokens: response.usage?.output_tokens || 0,
      totalTokens:
        (response.usage?.input_tokens || 0) +
        (response.usage?.output_tokens || 0),
    }

    return {
      success: true,
      content,
      toolUses,
      usage,
      stopReason: response.stop_reason || undefined,
    }
  }

  /**
   * Get default model for current provider
   */
  private getDefaultModel(): string {
    const defaults: Record<string, string> = {
      anthropic: 'claude-3-5-sonnet-20241022',
      openai: 'gpt-4o',
      bedrock: 'anthropic.claude-3-5-sonnet-20241022-v2:0',
      vertex: 'claude-3-5-sonnet-v2@20241022',
      foundry: 'claude-3-5-sonnet-20241022',
    }
    return defaults[this.config.provider] || defaults.anthropic
  }
}
