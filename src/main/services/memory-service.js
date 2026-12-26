import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { defaultPaths } from './paths.js';

let DatabaseSync = null;
try {
  const sqlite = await import('node:sqlite');
  DatabaseSync = sqlite.DatabaseSync;
} catch {
  // node:sqlite not available in older runtimes
}

export class MemoryService {
  constructor(paths = defaultPaths) {
    this.paths = paths;
    this.dbFile = this.paths.getDatabasePath();
    this.backupFile = path.join(this.paths.memoryDir, 'memory_store.json');
    this.db = null;
    this.fallbackData = {
      memories: [],
      facts: [],
      intentions: [],
      sessions: [],
      history: [],
    };

    this.initDatabase();
    this.syncToMarkdown();
  }

  initDatabase() {
    if (DatabaseSync) {
      try {
        this.db = new DatabaseSync(this.dbFile);
        try {
          this.db.exec('PRAGMA journal_mode = WAL;');
          this.db.exec('PRAGMA busy_timeout = 5000;');
          this.db.exec('PRAGMA synchronous = NORMAL;');
        } catch {}
        // Create tables
        this.db.exec(`
          CREATE TABLE IF NOT EXISTS memories (
            id TEXT PRIMARY KEY,
            content TEXT NOT NULL,
            type TEXT NOT NULL,
            tags TEXT,
            confidence REAL DEFAULT 1.0,
            created_at TEXT NOT NULL
          );
          CREATE TABLE IF NOT EXISTS facts (
            id TEXT PRIMARY KEY,
            content TEXT NOT NULL,
            category TEXT NOT NULL,
            person TEXT DEFAULT 'User',
            created_at TEXT NOT NULL
          );
          CREATE TABLE IF NOT EXISTS intentions (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            description TEXT,
            priority TEXT DEFAULT 'Normal',
            resolved INTEGER DEFAULT 0,
            created_at TEXT NOT NULL,
            resolved_at TEXT
          );
          CREATE TABLE IF NOT EXISTS task_history (
            id TEXT PRIMARY KEY,
            instruction TEXT NOT NULL,
            steps INTEGER DEFAULT 0,
            status TEXT NOT NULL,
            response TEXT,
            created_at TEXT NOT NULL
          );
        `);
        return;
      } catch (err) {
        console.error('[MemoryService] SQLite initialization failed, using file fallback:', err.message);
      }
    }

    // Fallback JSON loader
    try {
      if (fs.existsSync(this.backupFile)) {
        this.fallbackData = JSON.parse(fs.readFileSync(this.backupFile, 'utf8'));
      }
    } catch {}
  }

  syncToMarkdown() {
    try {
      const memoryMdPath = this.paths.getMemoryMarkdownPath();
      const facts = this.listFacts();
      const memories = this.listMemories({ limit: 100 });
      const intentions = this.listIntentions();

      const lines = [
        '# Stonic AI Permanent Knowledge Core',
        `Last Synchronized: ${new Date().toISOString()}`,
        '',
        '## Curated Knowledge & Facts',
      ];

      for (const fact of facts) {
        lines.push(`- [${fact.category || 'General'}] ${fact.content}`);
      }

      lines.push('', '## Active Memories & Observations');
      for (const mem of memories) {
        lines.push(`- [Memory:${mem.type || 'Context'}] ${mem.content}`);
      }

      lines.push('', '## Active Goals & Intentions');
      for (const int of intentions.filter((i) => !i.resolved)) {
        lines.push(`- [${int.priority || 'Normal'}] ${int.title}: ${int.description || ''}`);
      }

      fs.writeFileSync(memoryMdPath, lines.join('\n'), 'utf8');
    } catch (err) {
      console.error('[MemoryService] Markdown sync error:', err.message);
    }
  }

  getSoul() {
    try {
      const soulPath = this.paths.getSoulPath();
      if (fs.existsSync(soulPath)) {
        return fs.readFileSync(soulPath, 'utf8');
      }
    } catch (err) {
      console.error('[MemoryService] SOUL.md read error:', err);
    }
    return '';
  }

