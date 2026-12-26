const express = require('express');
const path = require('path');
const cors = require('cors');
const fs = require('fs');

async function main() {
  const pathsModule = await import('../src/main/services/paths.js');
  const shellModule = await import('../src/main/services/shell-runner.js');
  const fileModule = await import('../src/main/services/file-service.js');
  const memoryModule = await import('../src/main/services/memory-service.js');
  const browserModule = await import('../src/main/services/browser-manager.js');
  const computerModule = await import('../src/main/services/computer-manager.js');
  const agentModule = await import('../src/main/services/agent-orchestrator.js');
  const monitorModule = await import('../src/main/services/system-monitor.js');

  const app = express();
  app.use(cors());
  app.use(express.json());

  const distDir = path.resolve(__dirname, '../dist-renderer');
  app.use(express.static(distDir));

  // System Stats
  app.get('/api/system/info', (req, res) => {
    const stats = monitorModule.SystemMonitor.getSystemStats();
    res.json({
      ...stats,
      stonicDataPath: pathsModule.defaultPaths.stonicDataDir,
    });
  });

  // Autonomous Agent
  app.post('/api/agent/run', async (req, res) => {
    const { task, maxSteps } = req.body;
    const result = await agentModule.agentOrchestrator.runTask(task, { maxSteps });
    res.json(result);
  });

  app.post('/api/agent/stop', (req, res) => {
    agentModule.agentOrchestrator.stop();
    res.json({ ok: true });
  });

  app.post('/api/agent/test-connection', async (req, res) => {
    const { provider, apiKey, model } = req.body;
    const result = await agentModule.agentOrchestrator.testConnection(provider, apiKey, model);
    res.json(result);
  });

  // Skills
  app.get('/api/skills', (req, res) => {
    res.json(agentModule.agentOrchestrator.getSkills());
  });

  app.post('/api/skills/toggle', (req, res) => {
    const { id, enabled } = req.body;
    agentModule.agentOrchestrator.setSkillEnabled(id, enabled);
    res.json({ ok: true });
  });

  // Computer Use
  app.post('/api/computer/run', async (req, res) => {
    const { task, maxSteps } = req.body;
    const result = computerModule.computerManager.runTask({ task, maxSteps });
    res.json(result);
  });

  app.post('/api/computer/stop', (req, res) => {
    const { taskId } = req.body;
    const result = computerModule.computerManager.stop(taskId);
    res.json(result);
  });

  app.post('/api/computer/screenshot', async (req, res) => {
    try {
      const result = await computerModule.computerManager.captureScreenshot(req.body.filePath);
      res.json(result);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.get('/api/computer/status', (req, res) => {
    res.json(computerModule.computerManager.getStatus());
  });

  // Memory & SOUL
  app.get('/api/memories', (req, res) => {
    res.json(memoryModule.memoryService.listMemories(req.query));
  });

  app.post('/api/memories', (req, res) => {
    res.json(memoryModule.memoryService.addMemory(req.body));
  });

  app.delete('/api/memories/:id', (req, res) => {
    res.json(memoryModule.memoryService.deleteMemory(req.params.id));
  });

  app.get('/api/soul', (req, res) => {
    res.json({ soul: memoryModule.memoryService.getSoul() });
  });

  app.post('/api/soul', (req, res) => {
    res.json(memoryModule.memoryService.saveSoul(req.body.content));
  });

  app.get('/api/memory/export', (req, res) => {
    res.json(memoryModule.memoryService.exportMemoryDump());
  });

  // Process Monitor & Management
  app.get('/api/processes', async (req, res) => {
    const list = await monitorModule.SystemMonitor.listProcesses(40);
    res.json(list);
  });

  app.post('/api/processes/kill', async (req, res) => {
    const { pid } = req.body;
    try {
      const killed = await monitorModule.SystemMonitor.terminateProcess(pid);
      res.json({ ok: killed });
    } catch (err) {
      res.status(400).json({ ok: false, error: err.message });
    }
  });

  // Browser Automation
  app.post('/api/browser/search', async (req, res) => {
    try {
      const results = await browserModule.browserManager.searchWeb(req.body.query);
      res.json(results);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/browser/screenshot', async (req, res) => {
    try {
      const b64 = await browserModule.browserManager.screenshot(req.body.filePath);
      res.json({ ok: true, length: b64.length });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  const PORT = process.env.PORT || 4200;
  app.listen(PORT, '127.0.0.1', () => {
    console.log(`Stonic Desktop Server running at http://127.0.0.1:${PORT}`);
  });
}

main().catch(console.error);
