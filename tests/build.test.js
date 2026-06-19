import test from 'node:test';
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Run an npm script cross-platform using execSync (shell mode).
 * execSync passes the entire command as a single shell string, avoiding the
 * Node.js v24 deprecation warning that spawnSync+args+shell triggers.
 * The script name is a hardcoded string — no user input passes through the shell.
 *
 * Returns { ok, output, status }.
 */
function runNpmScript(script) {
  try {
    const stdout = execSync(`npm run ${script}`, {
      cwd:      repoRoot,
      stdio:    'pipe',
      encoding: 'utf-8',
      timeout:  110_000,
    });
    return { ok: true, output: stdout, status: 0 };
  } catch (err) {
    const output = (err.stdout || '') + '\n' + (err.stderr || '');
    return { ok: false, output, status: err.status ?? 1 };
  }
}

test('build Editor berhasil', { timeout: 120_000 }, () => {
  const { ok, output, status } = runNpmScript('build:editor');
  if (!ok) {
    assert.fail(`Build Editor gagal (exit ${status}):\n${output.slice(0, 3000)}`);
  }
  assert.equal(
    existsSync(resolve(repoRoot, 'dist/editor/index.html')), true,
    'dist/editor/index.html harus ada setelah build'
  );
});

test('build Studio berhasil', { timeout: 120_000 }, () => {
  const { ok, output, status } = runNpmScript('build:studio');
  if (!ok) {
    assert.fail(`Build Studio gagal (exit ${status}):\n${output.slice(0, 3000)}`);
  }
  assert.equal(
    existsSync(resolve(repoRoot, 'dist/studio/index.html')), true,
    'dist/studio/index.html harus ada setelah build'
  );
});