  saveSoul(content) {
    try {
      fs.writeFileSync(this.paths.getSoulPath(), content, 'utf8');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  addMemory({ content, type = 'observation', tags = [], confidence = 1.0 }) {
    const memory = {
      id: 'mem_' + crypto.randomUUID().slice(0, 8),
      content,
      type,
      tags: Array.isArray(tags) ? tags.join(',') : String(tags),
      confidence,
      createdAt: new Date().toISOString(),
    };

    if (this.db) {
      const stmt = this.db.prepare(
        'INSERT INTO memories (id, content, type, tags, confidence, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      );
      stmt.run(memory.id, memory.content, memory.type, memory.tags, memory.confidence, memory.createdAt);
    } else {
      this.fallbackData.memories.unshift(memory);
      this.saveFallback();
    }

    this.syncToMarkdown();
    return memory;
  }

  listMemories({ limit = 50, query = '' } = {}) {
    if (this.db) {
      if (query) {
        const stmt = this.db.prepare(
          'SELECT id, content, type, tags, confidence, created_at as createdAt FROM memories WHERE content LIKE ? ORDER BY created_at DESC LIMIT ?'
        );
        return stmt.all(`%${query}%`, limit);
      }
      const stmt = this.db.prepare(
        'SELECT id, content, type, tags, confidence, created_at as createdAt FROM memories ORDER BY created_at DESC LIMIT ?'
      );
      return stmt.all(limit);
    }

    let result = this.fallbackData.memories;
    if (query) {
      const q = query.toLowerCase();
      result = result.filter((m) => m.content.toLowerCase().includes(q));
    }
    return result.slice(0, limit);
  }

  deleteMemory(id) {
    if (this.db) {
      const stmt = this.db.prepare('DELETE FROM memories WHERE id = ?');
      stmt.run(id);
    } else {
      this.fallbackData.memories = this.fallbackData.memories.filter((m) => m.id !== id);
      this.saveFallback();
    }
    this.syncToMarkdown();
    return { ok: true };
  }

  addFact({ content, category = 'General', person = 'User' }) {
    const fact = {
      id: 'fact_' + crypto.randomUUID().slice(0, 8),
      content,
      category,
      person,
      createdAt: new Date().toISOString(),
    };

    if (this.db) {
      const stmt = this.db.prepare(
        'INSERT INTO facts (id, content, category, person, created_at) VALUES (?, ?, ?, ?, ?)'
      );
      stmt.run(fact.id, fact.content, fact.category, fact.person, fact.createdAt);
    } else {
      this.fallbackData.facts.unshift(fact);
      this.saveFallback();
    }

    this.syncToMarkdown();
    return fact;
  }

  listFacts() {
    if (this.db) {
      const stmt = this.db.prepare(
        'SELECT id, content, category, person, created_at as createdAt FROM facts ORDER BY created_at DESC'
      );
      return stmt.all();
    }
    return this.fallbackData.facts;
  }

  addIntention({ title, description = '', priority = 'Normal' }) {
    const int = {
      id: 'int_' + crypto.randomUUID().slice(0, 8),
      title,
      description,
      priority,
      resolved: false,
      createdAt: new Date().toISOString(),
    };

    if (this.db) {
      const stmt = this.db.prepare(
        'INSERT INTO intentions (id, title, description, priority, resolved, created_at) VALUES (?, ?, ?, ?, 0, ?)'
      );
      stmt.run(int.id, int.title, int.description, int.priority, int.createdAt);
    } else {
      this.fallbackData.intentions.push(int);
      this.saveFallback();
    }

    this.syncToMarkdown();
    return int;
  }

  resolveIntention(id) {
    const resolvedAt = new Date().toISOString();
    if (this.db) {
      const stmt = this.db.prepare(
        'UPDATE intentions SET resolved = 1, resolved_at = ? WHERE id = ?'
      );
      stmt.run(resolvedAt, id);
    } else {
      const target = this.fallbackData.intentions.find((i) => i.id === id);
      if (target) {
        target.resolved = true;
        target.resolvedAt = resolvedAt;
        this.saveFallback();
      }
    }
    this.syncToMarkdown();
    return { ok: true };
  }

  listIntentions() {
    if (this.db) {
      const stmt = this.db.prepare(
        'SELECT id, title, description, priority, resolved, created_at as createdAt, resolved_at as resolvedAt FROM intentions ORDER BY created_at DESC'
      );
      return stmt.all().map((r) => ({ ...r, resolved: Boolean(r.resolved) }));
    }
    return this.fallbackData.intentions;
  }

  recordTaskHistory({ instruction, steps, status, response }) {
    const id = 'task_' + Date.now();
    const createdAt = new Date().toISOString();
    let recorded = false;
    if (this.db) {
      try {
        const stmt = this.db.prepare(
          'INSERT INTO task_history (id, instruction, steps, status, response, created_at) VALUES (?, ?, ?, ?, ?, ?)'
        );
        stmt.run(id, instruction, steps, status, response || '', createdAt);
        recorded = true;
      } catch (err) {
        // Fallback gracefully on concurrent database locks
      }
    }
    if (!recorded) {
      this.fallbackData.history.unshift({ id, instruction, steps, status, response, createdAt });
      this.saveFallback();
    }
  }

  saveFallback() {
    try {
      fs.writeFileSync(this.backupFile, JSON.stringify(this.fallbackData, null, 2), 'utf8');
    } catch {}
  }

  exportMemoryDump() {
    return {
      facts: this.listFacts(),
      memories: this.listMemories({ limit: 1000 }),
      intentions: this.listIntentions(),
      soul: this.getSoul(),
      exportedAt: new Date().toISOString(),
    };
  }
}

export const memoryService = new MemoryService();
