import {execFileSync, spawnSync} from 'child_process';
import fs from 'fs';
import path from 'path';

// Only needed on Windows where npm/cli#4828 can skip platform-specific optional native bindings
// (especially when a Linux-generated package-lock.json exists in the repository).
if (process.platform !== 'win32') {
  process.exit(0);
}

const arch = process.arch === 'arm64' ? 'arm64' : 'x64';
const nodeModulesDir = path.resolve('node_modules');

const CANDIDATES = [
  {
    parent: 'rolldown',
    binding: `@rolldown/binding-win32-${arch}-msvc`,
  },
  {
    parent: '@tailwindcss/oxide',
    binding: `@tailwindcss/oxide-win32-${arch}-msvc`,
  },
  {
    parent: 'lightningcss',
    binding: `lightningcss-win32-${arch}-msvc`,
  },
  {
    parent: 'esbuild',
    binding: `@esbuild/win32-${arch}`,
  },
];

const missingSpecs = [];

for (const {parent, binding} of CANDIDATES) {
  const parentPkgPath = path.join(nodeModulesDir, ...parent.split('/'), 'package.json');
  if (!fs.existsSync(parentPkgPath)) continue;

  const bindingPkgPath = path.join(nodeModulesDir, ...binding.split('/'), 'package.json');
  if (fs.existsSync(bindingPkgPath)) continue;

  try {
    const parentPkg = JSON.parse(fs.readFileSync(parentPkgPath, 'utf8'));
    const expectedVersion =
      parentPkg.optionalDependencies?.[binding] || parentPkg.version;
    if (expectedVersion) {
      missingSpecs.push(`${binding}@${expectedVersion}`);
    }
  } catch {
    // Ignore unreadable package.json
  }
}

if (missingSpecs.length === 0) {
  process.exit(0);
}

console.log(
  `[ensure-native-bindings] Installing missing Windows native bindings: ${missingSpecs.join(', ')}`,
);

// Use shell: true on Windows so npm.cmd resolves reliably across PowerShell & cmd
const result = spawnSync(
  'npm',
  ['install', '--no-save', '--package-lock=false', '--legacy-peer-deps', ...missingSpecs],
  {
    stdio: 'inherit',
    shell: true,
  },
);

if (result.status !== 0) {
  // Fallback via execFileSync if spawnSync failed unexpectedly
  try {
    execFileSync(
      'npm.cmd',
      ['install', '--no-save', '--package-lock=false', '--legacy-peer-deps', ...missingSpecs],
      {stdio: 'inherit'},
    );
  } catch (err) {
    console.error('[ensure-native-bindings] Failed to install Windows native bindings:', err);
    process.exit(1);
  }
}
