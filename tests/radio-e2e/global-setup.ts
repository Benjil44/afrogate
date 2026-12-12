import { execFileSync } from 'node:child_process';
import path from 'node:path';

export default function globalSetup(): void {
  // Regenerate fixtures so they can never drift from fixtures/generate.cjs.
  execFileSync(process.execPath, [path.join(__dirname, 'fixtures', 'generate.cjs')], { stdio: 'inherit' });
}
