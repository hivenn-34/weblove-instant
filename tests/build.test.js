import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

test('build Editor berhasil', { timeout: 120000 }, () => {
  execFileSync(npmCmd, ['run', 'build:editor'], {
    cwd: repoRoot,
    stdio: 'pipe',
  });
  assert.equal(existsSync(resolve(repoRoot, 'dist/editor/index.html')), true);
});

test('build Studio berhasil', { timeout: 120000 }, () => {
  execFileSync(npmCmd, ['run', 'build:studio'], {
    cwd: repoRoot,
    stdio: 'pipe',
  });
  assert.equal(existsSync(resolve(repoRoot, 'dist/studio/index.html')), true);
});
