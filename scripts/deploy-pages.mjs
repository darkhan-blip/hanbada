import { execSync } from 'node:child_process';
import { cpSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const distDir = resolve('dist');
const tempDir = join(tmpdir(), `hanbada-gh-pages-${Date.now()}`);
const remoteUrl = execSync('git remote get-url origin', { encoding: 'utf8' }).trim();

cpSync(distDir, tempDir, { recursive: true });
writeFileSync(join(tempDir, '.nojekyll'), '');

try {
  execSync('git init -b gh-pages', { cwd: tempDir, stdio: 'inherit' });
  execSync('git add -A', { cwd: tempDir, stdio: 'inherit' });
  execSync('git commit -m "Deploy Hanbada to GitHub Pages"', { cwd: tempDir, stdio: 'inherit' });
  execSync(`git remote add origin "${remoteUrl}"`, { cwd: tempDir, stdio: 'inherit' });
  execSync('git push --force origin gh-pages', { cwd: tempDir, stdio: 'inherit' });
  console.log('\nDeployed dist/ to gh-pages branch.');
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}
