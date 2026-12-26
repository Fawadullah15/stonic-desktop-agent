import { spawn } from 'child_process';
import os from 'os';

const COMMAND_ENV_VAR = 'STONIC_OS_EXEC_COMMAND';
const PS_EXIT_PARSE_ERROR = 97;
const PS_EXIT_NOT_FOUND = 98;
const PARSE_ERROR_MARKER = 'STONIC_PARSE_ERROR:';
const NOT_FOUND_MARKER = 'STONIC_NOT_FOUND:';
const MAX_CAPTURE_BYTES = 2 * 1024 * 1024; // 2MB

// PowerShell wrapper script that safely parses and executes the command from env var
const POWERSHELL_WRAPPER = [
  "$ProgressPreference='SilentlyContinue'",
  'try{[Console]::OutputEncoding=[Text.Encoding]::UTF8}catch{}',
  `$__stonicSrc=[Environment]::GetEnvironmentVariable('${COMMAND_ENV_VAR}')`,
  `[Environment]::SetEnvironmentVariable('${COMMAND_ENV_VAR}',$null)`,
  '$__stonicTok=$null',
  '$__stonicErr=$null',
  '$__stonicAst=[Management.Automation.Language.Parser]::ParseInput($__stonicSrc,[ref]$__stonicTok,[ref]$__stonicErr)',
  `if($__stonicErr.Count -gt 0){[Console]::Error.WriteLine('${PARSE_ERROR_MARKER} '+$__stonicErr[0].Message);exit ${PS_EXIT_PARSE_ERROR}}`,
  '$__stonicFns=@($__stonicAst.FindAll({param($n)$n -is [Management.Automation.Language.FunctionDefinitionAst]},$true)|ForEach-Object{$_.Name})',
  '$__stonicFirst=$__stonicAst.Find({param($n)$n -is [Management.Automation.Language.CommandAst]},$true)',
  `if($__stonicFirst){$__stonicName=$__stonicFirst.GetCommandName();if($__stonicName -and ($__stonicFns -notcontains $__stonicName) -and -not (Get-Command -Name $__stonicName -ErrorAction SilentlyContinue)){[Console]::Error.WriteLine('${NOT_FOUND_MARKER} '+$__stonicName);exit ${PS_EXIT_NOT_FOUND}}}`,
  '$global:LASTEXITCODE=0',
  'try{& ([scriptblock]::Create($__stonicSrc)) | Out-Default}catch{[Console]::Error.WriteLine($_.Exception.Message);exit 1}',
  'if($global:LASTEXITCODE -is [int] -and $global:LASTEXITCODE -ne 0){exit $global:LASTEXITCODE}',
  'exit 0',
].join(';');

const CMD_ONLY_PATTERNS = [
  /%[A-Za-z_][\w()]*%/, // %USERPROFILE%, %TEMP%
  /^\s*start\s+""/i,
  /^\s*(?:dir|del|erase|copy|move|ren|rename|rd|rmdir|md|mkdir|type|start|cd|chdir)\b[^|;&]*\s\/[a-z?]{1,4}(?=\s|:|$)/i,
  /^\s*(?:set|where|sc|ver|vol|assoc|ftype|mklink|pushd|popd)(?:\s|$)/i,
  /[12]?>\s*nul\b/i,
  /^\s*if\s+(?:not\s+)?(?:exist|defined|errorlevel)\b/i,
];

const DANGEROUS_PATTERNS = [
  /^\s*format\s+[a-z]:/i,
  /^\s*(?:rmdir|rd)\b.*[a-z]:\\?\s*$/i,
  /^\s*del\b.*\\(?:windows|system32)\b/i,
  /^\s*diskpart\b/i,
];

function isCommandDangerous(command) {
  return DANGEROUS_PATTERNS.some((pattern) => pattern.test(command));
}

