import os from 'os';
import { executeCommand, killProcessTree } from './shell-runner.js';

// Protected Windows critical system processes
const PROTECTED_PROCESSES = new Set([
  'system',
  'system idle process',
  'csrss.exe',
  'lsass.exe',
  'smss.exe',
  'services.exe',
  'winlogon.exe',
  'explorer.exe',
  'svchost.exe',
  'wininit.exe',
]);

export class SystemMonitor {
  static getSystemStats() {
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const cpus = os.cpus();

    return {
      platform: os.platform(),
      release: os.release(),
      arch: os.arch(),
      hostname: os.hostname(),
      uptimeHours: Math.round((os.uptime() / 3600) * 10) / 10,
      cpuModel: cpus[0]?.model || 'Unknown',
      cpuCores: cpus.length,
      totalMemoryMb: Math.round(totalMem / (1024 * 1024)),
      freeMemoryMb: Math.round(freeMem / (1024 * 1024)),
      usedMemoryMb: Math.round(usedMem / (1024 * 1024)),
      usedMemoryPercent: Math.round((usedMem / totalMem) * 100),
    };
  }

  static async listProcesses(limit = 40) {
    const cmd = `Get-Process | Sort-Object WorkingSet -Descending | Select-Object -First ${limit} Id, ProcessName, WorkingSet, CPU | ConvertTo-Json`;
    const res = await executeCommand(cmd, { timeoutMs: 10000 });

    try {
      const parsed = JSON.parse(res.stdout);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      return list.map((p) => {
        const name = p.ProcessName || 'Unknown';
        const nameLower = name.toLowerCase();
        const isProtected = PROTECTED_PROCESSES.has(nameLower) || PROTECTED_PROCESSES.has(nameLower + '.exe');

        return {
          pid: p.Id,
          name,
          memoryMb: Math.round((p.WorkingSet || 0) / (1024 * 1024)),
          cpu: Math.round((p.CPU || 0) * 10) / 10,
          protected: isProtected,
        };
      });
    } catch {
      return [];
    }
  }

  static async terminateProcess(pid, force = false) {
    // Look up process name first to prevent killing protected processes
    const checkCmd = `Get-Process -Id ${pid} -ErrorAction SilentlyContinue | Select-Object -ExpandProperty ProcessName`;
    const checkRes = await executeCommand(checkCmd, { timeoutMs: 5000 });
    const name = checkRes.stdout.trim().toLowerCase();

    if (name && (PROTECTED_PROCESSES.has(name) || PROTECTED_PROCESSES.has(name + '.exe'))) {
      throw new Error(`Cannot terminate protected Windows system process: ${name}`);
    }

    return await killProcessTree(pid);
  }
}
