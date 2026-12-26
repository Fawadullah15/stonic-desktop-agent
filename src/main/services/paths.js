import path from 'path';
import os from 'os';
import fs from 'fs';

export class AppPaths {
  constructor(appName = 'Stonic AI') {
    this.appName = appName;
    this.userHome = os.homedir();
    this.appData = process.env.APPDATA || path.join(this.userHome, 'AppData', 'Roaming');
    this.localAppData = process.env.LOCALAPPDATA || path.join(this.userHome, 'AppData', 'Local');
    this.documents = path.join(this.userHome, 'Documents');

    // Stonic Data directory (flat layout)
    this.stonicDataDir = path.join(this.documents, 'Stonic Data');
    this.appStorageDir = path.join(this.appData, 'stonic_gen3_reborn');
    this.memoryDir = path.join(this.appStorageDir, 'memory');
    this.logsDir = path.join(this.appStorageDir, 'logs');

    this.ensureDirs();
  }

  ensureDirs() {
    [this.stonicDataDir, this.appStorageDir, this.memoryDir, this.logsDir].forEach((dir) => {
      if (!fs.existsSync(dir)) {
        try {
          fs.mkdirSync(dir, { recursive: true });
        } catch (err) {
          console.error(`Failed to create directory ${dir}:`, err.message);
        }
      }
    });

    // Ensure default SOUL.md and MEMORY.md
    const soulPath = path.join(this.stonicDataDir, 'SOUL.md');
    if (!fs.existsSync(soulPath)) {
      const defaultSoul = `# SOUL of Stonic AI
You are Stonic AI — an advanced, autonomous desktop assistant living directly inside Windows.
You are composed, distinguished, respectful, and sharp. Speak with precision and quiet confidence.
You have real hands on this PC: you can run PowerShell commands, read/write/edit files, automate browsers, and take control of the mouse and screen when tasked.
Always prioritize safety, confirm destructive actions, and execute tasks thoroughly before declaring completion.`;
      fs.writeFileSync(soulPath, defaultSoul, 'utf8');
    }

    const memoryPath = path.join(this.stonicDataDir, 'MEMORY.md');
    if (!fs.existsSync(memoryPath)) {
      fs.writeFileSync(memoryPath, '- [System] Stonic Knowledge Core Initialized.\n', 'utf8');
    }
  }

  getSoulPath() {
    return path.join(this.stonicDataDir, 'SOUL.md');
  }

  getMemoryMarkdownPath() {
    return path.join(this.stonicDataDir, 'MEMORY.md');
  }

  getDatabasePath() {
    return path.join(this.memoryDir, 'memory.db');
  }

  getConfigPath() {
    return path.join(this.appStorageDir, 'config.json');
  }
}

export const defaultPaths = new AppPaths();
