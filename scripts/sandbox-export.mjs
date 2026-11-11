#!/usr/bin/env node
// Copies the game into a Sandbox Studio project created from the "Empty" template.
// Usage: npm run sandbox:export -- "C:\path\to\YourStudioProject"
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const target = process.argv[2];
if (!target) {
  console.error('Usage: npm run sandbox:export -- <path-to-sandbox-studio-project>');
  process.exit(1);
}
const projectDir = path.resolve(target);
if (!fs.existsSync(path.join(projectDir, 'package.json')) || !fs.existsSync(path.join(projectDir, 'src'))) {
  console.error(`${projectDir} does not look like a Sandbox Studio project (no package.json or src/).`);
  process.exit(1);
}

const coreDst = path.join(projectDir, 'src', 'core');
fs.rmSync(coreDst, { recursive: true, force: true });
fs.cpSync(path.join(root, 'src', 'core'), coreDst, { recursive: true });
fs.copyFileSync(path.join(root, 'sandbox', 'src', 'game.ts'), path.join(projectDir, 'src', 'game.ts'));
console.log(`Copied game into ${projectDir}/src (game.ts + core/).`);
console.log('Next: run "pnpm build" in that folder, then Build Project (Ctrl+B) and Upload in Sandbox Studio.');
