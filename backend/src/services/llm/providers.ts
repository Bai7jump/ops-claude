/**
 * Model Provider Configuration
 * Handles multi-provider support (Anthropic, OpenAI, Bedrock, Vertex, Foundry)
 */

import { APIProvider, LLMConfig } from './types.js'

// Environment variable mappings
const ENV_VARS = {
  ANTHROPIC_API_KEY: 'ANTHROPIC_API_KEY',
  ANTHROPIC_BASE_URL: 'ANTHROPIC_BASE_URL',
  OPENAI_API_KEY: 'OPENAI_API_KEY',
  OPENAI_BASE_URL: 'OPENAI_BASE_URL',
  AWS_ACCESS_KEY_ID: 'AWS_ACCESS_KEY_ID',
  AWS_SECRET_ACCESS_KEY: 'AWS_SECRET_ACCESS_KEY',
  AWS_REGION: 'AWS_REGION',
  GOOGLE_APPLICATION_CREDENTIALS: 'GOOGLE_APPLICATION_CREDENTIALS',
  FOUNDRY_API_KEY: 'FOUNDRY_API_KEY',
  FOUNDRY_BASE_URL: 'FOUNDRY_BASE_URL',
} as const

// Provider detection flags
const PROVIDER_FLAGS = {
  USE_BEDROCK: 'CLAUDE_CODE_USE_BEDROCK',
  USE_VERTEX: 'CLAUDE_CODE_USE_VERTEX',
  USE_FOUNDRY: 'CLAUDE_CODE_USE_FOUNDRY',
  USE_OPENAI: 'CLAUDE_CODE_USE_OPENAI',
} as const

// Default models by provider
const DEFAULT_MODELS: Record<APIProvider, string> = {
  anthropic: 'claude-3-5-sonnet-20241022',
  openai: 'gpt-4o',
  bedrock: 'anthropic.claude-3-5-sonnet-20241022-v2:0',
  vertex: 'claude-3-5-sonnet-v2@20241022',
  foundry: 'claude-3-5-sonnet-20241022',
}

/**
 * Detect the API provider from environment variables
 */
export function detectAPIProvider(): APIProvider {
  const env = process.env

  if (isEnvTruthy(env[PROVIDER_FLAGS.USE_BEDROCK])) {
    return 'bedrock'
  }
  if (isEnvTruthy(env[PROVIDER_FLAGS.USE_VERTEX])) {
    return 'vertex'
  }
  if (isEnvTruthy(env[PROVIDER_FLAGS.USE_FOUNDRY])) {
    return 'foundry'
  }
  if (isEnvTruthy(env[PROVIDER_FLAGS.USE_OPENAI])) {
    return 'openai'
  }
  return 'anthropic'
}

/**
 * Check if an environment variable is truthy
 */
function isEnvTruthy(value: string | undefined): boolean {
  if (!value) return false
  const lower = value.toLowerCase()
  return ['1', 'true', 'yes', 'on'].includes(lower)
}

/**
 * Create LLM config from environment variables
 */
export function createLLMConfigFromEnv(overrides?: Partial<LLMConfig>): LLMConfig {
  const provider = overrides?.provider ?? detectAPIProvider()
  const env = process.env

  let apiKey: string | undefined
  let baseUrl: string | undefined

  switch (provider) {
    case 'anthropic':
      apiKey = env[ENV_VARS.ANTHROPIC_API_KEY]
      baseUrl = env[ENV_VARS.ANTHROPIC_BASE_URL]
      break
    case 'openai':
      apiKey = env[ENV_VARS.OPENAI_API_KEY]
      baseUrl = env[ENV_VARS.OPENAI_BASE_URL]
      break
    case 'bedrock':
      // AWS uses access keys, not direct API key
      apiKey = env[ENV_VARS.AWS_ACCESS_KEY_ID]
      break
    case 'vertex':
      // Google uses application credentials
      apiKey = env[ENV_VARS.GOOGLE_APPLICATION_CREDENTIALS]
      break
    case 'foundry':
      apiKey = env[ENV_VARS.FOUNDRY_API_KEY]
      baseUrl = env[ENV_VARS.FOUNDRY_BASE_URL]
      break
  }

  return {
    provider,
    apiKey: overrides?.apiKey ?? apiKey,
    baseUrl: overrides?.baseUrl ?? baseUrl,
    model: overrides?.model ?? DEFAULT_MODELS[provider],
    maxTokens: overrides?.maxTokens ?? 8192,
    temperature: overrides?.temperature ?? 0.7,
    topP: overrides?.topP,
    topK: overrides?.topK,
    stopSequences: overrides?.stopSequences,
    thinking: overrides?.thinking ?? { type: 'disabled' },
  }
}

/**
 * Get default model for a provider
 */
export function getDefaultModel(provider: APIProvider): string {
  return DEFAULT_MODELS[provider]
}

/**
 * Validate LLM config
 */
export function validateLLMConfig(config: LLMConfig): { valid: boolean; errors: string[] } {
  const errors: string[] = []

  if (!config.provider) {
    errors.push('Provider is required')
  }

  // API key required for most providers
  if (config.provider !== 'bedrock' && config.provider !== 'vertex') {
    if (!config.apiKey) {
      errors.push(`API key is required for ${config.provider}`)
    }
  }

  // Bedrock requires AWS credentials
  if (config.provider === 'bedrock') {
    if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
      errors.push('AWS credentials are required for Bedrock')
    }
  }

  // Vertex requires Google credentials
  if (config.provider === 'vertex') {
    if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      errors.push('Google application credentials are required for Vertex')
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  }
}

/**
 * List available providers
 */
export function listAvailableProviders(): APIProvider[] {
  return ['anthropic', 'openai', 'bedrock', 'vertex', 'foundry']
}

/**
 * Check if a provider is available (has required credentials)
 */
export function isProviderAvailable(provider: APIProvider): boolean {
  const config = createLLMConfigFromEnv({ provider })
  const { valid } = validateLLMConfig(config)
  return valid
}
