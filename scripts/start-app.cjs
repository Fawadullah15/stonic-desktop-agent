const path = require('path');
const { spawn, execSync } = require('child_process');
const fs = require('fs');

const projectDir = path.resolve(__dirname, '..');
const localElectron = path.join(projectDir, 'bin/electron/electron.exe');
const msedgePaths = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
];

console.log('==================================================');
console.log('   STONIC AI (REBORN) - APPLICATION LAUNCHER');
console.log('==================================================');
console.log('Project Directory:', projectDir);

function findBrowser() {
  for (const p of msedgePaths) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

if (fs.existsSync(localElectron)) {
  console.log('🚀 Launching via Native Electron Runtime:', localElectron);
  const child = spawn(localElectron, [projectDir], {
    cwd: projectDir,
    env: {
      ...process.env,
      NODE_ENV: 'production',
    },
    stdio: 'inherit',
    detached: false
  });

  child.on('close', (code) => {
    console.log(`Electron process exited with code ${code}`);
    process.exit(code || 0);
  });

  child.on('error', (err) => {
    console.error('Failed to launch Electron:', err.message);
    fallbackToBrowserApp();
  });
} else {
  fallbackToBrowserApp();
}

function fallbackToBrowserApp() {
  const browser = findBrowser();
  const url = 'http://127.0.0.1:4200';
  console.log('⚡ Launching Standalone Desktop App via WebView/App mode...');
  console.log('URL:', url);

  if (browser) {
    console.log('Using browser binary:', browser);
    const args = [
      `--app=${url}`,
      '--window-size=1400,900',
      `--user-data-dir=${path.join(process.env.LOCALAPPDATA || 'C:\\Temp', 'StonicDesktopReborn', 'Profile')}`
    ];
    spawn(browser, args, { detached: true, stdio: 'ignore' });
    console.log('✅ Desktop App window opened.');
  } else {
    console.log('Opening in default system browser...');
    const startCmd = process.platform === 'win32' ? 'start' : 'open';
    execSync(`${startCmd} ${url}`);
  }
}
