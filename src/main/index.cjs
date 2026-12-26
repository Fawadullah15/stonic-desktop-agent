const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

let mainWindow = null;
let agentModule = null;
let computerModule = null;
let shellModule = null;
let fileModule = null;
let memoryModule = null;
let browserModule = null;
let pathsModule = null;
let monitorModule = null;

// Dynamic import of ES modules
async function loadModules() {
  pathsModule = await import('./services/paths.js');
  shellModule = await import('./services/shell-runner.js');
  fileModule = await import('./services/file-service.js');
  memoryModule = await import('./services/memory-service.js');
  browserModule = await import('./services/browser-manager.js');
  computerModule = await import('./services/computer-manager.js');
  agentModule = await import('./services/agent-orchestrator.js');
  monitorModule = await import('./services/system-monitor.js');
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: 'Stonic AI - Reborn',
    backgroundColor: '#0A0D14',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    },
    frame: true,
  });

  // Link main window to services
  if (agentModule) agentModule.agentOrchestrator.setMainWindow(mainWindow);
  if (computerModule) computerModule.computerManager.setMainWindow(mainWindow);

  // Load UI
  const distPath = path.join(__dirname, '../../dist-renderer/index.html');
  const devUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173';

  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL(devUrl).catch(() => {
      mainWindow.loadFile(distPath);
    });
  } else if (fs.existsSync(distPath)) {
    mainWindow.loadFile(distPath);
  } else {
    mainWindow.loadURL(devUrl).catch(() => {
      mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
    });
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
    if (computerModule) computerModule.computerManager.shutdown();
  });
}