export async function killProcessTree(pid) {
  if (!pid) return false;
  return new Promise((resolve) => {
    if (process.platform === 'win32') {
      const killer = spawn('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true });
      killer.once('close', () => resolve(true));
      killer.once('error', () => resolve(false));
    } else {
      try {
        process.kill(-pid, 'SIGKILL');
        resolve(true);
      } catch {
        try {
          process.kill(pid, 'SIGKILL');
          resolve(true);
        } catch {
          resolve(false);
        }
      }
    }
  });
}

function shouldRunInCmd(command) {
  return CMD_ONLY_PATTERNS.some((pattern) => pattern.test(command));
}

export function executeCommand(command, options = {}) {
  const timeoutMs = options.timeoutMs || 60000;
  const cwd = options.cwd || process.cwd();
  const startTime = Date.now();

  if (isCommandDangerous(command)) {
    return Promise.resolve({
      exitCode: 1,
      stdout: '',
      stderr: 'SECURITY ERROR: Dangerous command blocked by safety policy.',
      timedOut: false,
      durationMs: 0,
      shell: 'none',
      blocked: true,
    });
  }

  return new Promise((resolve) => {
    let stdoutData = '';
    let stderrData = '';
    let timedOut = false;
    let timer = null;

    const runCmd = () => {
      const child = spawn('cmd.exe', ['/c', command], {
        cwd,
        env: { ...process.env, ...options.env },
        windowsHide: true,
      });

      child.stdout.on('data', (chunk) => {
        if (stdoutData.length < MAX_CAPTURE_BYTES) stdoutData += chunk.toString('utf8');
      });
      child.stderr.on('data', (chunk) => {
        if (stderrData.length < MAX_CAPTURE_BYTES) stderrData += chunk.toString('utf8');
      });

      timer = setTimeout(async () => {
        timedOut = true;
        await killProcessTree(child.pid);
      }, timeoutMs);

      child.on('close', (code) => {
        clearTimeout(timer);
        resolve({
          exitCode: timedOut ? 124 : (code ?? 0),
          stdout: stdoutData.trim(),
          stderr: stderrData.trim(),
          timedOut,
          durationMs: Date.now() - startTime,
          shell: 'cmd',
        });
      });

      child.on('error', (err) => {
        clearTimeout(timer);
        resolve({
          exitCode: 1,
          stdout: stdoutData.trim(),
          stderr: err.message,
          timedOut: false,
          durationMs: Date.now() - startTime,
          shell: 'cmd',
        });
      });
    };

    if (shouldRunInCmd(command)) {
      return runCmd();
    }

    // Otherwise run via PowerShell wrapper
    const child = spawn(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', POWERSHELL_WRAPPER],
      {
        cwd,
        env: {
          ...process.env,
          ...options.env,
          [COMMAND_ENV_VAR]: command,
        },
        windowsHide: true,
      }
    );

    child.stdout.on('data', (chunk) => {
      if (stdoutData.length < MAX_CAPTURE_BYTES) stdoutData += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk) => {
      if (stderrData.length < MAX_CAPTURE_BYTES) stderrData += chunk.toString('utf8');
    });

    timer = setTimeout(async () => {
      timedOut = true;
      await killProcessTree(child.pid);
    }, timeoutMs);

    child.on('close', (code) => {
      clearTimeout(timer);
      if (timedOut) {
        return resolve({
          exitCode: 124,
          stdout: stdoutData.trim(),
          stderr: 'Command execution timed out.',
          timedOut: true,
          durationMs: Date.now() - startTime,
          shell: 'powershell',
        });
      }

      // Check if fallback to CMD is needed due to syntax parse error
      if (code === PS_EXIT_PARSE_ERROR || (code === PS_EXIT_NOT_FOUND && stderrData.includes(NOT_FOUND_MARKER))) {
        stdoutData = '';
        stderrData = '';
        return runCmd();
      }

      resolve({
        exitCode: code ?? 0,
        stdout: stdoutData.trim(),
        stderr: stderrData.trim(),
        timedOut: false,
        durationMs: Date.now() - startTime,
        shell: 'powershell',
      });
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({
        exitCode: 1,
        stdout: '',
        stderr: err.message,
        timedOut: false,
        durationMs: Date.now() - startTime,
        shell: 'powershell',
      });
    });
  });
}
