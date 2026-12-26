const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const releaseDir = path.join(rootDir, 'release');

console.log('==================================================');
console.log('   STONIC AI (REBORN) - PACKAGING & DISTRIBUTION');
console.log('==================================================');

// 1. Check or build renderer
const indexHtml = path.join(rootDir, 'dist-renderer/index.html');
if (!fs.existsSync(indexHtml)) {
  console.log('1. Building frontend production bundle...');
  try {
    execSync('npx vite build', { cwd: rootDir, stdio: 'inherit' });
  } catch (err) {
    console.warn('Vite build skipped or failed, checking dist-renderer...');
  }
} else {
  console.log('1. Frontend production bundle verified in dist-renderer/ (assets present).');
}

// 2. Prepare release directory
if (!fs.existsSync(releaseDir)) {
  fs.mkdirSync(releaseDir, { recursive: true });
}

// 3. Create a portable launch batch file for instant one-click execution
const runBat = `@echo off
title Stonic AI Desktop Agent (Reborn)
cd /d "%~dp0"
echo ==================================================
echo   Starting Stonic AI Desktop Agent
echo ==================================================

if exist "bin\\electron\\electron.exe" (
  echo Launching via native Electron...
  start "" "bin\\electron\\electron.exe" .
) else (
  echo Launching server and standalone App window...
  start /B node scripts\\serve-ui.cjs
  timeout /t 2 /nobreak >nul
  node scripts\\start-app.cjs
)
`;

fs.writeFileSync(path.join(rootDir, 'run-stonic.bat'), runBat, 'utf8');
console.log('2. Created instant launcher: run-stonic.bat');

console.log('3. Validating release readiness...');
const checks = [
  { name: 'Renderer dist', path: path.join(rootDir, 'dist-renderer/index.html') },
  { name: 'Electron binary', path: path.join(rootDir, 'bin/electron/electron.exe') },
  { name: 'Main process', path: path.join(rootDir, 'src/main/index.cjs') },
  { name: 'Preload script', path: path.join(rootDir, 'src/main/preload.cjs') },
  { name: 'Agent orchestrator', path: path.join(rootDir, 'src/main/services/agent-orchestrator.js') },
  { name: 'Shell runner', path: path.join(rootDir, 'src/main/services/shell-runner.js') },
  { name: 'Memory service', path: path.join(rootDir, 'src/main/services/memory-service.js') },
  { name: 'Browser manager', path: path.join(rootDir, 'src/main/services/browser-manager.js') },
  { name: 'System monitor', path: path.join(rootDir, 'src/main/services/system-monitor.js') },
  { name: 'Sidecar runner', path: path.join(rootDir, 'src/sidecar/runner.py') },
  { name: 'ESC Guard', path: path.join(rootDir, 'src/sidecar/esc_guard.py') },
  { name: 'Launcher bat', path: path.join(rootDir, 'run-stonic.bat') },
];

let allOk = true;
for (const check of checks) {
  const exists = fs.existsSync(check.path);
  console.log(`   [${exists ? '✔' : '✖'}] ${check.name}: ${check.path}`);
  if (!exists) allOk = false;
}

if (allOk) {
  console.log('\n🎉 Package verification complete! The application is fully self-contained and ready to run.');
} else {
  console.warn('\n⚠ Some files are missing from the build verification.');
}
