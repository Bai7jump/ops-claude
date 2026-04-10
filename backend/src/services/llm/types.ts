/**
 * LLM Service Types
 * Type definitions for the simplified QueryEngine and LLM interactions
 */

import type { ContentBlockParam } from '@anthropic-ai/sdk/resources/messages.mjs'

// Supported API providers
export type APIProvider = 'anthropic' | 'openai' | 'bedrock' | 'vertex' | 'foundry'

// Model configuration
export interface LLMConfig {
  provider: APIProvider
  apiKey?: string
  baseUrl?: string
  model?: string
  maxTokens?: number
  temperature?: number
  topP?: number
  topK?: number
  stopSequences?: string[]
  thinking?: ThinkingConfig
}

// Thinking configuration
export interface ThinkingConfig {
  type: 'disabled' | 'adaptive' | 'enabled'
  maxThinkingTokens?: number
}

// Message types
export type MessageRole = 'user' | 'assistant' | 'system'

export interface TextContent {
  type: 'text'
  text: string
}

export interface ToolUseContent {
  type: 'tool_use'
  id: string
  name: string
  input: Record<string, unknown>
}

export interface ToolResultContent {
  type: 'tool_result'
  tool_use_id: string
  content: string | TextContent[]
  is_error?: boolean
}

export type ContentBlock = TextContent | ToolUseContent | ToolResultContent

export interface Message {
  role: MessageRole
  content: string | ContentBlock[]
  uuid?: string
  timestamp?: number
}

// Tool definition
export interface Tool {
  name: string
  description: string
  input_schema: Record<string, unknown>
}

// Query options
export interface QueryOptions {
  systemPrompt?: string
  tools?: Tool[]
  maxTurns?: number
  timeout?: number
  stream?: boolean
}

// Query result
export interface QueryResult {
  success: boolean
  content: string
  toolUses?: ToolUseContent[]
  usage?: UsageInfo
  error?: string
  stopReason?: string
}

// Usage information
export interface UsageInfo {
  inputTokens: number
  outputTokens: number
  totalTokens: number
  cacheCreationInputTokens?: number
  cacheReadInputTokens?: number
}

// Stream event types
export type StreamEvent =
  | { type: 'content_start' }
  | { type: 'content_delta'; delta: string }
  | { type: 'content_stop'; content: string }
  | { type: 'tool_use_start'; toolUse: ToolUseContent }
  | { type: 'tool_use_delta'; delta: Partial<ToolUseContent> }
  | { type: 'tool_use_stop'; toolUse: ToolUseContent }
  | { type: 'usage'; usage: UsageInfo }
  | { type: 'error'; error: string }
  | { type: 'done'; result: QueryResult }

// Query engine configuration
export interface QueryEngineConfig {
  defaultConfig: LLMConfig
  cwd?: string
  verbose?: boolean
}
