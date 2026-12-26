const { contextBridge, ipcRenderer } = require('electron');

const ALLOWED_INVOKE_CHANNELS = new Set([
  'get-app-version',
  'get-detailed-system-info',
  'system-exec-command',
  'system-cancel-command',
  'system-fs-op',
  'agent:run-task',
  'agent:stop-task',
  'agent:test-connection',
  'skills:get-all',
  'skills:toggle',
  'computer:run',
  'computer:stop',
  'computer:status',
  'computer:screenshot',
  'memory:list',
  'memory:remember',
  'memory:forget',
  'memory:get-soul',
  'memory:save-soul',
  'memory:intentions',
  'memory:intention-resolve',
  'memory:export',
  'get-settings',
  'save-settings',
  'get-processes',
  'kill-process',
  'browser-navigate',
  'browser-extract',
  'browser-search',
  'browser-screenshot',
  'browser-close',
]);

const ALLOWED_ON_CHANNELS = new Set([
  'agent:start',
  'agent:step_start',
  'agent:thought',
  'agent:tool_call',
  'agent:tool_result',
  'agent:done',
  'agent:error',
  'agent:log',
  'agent:stopped',
  'computer:event',
]);

contextBridge.exposeInMainWorld('electronAPI', {
  invoke: (channel, ...args) => {
    if (!ALLOWED_INVOKE_CHANNELS.has(channel)) {
      return Promise.reject(new Error(`Unauthorized IPC invoke channel: ${channel}`));
    }
    return ipcRenderer.invoke(channel, ...args);
  },
  send: (channel, ...args) => {
    if (!ALLOWED_INVOKE_CHANNELS.has(channel)) {
      console.warn(`Unauthorized IPC send channel: ${channel}`);
      return;
    }
    return ipcRenderer.send(channel, ...args);
  },
  on: (channel, callback) => {
    if (!ALLOWED_ON_CHANNELS.has(channel)) {
      console.warn(`Unauthorized IPC listener channel: ${channel}`);
      return () => {};
    }
    const subscription = (_event, ...args) => callback(...args);
    ipcRenderer.on(channel, subscription);
    return () => ipcRenderer.removeListener(channel, subscription);
  },

  // Specific convenience methods
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  getDetailedSystemInfo: () => ipcRenderer.invoke('get-detailed-system-info'),
  executeCommand: (cmd, opts) => ipcRenderer.invoke('system-exec-command', { command: cmd, ...opts }),
  cancelCommand: (pid) => ipcRenderer.invoke('system-cancel-command', { pid }),
  runAgentTask: (task, opts) => ipcRenderer.invoke('agent:run-task', { task, ...opts }),
  stopAgentTask: () => ipcRenderer.invoke('agent:stop-task'),
  testConnection: (provider, apiKey, model) => ipcRenderer.invoke('agent:test-connection', { provider, apiKey, model }),
  getSkills: () => ipcRenderer.invoke('skills:get-all'),
  toggleSkill: (id, enabled) => ipcRenderer.invoke('skills:toggle', { id, enabled }),
  runComputerTask: (task, opts) => ipcRenderer.invoke('computer:run', { task, ...opts }),
  stopComputerTask: (taskId) => ipcRenderer.invoke('computer:stop', { taskId }),
  getComputerStatus: () => ipcRenderer.invoke('computer:status'),
  captureScreenshot: (filePath) => ipcRenderer.invoke('computer:screenshot', { filePath }),
  loadMemories: (opts) => ipcRenderer.invoke('memory:list', opts),
  saveMemory: (data) => ipcRenderer.invoke('memory:remember', data),
  deleteMemory: (id) => ipcRenderer.invoke('memory:forget', { id }),
  getSoul: () => ipcRenderer.invoke('memory:get-soul'),
  saveSoul: (content) => ipcRenderer.invoke('memory:save-soul', { content }),
  loadIntentions: () => ipcRenderer.invoke('memory:intentions'),
  resolveIntention: (id) => ipcRenderer.invoke('memory:intention-resolve', { id }),
  exportMemory: () => ipcRenderer.invoke('memory:export'),
  getSettings: () => ipcRenderer.invoke('get-settings'),
  saveSettings: (settings) => ipcRenderer.invoke('save-settings', settings),
  getProcesses: () => ipcRenderer.invoke('get-processes'),
  killProcess: (pid) => ipcRenderer.invoke('kill-process', { pid }),
  browserNavigate: (url) => ipcRenderer.invoke('browser-navigate', { url }),
  browserExtract: () => ipcRenderer.invoke('browser-extract'),
  browserSearch: (query) => ipcRenderer.invoke('browser-search', { query }),
  browserScreenshot: (filePath) => ipcRenderer.invoke('browser-screenshot', { filePath }),
  browserClose: () => ipcRenderer.invoke('browser-close'),
});
