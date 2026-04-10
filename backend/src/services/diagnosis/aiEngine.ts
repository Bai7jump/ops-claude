/**
 * AI-Enhanced Diagnosis Engine
 * Extends the base diagnosis engine with LLM-powered root cause analysis
 */

import { DiagnosisEngine } from './engine';
import * as DiagnosisTypes from '../../types/diagnosis';
import { QueryEngine, buildDiagnosisPrompt } from '../llm/index';

const {
  Diagnosis,
  DiagnosisContext,
  DiagnosisStatus,
  PossibleCause,
  Symptom,
} = DiagnosisTypes;

export interface AIDiagnosisConfig {
  enableLLMAnalysis?: boolean
  llmConfig?: {
    apiKey?: string
    provider?: string
    model?: string
  }
  maxAnalysisTokens?: number
  autoApplyLLMFixes?: boolean
}

export class AIDiagnosisEngine extends DiagnosisEngine {
  private queryEngine: QueryEngine | null = null
  private aiConfig: Required<AIDiagnosisConfig>

  constructor(
    baseConfig: ConstructorParameters<typeof DiagnosisEngine>[0] = {},
    aiConfig: AIDiagnosisConfig = {}
  ) {
    super(baseConfig)

    this.aiConfig = {
      enableLLMAnalysis: aiConfig.enableLLMAnalysis ?? true,
      llmConfig: aiConfig.llmConfig || {},
      maxAnalysisTokens: aiConfig.maxAnalysisTokens ?? 4000,
      autoApplyLLMFixes: aiConfig.autoApplyLLMFixes ?? false,
    }

    // Initialize QueryEngine if LLM analysis is enabled
    if (this.aiConfig.enableLLMAnalysis) {
      this.initQueryEngine()
    }
  }

  /**
   * Initialize the QueryEngine with LLM configuration
   */
  private initQueryEngine(): void {
    try {
      this.queryEngine = new QueryEngine({
        defaultConfig: {
          provider: (this.aiConfig.llmConfig.provider as any) || 'anthropic',
          apiKey: this.aiConfig.llmConfig.apiKey,
          model: this.aiConfig.llmConfig.model,
          maxTokens: this.aiConfig.maxAnalysisTokens,
          temperature: 0.3, // Lower temperature for more focused analysis
        },
        verbose: false,
      })

      // Set the system prompt for diagnosis
      this.queryEngine.setSystemPrompt(buildDiagnosisPrompt([], ''))
    } catch (error) {
      console.warn(
        '[AIDiagnosisEngine] Failed to initialize QueryEngine:',
        error
      )
      console.warn(
        '[AIDiagnosisEngine] Continuing without LLM analysis capabilities'
      )
      this.aiConfig.enableLLMAnalysis = false
    }
  }

  /**
   * Check if LLM analysis is available
   */
  isLLMAvailable(): boolean {
    return this.aiConfig.enableLLMAnalysis && this.queryEngine !== null
  }

  /**
   * Enable or disable LLM analysis
   */
  setLLMAnalysisEnabled(enabled: boolean): void {
    this.aiConfig.enableLLMAnalysis = enabled
    if (enabled && !this.queryEngine) {
      this.initQueryEngine()
    }
  }

  /**
   * Update LLM configuration
   */
  updateLLMConfig(config: Partial<AIDiagnosisConfig['llmConfig']>): void {
    this.aiConfig.llmConfig = { ...this.aiConfig.llmConfig, ...config }
    if (this.queryEngine) {
      this.queryEngine.updateConfig({
        provider: config.provider as any,
        apiKey: config.apiKey,
        model: config.model,
      })
    }
  }

