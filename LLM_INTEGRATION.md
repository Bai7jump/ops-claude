# LLM Service Integration Complete

## Overview

Successfully integrated QueryEngine and AI capabilities into ops-claude.

## What's Been Created

### 1. LLM Service (`backend/src/services/llm/`)

Core AI service modules:

- **`types.ts`** - Type definitions for LLM interactions
  - `APIProvider` - Supported providers: anthropic, openai, bedrock, vertex, foundry
  - `LLMConfig` - Configuration for LLM clients
  - `Message`, `Tool`, `QueryOptions`, `QueryResult` - Core data types
  - Stream event types for streaming responses

- **`providers.ts`** - Multi-provider support
  - `detectAPIProvider()` - Auto-detect provider from environment
  - `createLLMConfigFromEnv()` - Create config from env vars
  - `validateLLMConfig()` - Validate configuration
  - `isProviderAvailable()` - Check if provider has credentials
  - Environment variable support for all providers

- **`client.ts`** - LLM client wrapper
  - `LLMClient` class - Unified client for all providers
  - `query()` - Non-streaming queries
  - `stream()` - Streaming queries
  - Built on top of @anthropic-ai/sdk

- **`QueryEngine.ts`** - Simplified query orchestration
  - `QueryEngine` class - Core query engine
  - Message history management
  - System prompt management
  - `query()` and `stream()` methods
  - `singleQuery()` - Convenience function for one-off queries
  - `fork()` - Create new engine with same config

- **`prompts.ts`** - Operations-specific prompts
  - `OPS_EXPERT_SYSTEM_PROMPT` - Base SRE/DevOps expert prompt
  - `DIAGNOSIS_ENGINE_PROMPT` - Diagnosis engine system prompt
  - `DEPLOYMENT_ASSISTANT_PROMPT` - Deployment assistant prompt
  - `LOG_ANALYSIS_PROMPT` - Log analysis prompt
  - `OPS_TOOLS` - Tool definitions for operations
  - Helper functions to build prompts

- **`index.ts`** - Service exports
- **`example.ts`** - Usage examples

### 2. Enhanced Diagnosis Engine (`backend/src/services/diagnosis/`)

- **`aiEngine.ts`** - AI-powered diagnosis
  - `AIDiagnosisEngine` class - Extends base DiagnosisEngine
  - LLM-based root cause analysis
  - `diagnoseWithAI()` - Enhanced diagnosis
  - `isLLMAvailable()` - Check LLM availability
  - `setLLMAnalysisEnabled()` - Toggle AI analysis
  - `updateLLMConfig()` - Update LLM configuration
  - Parses AI responses into structured analysis

### 3. Deployment Assistant (`backend/src/services/deploy/`)

- **`assistant.ts`** - AI deployment configuration generator
  - `DeploymentAssistant` class - Main assistant
  - `generateConfig()` - Generate deployment config from requirements
  - `validateConfig()` - Validate generated config
  - `getTemplate()` - Get pre-defined templates
  - `DeploymentConfig`, `DeploymentFile`, `DeploymentStep` types
  - Supports docker, k8s, ansible, terraform, shell

## Environment Variables

```bash
# Provider selection (set one)
CLAUDE_CODE_USE_OPENAI=1      # Use OpenAI
CLAUDE_CODE_USE_BEDROCK=1     # Use AWS Bedrock
CLAUDE_CODE_USE_VERTEX=1       # Use Google Vertex AI
CLAUDE_CODE_USE_FOUNDRY=1      # Use Anthropic Foundry

# API keys
ANTHROPIC_API_KEY=sk-ant-...    # Anthropic (default)
OPENAI_API_KEY=sk-...           # OpenAI
AWS_ACCESS_KEY_ID=...           # Bedrock
AWS_SECRET_ACCESS_KEY=...       # Bedrock
AWS_REGION=us-east-1             # Bedrock
GOOGLE_APPLICATION_CREDENTIALS=... # Vertex
FOUNDRY_API_KEY=...              # Foundry

# Optional configuration
ANTHROPIC_BASE_URL=...           # Custom API endpoint
CLAUDE_CODE_EXTRA_BODY=...      # Extra JSON for API requests
```

## Usage Examples

### Basic QueryEngine

```typescript
import { QueryEngine, OPS_EXPERT_SYSTEM_PROMPT } from './services/llm/index.js'

const engine = new QueryEngine()
engine.setSystemPrompt(OPS_EXPERT_SYSTEM_PROMPT)

const result = await engine.query('Why is my server slow?')
if (result.success) {
  console.log(result.content)
}
```

### AI Diagnosis

```typescript
import { AIDiagnosisEngine } from './services/diagnosis/index.js'

const engine = new AIDiagnosisEngine(
  { maxCauses: 5 },
  { enableLLMAnalysis: true }
)

const diagnosis = await engine.diagnoseWithAI({
  target: 'web-server-01',
  symptoms: [],
  metrics: [
    { name: 'cpu_usage', value: 92.5, unit: '%' },
    { name: 'memory_usage', value: 87.3, unit: '%' },
  ],
  logs: [...],
})

if (diagnosis.aiAnalysis?.success) {
  console.log(diagnosis.aiAnalysis.summary)
  console.log(diagnosis.aiAnalysis.suggestedFixes)
}
```

### Deployment Assistant

```typescript
import { DeploymentAssistant } from './services/deploy/index.js'

const assistant = new DeploymentAssistant()

const config = await assistant.generateConfig({
  applicationType: 'Node.js API',
  requirements: `
    - Need PostgreSQL database
    - Redis for caching
    - HTTPS support
    - Horizontal scaling
  `,
  environment: 'production',
  preferredTool: 'docker',
})

console.log('Files to create:', config.files.map(f => f.path))
console.log('Steps:', config.steps.map(s => s.command))
```

## Key Features Retained

- ✅ Multi-provider support (Anthropic, OpenAI, Bedrock, Vertex, Foundry)
- ✅ Streaming and non-streaming queries
- ✅ Message history management
- ✅ Tool calling support
- ✅ System prompt management
- ✅ Environment-based configuration

## Simplifications from Original

- ❌ Removed terminal UI (Ink/React) dependencies
- ❌ Removed MCP integration
- ❌ Removed IDE bridge
- ❌ Removed voice input
- ❌ Removed plugin system
- ❌ Removed skill system
- ❌ Removed telemetry (OpenTelemetry, GrowthBook, Sentry)
- ❌ Removed git integration
- ❌ Removed file edit tools

## Project Structure

```
backend/src/services/
├── llm/                      # New LLM service
│   ├── types.ts             # Type definitions
│   ├── providers.ts         # Multi-provider support
│   ├── client.ts            # LLM client
│   ├── QueryEngine.ts       # Query engine
│   ├── prompts.ts           # Operations prompts
│   ├── index.ts             # Exports
│   └── example.ts           # Usage examples
├── diagnosis/
│   ├── engine.ts            # Base diagnosis engine
│   ├── aiEngine.ts          # AI-enhanced engine (NEW)
│   └── index.ts
├── deploy/
│   ├── engine.ts
│   ├── base.ts
│   ├── plugins/
│   ├── assistant.ts         # Deployment assistant (NEW)
│   └── index.ts
├── ssh/
├── monitor/
├── alert/
└── websocket/
```

## Next Steps

1. Set up environment variables with your API key
2. Run the example script: `node dist/services/llm/example.js`
3. Integrate with Express API routes
4. Test with actual SSH connections and diagnosis
