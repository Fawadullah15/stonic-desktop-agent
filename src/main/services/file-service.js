import fs from 'fs';
import path from 'path';

export class FileService {
  constructor(baseDir = process.cwd()) {
    this.baseDir = path.resolve(baseDir);
  }

  resolvePath(targetPath) {
    if (!targetPath) return this.baseDir;
    if (path.isAbsolute(targetPath)) return path.normalize(targetPath);
    return path.normalize(path.join(this.baseDir, targetPath));
  }

  async readFile(filePath) {
    const resolved = this.resolvePath(filePath);
    if (!fs.existsSync(resolved)) {
      throw new Error(`File not found: ${resolved}`);
    }
    const stat = fs.statSync(resolved);
    if (stat.isDirectory()) {
      throw new Error(`Path is a directory, not a file: ${resolved}`);
    }
    const content = fs.readFileSync(resolved, 'utf8');
    return {
      path: resolved,
      content: content.slice(0, 100000),
      size: stat.size,
      totalLength: content.length,
    };
  }

  async writeFile(filePath, content) {
    const resolved = this.resolvePath(filePath);
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
    fs.writeFileSync(resolved, content || '', 'utf8');
    return {
      ok: true,
      path: resolved,
      bytesWritten: Buffer.byteLength(content || ''),
    };
  }

  async editFile(filePath, target, replacement) {
    const resolved = this.resolvePath(filePath);
    if (!fs.existsSync(resolved)) {
      throw new Error(`File not found: ${resolved}`);
    }
    let content = fs.readFileSync(resolved, 'utf8');
    if (!content.includes(target)) {
      throw new Error(`Target text to replace was not found in ${resolved}`);
    }
    content = content.replace(target, replacement);
    fs.writeFileSync(resolved, content, 'utf8');
    return { ok: true, path: resolved };
  }

  async listFiles(dirPath = '.') {
    const resolved = this.resolvePath(dirPath);
    if (!fs.existsSync(resolved)) {
      throw new Error(`Directory not found: ${resolved}`);
    }
    const entries = fs.readdirSync(resolved, { withFileTypes: true });
    return {
      path: resolved,
      items: entries.map((e) => ({
        name: e.name,
        isDirectory: e.isDirectory(),
        size: e.isFile() ? fs.statSync(path.join(resolved, e.name)).size : null,
      })),
    };
  }

  async searchFiles(dirPath = '.', query = '', options = {}) {
    const resolved = this.resolvePath(dirPath);
    const results = [];
    const maxResults = options.maxResults || 20;

    const walk = (currentDir, depth = 0) => {
      if (depth > 6 || results.length >= maxResults) return;
      let entries = [];
      try {
        entries = fs.readdirSync(currentDir, { withFileTypes: true });
      } catch {
        return;
      }

      for (const entry of entries) {
        if (results.length >= maxResults) break;
        if (entry.name === 'node_modules' || entry.name === '.git') continue;

        const fullPath = path.join(currentDir, entry.name);
        const relPath = path.relative(resolved, fullPath);

        // Check filename match
        if (entry.name.toLowerCase().includes(query.toLowerCase())) {
          results.push({ path: relPath, type: entry.isDirectory() ? 'directory' : 'file', match: 'filename' });
          if (entry.isDirectory()) continue;
        }

        if (entry.isDirectory()) {
          walk(fullPath, depth + 1);
        } else if (entry.isFile() && results.length < maxResults) {
          // Check file content match for text files under 1MB
          try {
            const stat = fs.statSync(fullPath);
            if (stat.size < 1024 * 1024) {
              const text = fs.readFileSync(fullPath, 'utf8');
              const index = text.toLowerCase().indexOf(query.toLowerCase());
              if (index !== -1) {
                const snippet = text.slice(Math.max(0, index - 40), Math.min(text.length, index + 80)).replace(/\s+/g, ' ');
                results.push({
                  path: relPath,
                  type: 'file',
                  match: 'content',
                  snippet: '...' + snippet + '...',
                });
              }
            }
          } catch {}
        }
      }
    };

    walk(resolved, 0);
    return { query, path: resolved, results };
  }

  async createDirectory(dirPath) {
    const resolved = this.resolvePath(dirPath);
    fs.mkdirSync(resolved, { recursive: true });
    return { ok: true, path: resolved };
  }

  async deletePath(targetPath, options = {}) {
    const resolved = this.resolvePath(targetPath);
    const normalized = resolved.toLowerCase().replace(/[\/\\]+$/, '');
    const systemRoots = ['c:', 'c:\\windows', 'c:\\program files', 'c:\\program files (x86)', 'c:\\users'];
    if (systemRoots.some((r) => normalized === r || normalized.startsWith(r + '\\') || normalized.startsWith(r + '/'))) {
      throw new Error(`SECURITY ERROR: Deletion of critical system path is prohibited: ${resolved}`);
    }
    if (options.requireConfirmation && !options.confirmed) {
      throw new Error(`CONFIRMATION REQUIRED: Deletion of '${resolved}' requires explicit user confirmation.`);
    }
    if (!fs.existsSync(resolved)) {
      return { ok: true, message: 'Already nonexistent' };
    }
    const stat = fs.statSync(resolved);
    if (stat.isDirectory()) {
      fs.rmSync(resolved, { recursive: true, force: true });
    } else {
      fs.unlinkSync(resolved);
    }
    return { ok: true, deleted: resolved };
  }
}

export const fileService = new FileService();
