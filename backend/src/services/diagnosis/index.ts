export * from './engine';
export * from './aiEngine';

import { AIDiagnosisEngine } from './aiEngine';

// 使用 AI 增强的诊断引擎作为单例
export const diagnosisEngine = new AIDiagnosisEngine();
