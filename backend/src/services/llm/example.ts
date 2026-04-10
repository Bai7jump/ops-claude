/**
 * LLM Service Example
 * Demonstrates how to use the QueryEngine, AIDiagnosisEngine, and DeploymentAssistant
 */

import {
  QueryEngine,
  LLMClient,
  createLLMConfigFromEnv,
  singleQuery,
  OPS_EXPERT_SYSTEM_PROMPT,
  buildDiagnosisPrompt,
} from './llm/index.js'
import { AIDiagnosisEngine } from './diagnosis/index.js'
import { DeploymentAssistant } from './deploy/assistant.js'

// Example 1: Basic QueryEngine usage
async function basicQueryExample() {
  console.log('=== Example 1: Basic QueryEngine Usage ===\n')

  // Create a QueryEngine (uses environment variables for config)
  const engine = new QueryEngine({
    verbose: true,
  })

  // Set the system prompt
  engine.setSystemPrompt(OPS_EXPERT_SYSTEM_PROMPT)

  // Ask a question
  const result = await engine.query(
    'My server is running slow. What should I check first?'
  )

  if (result.success) {
    console.log('Response:', result.content)
    if (result.usage) {
      console.log('\nUsage:', result.usage)
    }
  } else {
    console.error('Error:', result.error)
  }

  console.log('\n')
}

// Example 2: Streaming query
async function streamingExample() {
  console.log('=== Example 2: Streaming Query ===\n')

  const engine = new QueryEngine()
  engine.setSystemPrompt(OPS_EXPERT_SYSTEM_PROMPT)

  console.log('Streaming response:')
  for await (const event of engine.stream('Explain how to check disk space on Linux')) {
    if (event.type === 'content_delta') {
      process.stdout.write(event.delta)
    } else if (event.type === 'done') {
      console.log('\n\nDone!')
    }
  }

  console.log('\n')
}

// Example 3: Single query convenience function
async function singleQueryExample() {
  console.log('=== Example 3: Single Query Convenience Function ===\n')

  const result = await singleQuery('What is load average on Linux?', {
    systemPrompt: OPS_EXPERT_SYSTEM_PROMPT,
  })

  if (result.success) {
    console.log('Answer:', result.content)
  }

  console.log('\n')
}

// Example 4: AI-Enhanced Diagnosis
async function aiDiagnosisExample() {
  console.log('=== Example 4: AI-Enhanced Diagnosis ===\n')

  // Create the AI diagnosis engine
  const diagnosisEngine = new AIDiagnosisEngine(
    { maxCauses: 5 },
    { enableLLMAnalysis: true }
  )

  // Create a diagnosis context with sample data
  const context = {
    target: 'web-server-01',
    symptoms: [],
    metrics: [
      { name: 'cpu_usage', value: 92.5, unit: '%', source: 'system' },
      { name: 'memory_usage', value: 87.3, unit: '%', source: 'system' },
      { name: 'response_time', value: 2500, unit: 'ms', source: 'app' },
    ],
    logs: [
      {
        timestamp: Date.now() - 60000,
        level: 'error',
        message: 'Connection timeout to database',
      },
      {
        timestamp: Date.now() - 30000,
        level: 'error',
        message: 'Out of memory in process 1234',
      },
    ],
  }

  // Run diagnosis (will use AI if available)
  const diagnosis = await diagnosisEngine.diagnoseWithAI(context)

  console.log('Diagnosis completed:', diagnosis.status)
  console.log('Symptoms found:', diagnosis.symptoms.map((s) => s.name))
  console.log('Possible causes:', diagnosis.possibleCauses.map((c) => c.name))

  if (diagnosis.aiAnalysis) {
    if (diagnosis.aiAnalysis.success) {
      console.log('\nAI Analysis Summary:', diagnosis.aiAnalysis.summary)
      console.log('Root Cause Analysis:', diagnosis.aiAnalysis.rootCauseAnalysis)
      console.log('Suggested Fixes:', diagnosis.aiAnalysis.suggestedFixes)
    } else {
      console.log('\nAI Analysis failed:', diagnosis.aiAnalysis.error)
    }
  }

  console.log('\n')
}

// Example 5: Deployment Assistant
async function deploymentAssistantExample() {
  console.log('=== Example 5: Deployment Assistant ===\n')

  const assistant = new DeploymentAssistant()

  // Get a template for Node.js app
  const template = assistant.getTemplate('nodejs', 'docker')

  if (template) {
    console.log('Template for Node.js + Docker:')
    console.log('Files:', template.files.map((f) => f.path))
    console.log('Steps:', template.steps.map((s) => s.command))
  }

  // Generate a custom deployment config
  console.log('\nGenerating custom deployment config...')
  try {
    const config = await assistant.generateConfig({
      applicationType: 'Python Flask API',
      requirements: `
        - Python 3.11
        - PostgreSQL database
        - Redis for caching
        - Need HTTPS support
        - Should scale horizontally
      `,
      environment: 'production',
      preferredTool: 'docker',
    })

    console.log('Generated config:')
    console.log('Tool:', config.tool)
    console.log('Files to create:', config.files.map((f) => f.path))
    console.log('Deployment steps:', config.steps.map((s) => s.command))

    // Validate the config
    const validation = assistant.validateConfig(config)
    console.log('\nValidation:', validation.valid ? 'PASS' : 'FAIL')
    if (!validation.valid) {
      console.log('Errors:', validation.errors)
    }
  } catch (error) {
    console.log('Deployment generation requires LLM credentials')
  }

  console.log('\n')
}

// Example 6: Direct LLMClient usage
async function directClientExample() {
  console.log('=== Example 6: Direct LLMClient Usage ===\n')

  try {
    const config = createLLMConfigFromEnv()
    const client = new LLMClient(config)

    const result = await client.query([
      {
        role: 'user',
        content: 'Hello, what can you help me with as an SRE expert?',
      },
    ])

    if (result.success) {
      console.log('Client response:', result.content.substring(0, 200) + '...')
    }
  } catch (error) {
    console.log('LLM client example requires valid API credentials')
  }

  console.log('\n')
}

// Run all examples
async function main() {
  console.log('ops-claude LLM Service Examples\n')
  console.log('='.repeat(50) + '\n')

  // Note: Most examples require LLM API credentials
  // Set ANTHROPIC_API_KEY in your environment to run them

  try {
    // Run basic examples that don't necessarily need API keys
    await deploymentAssistantExample()

    // The following examples require API keys
    console.log(
      'Note: Set ANTHROPIC_API_KEY to run the other examples\n'
    )

    // Uncomment these if you have API keys configured:
    // await basicQueryExample()
    // await singleQueryExample()
    // await directClientExample()
    // await aiDiagnosisExample()
    // await streamingExample()
  } catch (error) {
    console.error('Error running examples:', error)
  }
}

// Only run if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error)
}

export {
  basicQueryExample,
  streamingExample,
  singleQueryExample,
  aiDiagnosisExample,
  deploymentAssistantExample,
  directClientExample,
}