  /**
   * Perform enhanced diagnosis with LLM analysis
   */
  async diagnoseWithAI(
    context: DiagnosisContext
  ): Promise<Diagnosis & { aiAnalysis?: AIAnalysis }> {
    // First run the base diagnosis
    const diagnosis = await this.diagnose(context)

    // Add AI analysis if available and enabled
    let aiAnalysis: AIAnalysis | undefined

    if (this.isLLMAvailable() && this.queryEngine) {
      try {
        aiAnalysis = await this.performLLMAnalysis(diagnosis, context)
      } catch (error) {
        console.warn('[AIDiagnosisEngine] LLM analysis failed:', error)
        aiAnalysis = {
          success: false,
          error: error instanceof Error ? error.message : String(error),
        }
      }
    }

    return {
      ...diagnosis,
      aiAnalysis,
    }
  }

  /**
   * Perform LLM-based analysis of the diagnosis
   */
  private async performLLMAnalysis(
    diagnosis: Diagnosis,
    context: DiagnosisContext
  ): Promise<AIAnalysis> {
    if (!this.queryEngine) {
      throw new Error('QueryEngine not initialized')
    }

    // Build a comprehensive prompt with all available data
    const symptoms = diagnosis.symptoms.map((s) => `${s.name}: ${s.description}`)
    const logSample = this.extractLogSample(context.logs, 50)
    const metricSample = this.formatMetrics(context.metrics)

    const prompt = `## Diagnosis Context

Target: ${diagnosis.target}

## Detected Symptoms:
${symptoms.join('\n')}

## Possible Causes (Rule-Based):
${diagnosis.possibleCauses
  .map((c) => `- ${c.name} (${(c.probability * 100).toFixed(0)}%)`)
  .join('\n')}

${logSample ? `## Log Sample:\n${logSample}\n` : ''}

${metricSample ? `## Metrics:\n${metricSample}\n` : ''}

Please provide:
1. A deeper analysis of the root cause
2. Step-by-step troubleshooting steps
3. Specific commands to run for further diagnosis
4. Recommended fixes with explanations

Format your response clearly with sections.`

    const result = await this.queryEngine.query(prompt, {
      systemPrompt: buildDiagnosisPrompt([], ''),
    })

    if (!result.success) {
      return {
        success: false,
        error: result.error || 'LLM query failed',
      }
    }

    // Parse the AI response
    const analysis = this.parseAIResponse(result.content)

    return {
      success: true,
      summary: analysis.summary,
      rootCauseAnalysis: analysis.rootCauseAnalysis,
      troubleshootingSteps: analysis.troubleshootingSteps,
      recommendedCommands: analysis.recommendedCommands,
      suggestedFixes: analysis.suggestedFixes,
      additionalQuestions: analysis.additionalQuestions,
      confidence: result.usage ? this.calculateConfidence(result.usage) : 0.7,
    }
  }

  /**
   * Extract a sample of logs for analysis
   */
  private extractLogSample(logs: any[], maxLines: number = 30): string {
    if (!logs || logs.length === 0) return ''

    const sample = logs.slice(-maxLines)
    return sample
      .map((log) => {
        const time = log.timestamp
          ? new Date(log.timestamp).toISOString()
          : ''
        return `[${time}] [${log.level || 'info'}] ${log.message}`
      })
      .join('\n')
  }

  /**
   * Format metrics for LLM consumption
   */
  private formatMetrics(metrics: any[]): string {
    if (!metrics || metrics.length === 0) return ''

    return metrics
      .map((m) => {
        const value =
          typeof m.value === 'number' ? m.value.toFixed(2) : String(m.value)
        return `${m.name}: ${value}${m.unit || ''}`
      })
      .join('\n')
  }

  /**
   * Parse AI response into structured analysis
   */
  private parseAIResponse(content: string): ParsedAIResponse {
    const lines = content.split('\n')
    const analysis: ParsedAIResponse = {
      summary: '',
      rootCauseAnalysis: [],
      troubleshootingSteps: [],
      recommendedCommands: [],
      suggestedFixes: [],
      additionalQuestions: [],
    }

    let currentSection: keyof ParsedAIResponse | null = null
    let currentContent: string[] = []

    for (const line of lines) {
      const trimmed = line.trim()

      // Detect section headers
      if (
        trimmed.toLowerCase().includes('summary') ||
        trimmed.toLowerCase().includes('assessment')
      ) {
        this.flushSection(analysis, currentSection, currentContent)
        currentSection = 'summary'
        currentContent = []
        continue
      }

      if (
        trimmed.toLowerCase().includes('root cause') ||
        trimmed.toLowerCase().includes('analysis')
      ) {
        this.flushSection(analysis, currentSection, currentContent)
        currentSection = 'rootCauseAnalysis'
        currentContent = []
        continue
      }

      if (
        trimmed.toLowerCase().includes('troubleshoot') ||
        trimmed.toLowerCase().includes('steps')
      ) {
        this.flushSection(analysis, currentSection, currentContent)
        currentSection = 'troubleshootingSteps'
        currentContent = []
        continue
      }

      if (
        trimmed.toLowerCase().includes('command') ||
        trimmed.toLowerCase().includes('run')
      ) {
        this.flushSection(analysis, currentSection, currentContent)
        currentSection = 'recommendedCommands'
        currentContent = []
        continue
      }

      if (
        trimmed.toLowerCase().includes('fix') ||
        trimmed.toLowerCase().includes('solution') ||
        trimmed.toLowerCase().includes('recommend')
      ) {
        this.flushSection(analysis, currentSection, currentContent)
        currentSection = 'suggestedFixes'
        currentContent = []
        continue
      }

      if (
        trimmed.toLowerCase().includes('question') ||
        trimmed.toLowerCase().includes('additional')
      ) {
        this.flushSection(analysis, currentSection, currentContent)
        currentSection = 'additionalQuestions'
        currentContent = []
        continue
      }

      // Add content to current section
      if (trimmed) {
        currentContent.push(trimmed)
      }
    }

    // Flush the last section
    this.flushSection(analysis, currentSection, currentContent)

    // If no sections were detected, use the whole content as summary
    if (!analysis.summary && content.trim()) {
      analysis.summary = content.trim()
    }

    return analysis
  }

  /**
   * Flush collected content to the appropriate section
   */
  private flushSection(
    analysis: ParsedAIResponse,
    section: keyof ParsedAIResponse | null,
    content: string[]
  ): void {
    if (!section || content.length === 0) return

    const joined = content.join('\n').trim()
    if (!joined) return

    if (section === 'summary') {
      analysis.summary = joined
    } else if (Array.isArray(analysis[section])) {
      // Split into bullet points or numbered list
      const items = joined.split(/\n(?=\s*[-*•\d]+\.?\s)/)
      ;(analysis[section] as string[]).push(
        ...items.map((item) => item.replace(/^\s*[-*•\d]+\.?\s*/, '').trim())
      )
    }
  }

  /**
   * Calculate a confidence score based on usage (simplified)
   */
  private calculateConfidence(usage: any): number {
    // More comprehensive analysis (more tokens) = higher confidence, up to a point
    const outputTokens = usage.outputTokens || 0
    if (outputTokens > 500) return 0.9
    if (outputTokens > 200) return 0.8
    if (outputTokens > 100) return 0.7
    return 0.6
  }

  /**
   * Override the base diagnose method to optionally include AI analysis
   */
  override async diagnose(context: DiagnosisContext): Promise<Diagnosis> {
    // If LLM is enabled and context has enough data, use AI-enhanced diagnosis
    if (this.isLLMAvailable() && (context.logs.length > 0 || context.metrics.length > 0)) {
      const result = await this.diagnoseWithAI(context)
      return result as Diagnosis
    }

    // Otherwise use base diagnosis
    return super.diagnose(context)
  }
}

// AI Analysis result structure
export interface AIAnalysis {
  success: boolean
  error?: string
  summary?: string
  rootCauseAnalysis?: string[]
  troubleshootingSteps?: string[]
  recommendedCommands?: string[]
  suggestedFixes?: string[]
  additionalQuestions?: string[]
  confidence?: number
}

// Parsed AI response
interface ParsedAIResponse {
  summary: string
  rootCauseAnalysis: string[]
  troubleshootingSteps: string[]
  recommendedCommands: string[]
  suggestedFixes: string[]
  additionalQuestions: string[]
}
