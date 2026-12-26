import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import readline from 'readline';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class ComputerManager {
  constructor(mainWindow = null) {
    this.mainWindow = mainWindow;
    this.child = null;
    this.status = 'idle'; // idle | loading | ready | busy | error
    this.currentTask = null;
    this.results = new Map();
    this.pendingRequests = new Map();
    this.sidecarScript = path.resolve(__dirname, '../../sidecar/runner.py');
    this.pythonExe = this.findPythonExe();
  }

  setMainWindow(win) {
    this.mainWindow = win;
  }

  findPythonExe() {
    // 1. Embedded python from Stonic AI
    const embedded = 'C:\\Users\\Pc\\AppData\\Local\\Programs\\Stonic AI\\resources\\python-embedded\\python.exe';
    if (fs.existsSync(embedded)) {
      return embedded;
    }
    // 2. System python
    const sysPy = 'C:\\Users\\Pc\\AppData\\Local\\Programs\\Python\\Python312\\python.exe';
    if (fs.existsSync(sysPy)) {
      return sysPy;
    }
    return 'python.exe';
  }

  emit(event, data) {
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send('computer:event', { event, ...data });
    }
  }

  start() {
    if (this.child) return;

    this.status = 'loading';
    this.emit('status', { status: this.status });

    try {
      this.child = spawn(this.pythonExe, ['-u', this.sidecarScript], {
        cwd: path.dirname(this.sidecarScript),
        env: { ...process.env, PYTHONUNBUFFERED: '1' },
        windowsHide: true,
      });

      const rl = readline.createInterface({ input: this.child.stdout });
      rl.on('line', (line) => {
        try {
          const msg = JSON.parse(line.trim());
          this.handleSidecarMessage(msg);
        } catch {
          // Non-JSON output
        }
      });

      this.child.stderr.on('data', (data) => {
        console.error('[Sidecar Stderr]:', data.toString());
      });

      this.child.on('close', (code) => {
        this.status = 'idle';
        this.child = null;
        this.emit('status', { status: this.status, exitCode: code });
      });

      this.child.on('error', (err) => {
        console.error('[Sidecar Error]:', err);
        this.status = 'error';
        this.emit('status', { status: this.status, error: err.message });
      });
    } catch (err) {
      console.error('[ComputerManager] Spawn error:', err);
      this.status = 'error';
    }
  }

  handleSidecarMessage(msg) {
    const { event } = msg;

    if (msg.id && this.pendingRequests.has(msg.id)) {
      const handler = this.pendingRequests.get(msg.id);
      this.pendingRequests.delete(msg.id);
      if (msg.error) {
        handler.reject(new Error(msg.error));
      } else {
        handler.resolve(msg.result !== undefined ? msg.result : msg);
      }
    }

    if (event === 'ready') {
      this.status = 'ready';
      this.emit('ready', msg);
    } else if (event === 'step') {
      this.emit('step', msg);
    } else if (event === 'task_started') {
      this.status = 'busy';
      this.emit('task_started', msg);
    } else if (event === 'task_done') {
      this.status = 'ready';
      this.currentTask = null;
      if (msg.id) {
        this.results.set(msg.id, msg);
      }
      this.emit('task_done', msg);
    } else {
      this.emit(event, msg);
    }
  }

  send(cmdObj) {
    if (!this.child || !this.child.stdin.writable) {
      this.start();
    }
    const line = JSON.stringify(cmdObj) + '\n';
    this.child.stdin.write(line);
  }

  async captureScreenshot(filePath = null) {
    const id = 'req_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pendingRequests.delete(id);
        reject(new Error('Screenshot request timed out'));
      }, 10000);

      this.pendingRequests.set(id, {
        resolve: (data) => {
          clearTimeout(timer);
          resolve(data);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });

      this.send({ cmd: 'screenshot', id, path: filePath });
    });
  }

  async executeAction(action, params = {}) {
    const id = 'req_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pendingRequests.delete(id);
        reject(new Error(`Action '${action}' request timed out`));
      }, 10000);

      this.pendingRequests.set(id, {
        resolve: (data) => {
          clearTimeout(timer);
          resolve(data);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });

      this.send({ cmd: 'action', id, action, params });
    });
  }

  runTask({ taskId, task, maxSteps = 50 }) {
    const id = taskId || 'task_' + Date.now();
    this.currentTask = { id, task, maxSteps, startedAt: Date.now() };
    this.send({
      cmd: 'run',
      id,
      task,
      max_steps: maxSteps,
    });
    return { ok: true, taskId: id };
  }

  stop(taskId) {
    this.send({ cmd: 'stop', id: taskId });
    return { ok: true };
  }

  getStatus() {
    return {
      status: this.status,
      busy: this.status === 'busy',
      currentTask: this.currentTask,
    };
  }

  getResult(taskId) {
    return this.results.get(taskId) || null;
  }

  shutdown() {
    if (this.child) {
      try {
        this.send({ cmd: 'shutdown' });
        this.child.kill();
      } catch {}
      this.child = null;
    }
  }
}

export const computerManager = new ComputerManager();
