// Try to import from shared types
console.log('Testing imports...');

// First, let's try reading the file directly
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const diagnosisPath = path.join(__dirname, '../../../../shared/types/diagnosis.ts');
console.log('Reading file:', diagnosisPath);
const content = fs.readFileSync(diagnosisPath, 'utf-8');
console.log('File read successfully, length:', content.length);
console.log('First 500 chars:');
console.log(content.substring(0, 500));

// Check if CauseCategory is in the file
if (content.includes('export enum CauseCategory')) {
  console.log('\n✓ CauseCategory is exported in the file!');
} else {
  console.log('\n✗ CauseCategory NOT found in the file');
}
