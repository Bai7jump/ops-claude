import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

console.log('Current directory:', __dirname);

// Try different paths
const paths = [
  '../../../../shared/types/diagnosis.ts',
  '../../../../../shared/types/diagnosis.ts',
  '../../../shared/types/diagnosis.ts',
];

for (const p of paths) {
  const fullPath = join(__dirname, p);
  console.log(`Trying: ${p}`);
  console.log(`Full path: ${fullPath}`);
  console.log(`Exists: ${fs.existsSync(fullPath)}`);
}