function registerIpcHandlers() {
  ipcMain.handle('get-app-version', () => '3.1.16-reborn');

  ipcMain.handle('get-detailed-system-info', () => {
    if (!monitorModule) return {};
    const stats = monitorModule.SystemMonitor.getSystemStats();
    return {
      ...stats,
      stonicDataPath: pathsModule ? pathsModule.defaultPaths.stonicDataDir : '',
    };
  });

  // Shell and System Command Execution
  ipcMain.handle('system-exec-command', async (_event, { command, timeoutMs }) => {
    if (!shellModule) return { exitCode: 1, stderr: 'Shell module not initialized' };
    return await shellModule.executeCommand(command, { timeoutMs });
  });

  ipcMain.handle('system-cancel-command', async (_event, { pid }) => {
    if (!shellModule) return false;
    return await shellModule.killProcessTree(pid);
  });

  // File Operations via fileService
  ipcMain.handle('system-fs-op', async (_event, { operation, path: targetPath, content, replacement, target, query }) => {
    if (!fileModule) return { error: 'File service not ready' };
    try {
      switch (operation) {
        case 'read':
          return await fileModule.fileService.readFile(targetPath);
        case 'write':
          return await fileModule.fileService.writeFile(targetPath, content);
        case 'edit':
          return await fileModule.fileService.editFile(targetPath, target, replacement);
        case 'list':
          return await fileModule.fileService.listFiles(targetPath);
        case 'search':
          return await fileModule.fileService.searchFiles(targetPath, query);
        case 'delete':
          return await fileModule.fileService.deletePath(targetPath);
        default:
          return { error: `Unsupported operation: ${operation}` };
      }
    } catch (err) {
      return { error: err.message };
    }
  });

  // Autonomous Agent
  ipcMain.handle('agent:run-task', async (_event, { task, maxSteps }) => {
    if (!agentModule) return { ok: false, error: 'Agent module not ready' };
    return await agentModule.agentOrchestrator.runTask(task, { maxSteps });
  });

  ipcMain.handle('agent:stop-task', () => {
    if (agentModule) agentModule.agentOrchestrator.stop();
    return { ok: true };
  });

  ipcMain.handle('agent:test-connection', async (_event, { provider, apiKey, model }) => {
    if (!agentModule) return { ok: false, error: 'Agent module not ready' };
    return await agentModule.agentOrchestrator.testConnection(provider, apiKey, model);
  });

  // Skills
  ipcMain.handle('skills:get-all', () => {
    if (!agentModule) return [];
    return agentModule.agentOrchestrator.getSkills();
  });

  ipcMain.handle('skills:toggle', (_event, { id, enabled }) => {
    if (!agentModule) return { ok: false };
    agentModule.agentOrchestrator.setSkillEnabled(id, enabled);
    return { ok: true };
  });

  // Computer Takeover & Desktop Vision
  ipcMain.handle('computer:run', (_event, { task, maxSteps }) => {
    if (!computerModule) return { ok: false, error: 'Computer manager not ready' };
    return computerModule.computerManager.runTask({ task, maxSteps });
  });

  ipcMain.handle('computer:stop', (_event, { taskId }) => {
    if (!computerModule) return { ok: false, error: 'Computer manager not ready' };
    return computerModule.computerManager.stop(taskId);
  });

  ipcMain.handle('computer:status', () => {
    if (!computerModule) return { status: 'idle', busy: false };
    return computerModule.computerManager.getStatus();
  });

  ipcMain.handle('computer:screenshot', async (_event, { filePath } = {}) => {
    if (!computerModule) return { ok: false, error: 'Computer manager not ready' };
    try {
      return await computerModule.computerManager.captureScreenshot(filePath);
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  // Memory Handlers
  ipcMain.handle('memory:list', (_event, opts) => {
    if (!memoryModule) return [];
    return memoryModule.memoryService.listMemories(opts);
  });

  ipcMain.handle('memory:remember', (_event, data) => {
    if (!memoryModule) return null;
    return memoryModule.memoryService.addMemory(data);
  });

  ipcMain.handle('memory:forget', (_event, { id }) => {
    if (!memoryModule) return { ok: false };
    return memoryModule.memoryService.deleteMemory(id);
  });

  ipcMain.handle('memory:get-soul', () => {
    if (!memoryModule) return '';
    return memoryModule.memoryService.getSoul();
  });

  ipcMain.handle('memory:save-soul', (_event, { content }) => {
    if (!memoryModule) return { ok: false };
    return memoryModule.memoryService.saveSoul(content);
  });

  ipcMain.handle('memory:intentions', () => {
    if (!memoryModule) return [];
    return memoryModule.memoryService.listIntentions();
  });

  ipcMain.handle('memory:intention-resolve', (_event, { id }) => {
    if (!memoryModule) return { ok: false };
    return memoryModule.memoryService.resolveIntention(id);
  });

  ipcMain.handle('memory:export', () => {
    if (!memoryModule) return null;
    return memoryModule.memoryService.exportMemoryDump();
  });

  // Settings
  ipcMain.handle('get-settings', () => {
    if (!pathsModule) return {};
    const configPath = pathsModule.defaultPaths.getConfigPath();
    if (fs.existsSync(configPath)) {
      try {
        return JSON.parse(fs.readFileSync(configPath, 'utf8'));
      } catch {}
    }
    return {
      provider: 'openrouter',
      model: 'openai/gpt-4o',
      apiKey: process.env.OPENROUTER_API_KEY || '',
      theme: 'midnight',
      fastMode: false,
    };
  });

  ipcMain.handle('save-settings', (_event, settings) => {
    if (!pathsModule) return { ok: false };
    const configPath = pathsModule.defaultPaths.getConfigPath();
    try {
      fs.writeFileSync(configPath, JSON.stringify(settings, null, 2), 'utf8');
      if (agentModule) agentModule.agentOrchestrator.setConfig(settings);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  // Process management with protection
  ipcMain.handle('get-processes', async () => {
    if (!monitorModule) return [];
    return await monitorModule.SystemMonitor.listProcesses(40);
  });

  ipcMain.handle('kill-process', async (_event, { pid }) => {
    if (!monitorModule) return false;
    try {
      return await monitorModule.SystemMonitor.terminateProcess(pid);
    } catch (err) {
      return { error: err.message };
    }
  });

  // Browser automation
  ipcMain.handle('browser-navigate', async (_event, { url }) => {
    if (!browserModule) return { error: 'Browser module not ready' };
    return await browserModule.browserManager.navigate(url);
  });

  ipcMain.handle('browser-extract', async () => {
    if (!browserModule) return { error: 'Browser module not ready' };
    return await browserModule.browserManager.extractContent();
  });

  ipcMain.handle('browser-search', async (_event, { query }) => {
    if (!browserModule) return { error: 'Browser module not ready' };
    return await browserModule.browserManager.searchWeb(query);
  });

  ipcMain.handle('browser-screenshot', async (_event, { filePath } = {}) => {
    if (!browserModule) return { error: 'Browser module not ready' };
    return await browserModule.browserManager.screenshot(filePath);
  });

  ipcMain.handle('browser-close', async () => {
    if (!browserModule) return { error: 'Browser module not ready' };
    return await browserModule.browserManager.close();
  });
}

app.whenReady().then(async () => {
  await loadModules();
  registerIpcHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
