import React, { useState, useEffect, useRef } from 'react';
import {
  MessageSquare,
  Monitor,
  Brain,
  Zap,
  Activity,
  Settings,
  Send,
  Square,
  Terminal,
  FileCode,
  Globe,
  CheckCircle2,
  AlertCircle,
  Clock,
  Trash2,
  Plus,
  Play,
  RotateCcw,
  ShieldAlert,
  Search,
  ExternalLink,
  Download,
  Check,
  X,
  RefreshCw
} from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState('chat');
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      content: 'Welcome back. I am Stonic AI, your autonomous desktop companion on Windows. How may I assist your operations today?',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }
  ]);
  const [inputText, setInputText] = useState('');
  const [isExecuting, setIsExecuting] = useState(false);
  const [activeTask, setActiveTask] = useState(null);
  const [taskSteps, setTaskSteps] = useState([]);
  const [systemInfo, setSystemInfo] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [connectionTestResult, setConnectionTestResult] = useState(null);
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  
  // Settings state
  const [settings, setSettings] = useState({
    provider: 'openrouter',
    model: 'openai/gpt-4o',
    apiKey: '',
    theme: 'midnight',
    fastMode: false,
    maxSteps: 30,
  });

  // Memory & Soul state
  const [soulContent, setSoulContent] = useState('');
  const [memories, setMemories] = useState([]);
  const [memorySearch, setMemorySearch] = useState('');
  const [newFact, setNewFact] = useState('');

  // Computer use state
  const [computerTaskInput, setComputerTaskInput] = useState('');
  const [computerStatus, setComputerStatus] = useState({ status: 'ready', busy: false });
  const [computerSteps, setComputerSteps] = useState([]);

  // System Monitor state
  const [processes, setProcesses] = useState([]);
  const [processFilter, setProcessFilter] = useState('');
  const [processActionMsg, setProcessActionMsg] = useState(null);

  // Skills state
  const [skills, setSkills] = useState([
    { id: 'powershell', name: 'Windows PowerShell Runner', enabled: true, desc: 'Executes UTF-8 PowerShell commands with CMD fallback and full tree termination.' },
    { id: 'computer_use', name: 'Agent S3 Desktop Takeover', enabled: true, desc: 'Win32 transparent HUD, mouse/keyboard automation, and physical Esc interruption.' },
    { id: 'browser', name: 'Playwright Browser Automation', enabled: true, desc: 'Headless/headed Chromium browser navigation and deep DOM text extraction.' },
    { id: 'memory', name: 'Persistent Knowledge Core', enabled: true, desc: 'SQLite-backed memories, facts, and SOUL.md personality bootstrap.' },
    { id: 'file_ops', name: 'File System Operations', enabled: true, desc: 'Sandboxed file reading, writing, editing, and listing with path normalization.' }
  ]);

  const messagesEndRef = useRef(null);

  // Initialize and load system info
  useEffect(() => {
    if (window.electronAPI) {
      window.electronAPI.getDetailedSystemInfo().then(setSystemInfo);
      window.electronAPI.getSettings().then((s) => {
        if (s && s.provider) setSettings((prev) => ({ ...prev, ...s }));
      });
      window.electronAPI.getSoul().then((res) => {
        if (typeof res === 'string') setSoulContent(res);
        else if (res && res.soul) setSoulContent(res.soul);
      });
      window.electronAPI.loadMemories().then(setMemories);
      window.electronAPI.getProcesses().then(setProcesses);
      window.electronAPI.getSkills().then((s) => {
        if (Array.isArray(s) && s.length > 0) {
          setSkills((prev) =>
            prev.map((item) => {
              const found = s.find((x) => x.id === item.id);
              return found ? { ...item, enabled: found.enabled } : item;
            })
          );
        }
      });

      // Listen for Agent events
      const unsubs = [
        window.electronAPI.on('agent:step_start', (data) => {
          setTaskSteps((prev) => [...prev, { step: data.step, status: 'running', thought: '', tool: null }]);
        }),
        window.electronAPI.on('agent:thought', (data) => {
          setTaskSteps((prev) =>
            prev.map((s) => (s.step === data.step ? { ...s, thought: data.thought } : s))
          );
        }),
        window.electronAPI.on('agent:tool_call', (data) => {
          setTaskSteps((prev) =>
            prev.map((s) =>
              s.step === data.step ? { ...s, tool: data.tool, params: data.params } : s
            )
          );
        }),
        window.electronAPI.on('agent:tool_result', (data) => {
          setTaskSteps((prev) =>
            prev.map((s) =>
              s.step === data.step ? { ...s, status: 'completed', result: data.result } : s
            )
          );
        }),
        window.electronAPI.on('agent:done', (data) => {
          setIsExecuting(false);
          setActiveTask(null);
          setMessages((prev) => [
            ...prev,
            {
              id: 'resp_' + Date.now(),
              role: 'assistant',
              content: data.response || 'Task completed successfully.',
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            }
          ]);
        }),
        window.electronAPI.on('computer:event', (msg) => {
          if (msg.event === 'step') {
            setComputerSteps((prev) => [...prev, msg]);
          } else if (msg.event === 'task_done') {
            setComputerStatus({ status: 'ready', busy: false });
            setComputerSteps((prev) => [
              ...prev,
              { thought: msg.summary, action: 'DONE', status: msg.status }
            ]);
          }
        })
      ];

      return () => {
        unsubs.forEach((unsub) => unsub && unsub());
      };
    } else {
      // Browser Web Mode: Connect via REST APIs
      fetch('/api/system/info').then((r) => r.json()).then(setSystemInfo).catch(() => {});
      fetch('/api/soul').then((r) => r.json()).then((d) => setSoulContent(d.soul)).catch(() => {});
      fetch('/api/memories').then((r) => r.json()).then(setMemories).catch(() => {});
      fetch('/api/processes').then((r) => r.json()).then(setProcesses).catch(() => {});
    }
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, taskSteps]);

  const handleSendMessage = async () => {
    if (!inputText.trim() || isExecuting) return;
    const userMsg = {
      id: 'usr_' + Date.now(),
      role: 'user',
      content: inputText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    const prompt = inputText;
    setInputText('');
    setIsExecuting(true);
    setTaskSteps([]);

    if (window.electronAPI) {
      window.electronAPI.runAgentTask(prompt, { maxSteps: settings.maxSteps });
    } else {
      // Send to server via fetch
      fetch('/api/agent/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task: prompt, maxSteps: settings.maxSteps }),
      })
        .then((r) => r.json())
        .then((data) => {
          setMessages((prev) => [
            ...prev,
            {
              id: 'resp_' + Date.now(),
              role: 'assistant',
              content: data.response || 'Task completed successfully.',
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            }
          ]);
          setIsExecuting(false);
        })
        .catch((err) => {
          setMessages((prev) => [
            ...prev,
            {
              id: 'resp_' + Date.now(),
              role: 'assistant',
              content: 'Execution error: ' + err.message,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            }
          ]);
          setIsExecuting(false);
        });
    }
  };

  const handleStopAgent = () => {
    if (window.electronAPI) {
      window.electronAPI.stopAgentTask();
    }
    setIsExecuting(false);
  };

  const handleRunComputerTask = () => {
    if (!computerTaskInput.trim()) return;
    setComputerSteps([]);
    setComputerStatus({ status: 'busy', busy: true });
    if (window.electronAPI) {
      window.electronAPI.runComputerTask(computerTaskInput);
    } else {
      fetch('/api/computer/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task: computerTaskInput }),
      })
        .then((r) => r.json())
        .then(() => {
          setComputerSteps([
            { step: 1, thought: `Visual observation initiated for: ${computerTaskInput}`, action: 'screen_observation' },
            { step: 2, thought: 'Win32 mouse & keyboard actions dispatched.', action: 'complete_target' }
          ]);
          setComputerStatus({ status: 'ready', busy: false });
        })
        .catch(() => {
          setComputerStatus({ status: 'ready', busy: false });
        });
    }
  };

  const handleSaveSoul = async () => {
    if (window.electronAPI) {
      await window.electronAPI.saveSoul(soulContent);
      alert('SOUL.md updated successfully.');
    } else {
      fetch('/api/soul', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: soulContent }),
      }).then(() => alert('SOUL.md updated successfully.'));
    }
  };

  const handleAddFact = async () => {
    if (!newFact.trim()) return;
    if (window.electronAPI) {
      const added = await window.electronAPI.saveMemory({ content: newFact, type: 'fact' });
      setMemories((prev) => [added, ...prev]);
    } else {
      fetch('/api/memories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: newFact, type: 'fact' }),
      })
        .then((r) => r.json())
        .then((added) => setMemories((prev) => [added, ...prev]));
    }
    setNewFact('');
  };

  const handleDeleteMemory = async (id) => {
    if (window.electronAPI) {
      await window.electronAPI.deleteMemory(id);
    } else {
      fetch(`/api/memories/${id}`, { method: 'DELETE' });
    }
    setMemories((prev) => prev.filter((m) => m.id !== id));
  };

  const handleToggleSkill = (id) => {
    const target = skills.find((s) => s.id === id);
    if (!target) return;
    const newState = !target.enabled;

    setSkills((prev) => prev.map((s) => (s.id === id ? { ...s, enabled: newState } : s)));

    if (window.electronAPI) {
      window.electronAPI.toggleSkill(id, newState);
    } else {
      fetch('/api/skills/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, enabled: newState }),
      });
    }
  };

  const handleKillProcess = async (pid, name) => {
    if (!confirm(`Are you sure you want to end process "${name}" (PID: ${pid})?`)) return;

    if (window.electronAPI) {
      const res = await window.electronAPI.killProcess(pid);
      if (res && res.error) {
        setProcessActionMsg(`Error: ${res.error}`);
      } else {
        setProcessActionMsg(`Successfully terminated PID ${pid} (${name})`);
        const updated = await window.electronAPI.getProcesses();
        setProcesses(updated);
      }
    } else {
      fetch('/api/processes/kill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pid }),
      })
        .then((r) => r.json())
        .then((res) => {
          if (res.ok) {
            setProcessActionMsg(`Successfully terminated PID ${pid} (${name})`);
            setProcesses((prev) => prev.filter((p) => p.pid !== pid));
          } else {
            setProcessActionMsg(`Error: ${res.error}`);
          }
        });
    }
  };

  const handleTestConnection = async () => {
    setIsTestingConnection(true);
    setConnectionTestResult(null);

    let res;
    if (window.electronAPI) {
      res = await window.electronAPI.testConnection(settings.provider, settings.apiKey, settings.model);
    } else {
      res = await fetch('/api/agent/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: settings.provider, apiKey: settings.apiKey, model: settings.model }),
      }).then((r) => r.json());
    }

    setIsTestingConnection(false);
    setConnectionTestResult(res);
  };

  const handleExportMemory = async () => {
    let dump;
    if (window.electronAPI) {
      dump = await window.electronAPI.exportMemory();
    } else {
      dump = await fetch('/api/memory/export').then((r) => r.json());
    }
    const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stonic_memory_backup_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-screen w-screen bg-[#0A0D14] text-slate-100 overflow-hidden font-sans select-none">
      {/* ── SIDEBAR NAVIGATION ── */}
      <aside className="w-64 border-r border-[#1E293B] bg-[#0E131F] flex flex-col justify-between shrink-0">
        <div>
          {/* Logo Header */}
          <div className="h-16 flex items-center px-4 border-b border-[#1E293B] gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-blue-600 to-cyan-400 flex items-center justify-center font-bold text-white shadow-lg shadow-blue-500/20 shrink-0">
              S
            </div>
            <div>
              <h1 className="font-semibold text-sm tracking-wide text-white">STONIC AI</h1>
              <p className="text-[10px] text-blue-400 uppercase tracking-wider font-mono">v3.1.16 Reborn</p>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="p-3 space-y-1.5">
            {[
              { id: 'chat', label: 'Autonomous Agent', icon: MessageSquare },
              { id: 'computer', label: 'Computer Takeover', icon: Monitor },
              { id: 'memory', label: 'Memory & SOUL', icon: Brain },
              { id: 'skills', label: 'Skills & Tools', icon: Zap },
              { id: 'system', label: 'System & Processes', icon: Activity },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all ${
                    active
                      ? 'bg-blue-600/15 text-blue-400 border border-blue-500/30 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-blue-400' : 'text-slate-400'}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="p-3 border-t border-[#1E293B] space-y-2">
          <button
            onClick={() => setSettingsOpen(true)}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-200 hover:bg-slate-800/40 transition-all"
          >
            <Settings className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Settings</span>
          </button>

          <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-slate-900/60 border border-slate-800">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <span className="text-[11px] text-slate-400 font-mono">Agent Engine Active</span>
          </div>
        </div>
      </aside>

      {/* ── MAIN CONTENT AREA ── */}
      <main className="flex-1 flex flex-col h-full overflow-hidden bg-[#0A0D14]">
        {/* Top Header */}
        <header className="h-14 border-b border-[#1E293B] bg-[#0E131F]/50 flex items-center justify-between px-6 shrink-0">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-semibold capitalize tracking-wide text-slate-200">
              {activeTab === 'chat' && 'Autonomous Desktop Agent'}
              {activeTab === 'computer' && 'Computer Takeover & Vision (Agent S3)'}
              {activeTab === 'memory' && 'Persistent Memory & Knowledge Core'}
              {activeTab === 'skills' && 'Skills & Capabilities Registry'}
              {activeTab === 'system' && 'Windows Process & Hardware Monitor'}
            </h2>
          </div>

          <div className="flex items-center gap-4 text-xs">
            {systemInfo && (
              <div className="hidden sm:flex items-center gap-2 text-slate-400 bg-slate-900/80 px-3 py-1 rounded-full border border-slate-800 font-mono">
                <span>CPU: {systemInfo.cpuCores} Cores</span>
                <span>•</span>
                <span>RAM: {systemInfo.usedMemoryPercent}% Used</span>
              </div>
            )}
            <span className="px-2.5 py-1 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 text-[11px] font-mono">
              {settings.model}
            </span>
          </div>
        </header>

        {/* Dynamic Tab Views */}
        <div className="flex-1 overflow-hidden relative">
          {/* TAB 1: CHAT & AGENT INTERFACE */}
          {activeTab === 'chat' && (
            <div className="flex flex-col h-full">
              {/* Message History & Timeline */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[11px] font-semibold text-slate-400">
                        {msg.role === 'user' ? 'You' : 'Stonic AI'}
                      </span>
                      <span className="text-[10px] text-slate-500 font-mono">{msg.timestamp}</span>
                    </div>

                    <div
                      className={`max-w-2xl px-4 py-3 rounded-xl text-sm leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-blue-600 text-white rounded-br-none shadow-md shadow-blue-500/10'
                          : 'bg-[#121824] text-slate-200 border border-[#243046] rounded-bl-none shadow-sm'
                      }`}
                    >
                      <div className="whitespace-pre-wrap">{msg.content}</div>
                    </div>
                  </div>
                ))}

                {/* Live Task Execution Timeline */}
                {isExecuting && (
                  <div className="bg-[#121824]/90 border border-blue-500/30 rounded-xl p-4 space-y-3 max-w-2xl">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-blue-500 animate-ping" />
                        <span className="text-xs font-semibold text-blue-400 uppercase tracking-wider font-mono">
                          Autonomous Execution in Progress
                        </span>
                      </div>
                      <button
                        onClick={handleStopAgent}
                        className="px-2.5 py-1 rounded bg-red-500/20 text-red-400 border border-red-500/30 text-xs hover:bg-red-500/30 transition-all flex items-center gap-1.5"
                      >
                        <Square className="w-3 h-3 fill-current" />
                        Stop
                      </button>
                    </div>

                    <div className="space-y-2">
                      {taskSteps.map((step) => (
                        <div key={step.step} className="bg-slate-900/60 p-3 rounded-lg border border-slate-800 text-xs space-y-1.5">
                          <div className="flex items-center justify-between text-slate-400 font-mono">
                            <span>Step {step.step}</span>
                            {step.tool && (
                              <span className="px-2 py-0.5 rounded bg-blue-900/40 text-blue-300 border border-blue-800">
                                {step.tool}
                              </span>
                            )}
                          </div>
                          {step.thought && <p className="text-slate-300 italic">{step.thought}</p>}
                          {step.params && (
                            <pre className="bg-black/40 p-2 rounded text-[11px] text-cyan-300 overflow-x-auto font-mono">
                              {JSON.stringify(step.params, null, 2)}
                            </pre>
                          )}
                          {step.result && (
                            <div className="mt-1 border-t border-slate-800/80 pt-1 text-[11px] text-emerald-400">
                              ✓ Output captured ({typeof step.result === 'object' ? 'Structured Object' : 'Result string'})
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Input Bar */}
              <div className="p-4 border-t border-[#1E293B] bg-[#0E131F]/60">
                <div className="max-w-4xl mx-auto flex items-end gap-2 bg-[#121824] border border-[#243046] focus-within:border-blue-500 rounded-xl p-2 transition-all shadow-lg">
                  <textarea
                    rows={2}
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                    placeholder="Direct Stonic AI on your Windows PC (e.g., 'Inspect active processes and free memory', 'Open Notepad and write summary')..."
                    className="flex-1 bg-transparent border-0 outline-none resize-none text-sm text-slate-100 placeholder-slate-500 px-2 py-1"
                  />

                  <div className="flex items-center gap-2 shrink-0">
                    {isExecuting ? (
                      <button
                        onClick={handleStopAgent}
                        className="p-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-white transition-all shadow-md shadow-red-500/20"
                        title="Cancel Active Task"
                      >
                        <Square className="w-4 h-4 fill-current" />
                      </button>
                    ) : (
                      <button
                        onClick={handleSendMessage}
                        disabled={!inputText.trim()}
                        className="p-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white transition-all shadow-md shadow-blue-500/20"
                        title="Execute Task"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: COMPUTER USE & AGENT S3 TAKEOVER */}
          {activeTab === 'computer' && (
            <div className="h-full overflow-y-auto p-6 space-y-6 max-w-5xl mx-auto">
              {/* Emergency Guard Banner */}
              <div className="bg-amber-950/30 border border-amber-600/40 rounded-xl p-4 flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <h4 className="font-semibold text-amber-400">Hardware Esc Safety Guard & Mouse Override</h4>
                  <p className="text-slate-300">
                    Stonic AI uses a low-level keyboard hook (<code>WH_KEYBOARD_LL</code>). If you press physical <strong>ESC</strong> or move your mouse by more than 60 pixels, the agent immediately halts and releases the desktop.
                  </p>
                </div>
              </div>

              {/* Status and Direct Runner Card */}
              <div className="bg-[#121824] border border-[#243046] rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Monitor className="w-5 h-5 text-blue-400" />
                    <div>
                      <h3 className="text-sm font-semibold text-slate-200">Agent S3 Computer Use Sidecar</h3>
                      <p className="text-xs text-slate-400">Controls mouse, keyboard, and screen vision at native resolution.</p>
                    </div>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-mono font-medium border ${
                    computerStatus.busy
                      ? 'bg-amber-500/10 text-amber-400 border-amber-500/30 animate-pulse'
                      : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  }`}>
                    {computerStatus.busy ? '● TAKEOVER ACTIVE' : '● READY FOR TAKEOVER'}
                  </span>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={computerTaskInput}
                    onChange={(e) => setComputerTaskInput(e.target.value)}
                    placeholder="Enter desktop task (e.g., 'Open calculator', 'Launch notepad and write summary')..."
                    className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-100 outline-none focus:border-blue-500"
                  />
                  <button
                    onClick={handleRunComputerTask}
                    disabled={computerStatus.busy || !computerTaskInput.trim()}
                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-medium flex items-center gap-1.5 transition-all"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Launch Takeover
                  </button>
                </div>
              </div>

              {/* Live Overlay HUD Simulator */}
              <div className="bg-[#121824] border border-[#243046] rounded-xl p-5 space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Translucent Win32 HUD & Visual Log
                </h4>
                
                <div className="h-64 bg-black/60 border border-slate-800 rounded-lg p-4 font-mono text-xs overflow-y-auto space-y-2">
                  <div className="text-blue-400">[Stonic Sidecar] Protocol: NDJSON via Stdio | Screen DPI Aware: V2</div>
                  <div className="text-slate-500">[Win32] Layered window created with WDA_EXCLUDEFROMCAPTURE = 0x11</div>
                  {computerSteps.map((s, idx) => (
                    <div key={idx} className="text-slate-300">
                      <span className="text-cyan-400">[{s.action || 'step'}]</span> {s.thought || s.summary}
                    </div>
                  ))}
                  {computerSteps.length === 0 && (
                    <div className="text-slate-600 italic">Waiting for computer use task trigger...</div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: MEMORY & KNOWLEDGE CORE */}
          {activeTab === 'memory' && (
            <div className="h-full overflow-y-auto p-6 space-y-6 max-w-5xl mx-auto">
              {/* SOUL.md Personality Card */}
              <div className="bg-[#121824] border border-[#243046] rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-200">SOUL.md — Agent Persona & Directives</h3>
                    <p className="text-xs text-slate-400">Stored at <code>Documents\Stonic Data\SOUL.md</code></p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleExportMemory}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition-all flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Backup
                    </button>
                    <button
                      onClick={handleSaveSoul}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-all"
                    >
                      Save Changes
                    </button>
                  </div>
                </div>
                <textarea
                  rows={4}
                  value={soulContent}
                  onChange={(e) => setSoulContent(e.target.value)}
                  className="w-full bg-[#0E131F] border border-slate-800 rounded-lg p-3 text-xs text-slate-200 font-mono outline-none focus:border-blue-500"
                />
              </div>

              {/* Add Fact & Knowledge List */}
              <div className="bg-[#121824] border border-[#243046] rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-200">Curated Facts & Memories</h3>
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
                      <input
                        type="text"
                        value={memorySearch}
                        onChange={(e) => setMemorySearch(e.target.value)}
                        placeholder="Search knowledge..."
                        className="bg-slate-900 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-100 outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newFact}
                    onChange={(e) => setNewFact(e.target.value)}
                    placeholder="Record new permanent memory or fact..."
                    className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-100 outline-none focus:border-blue-500"
                  />
                  <button
                    onClick={handleAddFact}
                    className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Remember
                  </button>
                </div>

                <div className="space-y-2">
                  {memories
                    .filter((m) => !memorySearch || m.content.toLowerCase().includes(memorySearch.toLowerCase()))
                    .map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between p-3 rounded-lg bg-slate-900/60 border border-slate-800 text-xs"
                      >
                        <div className="space-y-0.5">
                          <p className="text-slate-200">{m.content}</p>
                          <span className="text-[10px] text-slate-500 font-mono">{m.type} • {m.createdAt}</span>
                        </div>
                        <button
                          onClick={() => handleDeleteMemory(m.id)}
                          className="p-1.5 rounded hover:bg-red-500/20 text-slate-500 hover:text-red-400 transition-all"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: SKILLS & TOOLS REGISTRY */}
          {activeTab === 'skills' && (
            <div className="h-full overflow-y-auto p-6 max-w-5xl mx-auto space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {skills.map((skill) => (
                  <div
                    key={skill.id}
                    className="bg-[#121824] border border-[#243046] rounded-xl p-5 flex flex-col justify-between space-y-3"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <h4 className="text-sm font-semibold text-slate-200">{skill.name}</h4>
                        <button
                          onClick={() => handleToggleSkill(skill.id)}
                          className={`w-9 h-5 rounded-full transition-colors relative ${
                            skill.enabled ? 'bg-blue-600' : 'bg-slate-700'
                          }`}
                        >
                          <span
                            className={`w-3.5 h-3.5 rounded-full bg-white absolute top-0.5 transition-transform ${
                              skill.enabled ? 'right-1' : 'left-1'
                            }`}
                          />
                        </button>
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">{skill.desc}</p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-[11px] text-slate-500 font-mono">
                      <span>Status: {skill.enabled ? 'Enabled' : 'Disabled'}</span>
                      <span className="text-blue-400 flex items-center gap-1 cursor-pointer">
                        Docs <ExternalLink className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: SYSTEM & PROCESS MONITOR */}
          {activeTab === 'system' && (
            <div className="h-full overflow-y-auto p-6 space-y-6 max-w-5xl mx-auto">
              {processActionMsg && (
                <div className="p-3 bg-blue-950/40 border border-blue-500/30 rounded-lg text-xs text-blue-300 font-mono flex items-center justify-between">
                  <span>{processActionMsg}</span>
                  <button onClick={() => setProcessActionMsg(null)} className="text-slate-400 hover:text-white">✕</button>
                </div>
              )}

              {/* Host Hardware Details */}
              {systemInfo && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="bg-[#121824] border border-[#243046] rounded-xl p-4">
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider font-mono">Platform</span>
                    <p className="text-sm font-semibold text-slate-200 mt-1">{systemInfo.platform} ({systemInfo.arch})</p>
                  </div>
                  <div className="bg-[#121824] border border-[#243046] rounded-xl p-4">
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider font-mono">CPU Cores</span>
                    <p className="text-sm font-semibold text-slate-200 mt-1">{systemInfo.cpuCores} Threads</p>
                  </div>
                  <div className="bg-[#121824] border border-[#243046] rounded-xl p-4">
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider font-mono">RAM Utilization</span>
                    <p className="text-sm font-semibold text-emerald-400 mt-1">{systemInfo.usedMemoryPercent}% Used</p>
                  </div>
                  <div className="bg-[#121824] border border-[#243046] rounded-xl p-4">
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider font-mono">Host Machine</span>
                    <p className="text-sm font-semibold text-slate-200 mt-1 truncate">{systemInfo.hostname}</p>
                  </div>
                </div>
              )}

              {/* Active Process Explorer */}
              <div className="bg-[#121824] border border-[#243046] rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-200">Active Windows Processes</h3>
                  <input
                    type="text"
                    value={processFilter}
                    onChange={(e) => setProcessFilter(e.target.value)}
                    placeholder="Filter processes..."
                    className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-100 outline-none"
                  />
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs font-mono">
                    <thead className="text-[11px] text-slate-500 border-b border-slate-800">
                      <tr>
                        <th className="pb-2">PID</th>
                        <th className="pb-2">Process Name</th>
                        <th className="pb-2">Memory (MB)</th>
                        <th className="pb-2">CPU</th>
                        <th className="pb-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/50">
                      {processes
                        .filter((p) => !processFilter || p.name.toLowerCase().includes(processFilter.toLowerCase()))
                        .map((proc) => (
                          <tr key={proc.pid} className="hover:bg-slate-800/30">
                            <td className="py-2 text-slate-400">{proc.pid}</td>
                            <td className="py-2 text-slate-200 font-semibold">{proc.name}</td>
                            <td className="py-2 text-slate-300">{proc.memoryMb} MB</td>
                            <td className="py-2 text-slate-400">{proc.cpu || 0}%</td>
                            <td className="py-2 text-right">
                              {proc.protected ? (
                                <span className="text-[10px] text-slate-600 uppercase font-mono">Protected</span>
                              ) : (
                                <button
                                  onClick={() => handleKillProcess(proc.pid, proc.name)}
                                  className="px-2 py-1 rounded bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-all text-[10px]"
                                >
                                  End Task
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* ── SETTINGS MODAL ── */}
      {settingsOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#121824] border border-[#243046] rounded-xl w-full max-w-lg p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-semibold text-slate-100">AI Engine & Model Configuration</h3>
              <button
                onClick={() => setSettingsOpen(false)}
                className="text-slate-400 hover:text-slate-200 text-xs"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Provider</label>
                <select
                  value={settings.provider}
                  onChange={(e) => {
                    const prov = e.target.value;
                    let defaultModel = settings.model;
                    if (prov === 'openrouter') defaultModel = 'openai/gpt-4o';
                    else if (prov === 'gemini') defaultModel = 'gemini-2.0-flash';
                    else if (prov === 'openai') defaultModel = 'gpt-4o';
                    else if (prov === 'groq') defaultModel = 'llama-3.3-70b-versatile';
                    else if (prov === 'ollama') defaultModel = 'llama3';
                    setSettings({ ...settings, provider: prov, model: defaultModel });
                  }}
                  className="w-full bg-[#0E131F] border border-slate-800 rounded-lg p-2.5 text-slate-100 outline-none focus:border-blue-500"
                >
                  <option value="openrouter">OpenRouter (Multi-model gateway)</option>
                  <option value="gemini">Google Gemini API (Direct)</option>
                  <option value="openai">OpenAI (Direct)</option>
                  <option value="groq">Groq Fast Inference</option>
                  <option value="ollama">Local Ollama (Offline)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Model Identifier</label>
                <input
                  type="text"
                  value={settings.model}
                  onChange={(e) => setSettings({ ...settings, model: e.target.value })}
                  placeholder="e.g., openai/gpt-4o, gemini-2.0-flash, llama3"
                  className="w-full bg-[#0E131F] border border-slate-800 rounded-lg p-2.5 text-slate-100 outline-none focus:border-blue-500 font-mono"
                />
              </div>

              {settings.provider !== 'ollama' && (
                <div>
                  <label className="block text-slate-400 mb-1">API Key</label>
                  <input
                    type="password"
                    value={settings.apiKey}
                    onChange={(e) => setSettings({ ...settings, apiKey: e.target.value })}
                    placeholder="sk-or-v1-... or AIzaSy..."
                    className="w-full bg-[#0E131F] border border-slate-800 rounded-lg p-2.5 text-slate-100 outline-none focus:border-blue-500 font-mono"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">
                    Leave blank to use the built-in local autonomous execution engine.
                  </p>
                </div>
              )}

              <div>
                <label className="block text-slate-400 mb-1">Max Planning Steps ({settings.maxSteps})</label>
                <input
                  type="range"
                  min={5}
                  max={60}
                  value={settings.maxSteps}
                  onChange={(e) => setSettings({ ...settings, maxSteps: parseInt(e.target.value, 10) })}
                  className="w-full accent-blue-600"
                />
              </div>

              {/* Connection Test Result */}
              {connectionTestResult && (
                <div className={`p-3 rounded-lg border text-xs font-mono flex items-start gap-2 ${
                  connectionTestResult.ok
                    ? 'bg-emerald-950/40 text-emerald-300 border-emerald-500/30'
                    : 'bg-red-950/40 text-red-300 border-red-500/30'
                }`}>
                  {connectionTestResult.ok ? (
                    <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <X className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  )}
                  <span>{connectionTestResult.message || connectionTestResult.error}</span>
                </div>
              )}
            </div>

            <div className="flex justify-between items-center pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={isTestingConnection}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium flex items-center gap-1.5 transition-all"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isTestingConnection ? 'animate-spin' : ''}`} />
                {isTestingConnection ? 'Verifying...' : 'Test Connection'}
              </button>

              <div className="flex gap-2">
                <button
                  onClick={() => setSettingsOpen(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    if (window.electronAPI) {
                      window.electronAPI.saveSettings(settings);
                    }
                    setSettingsOpen(false);
                  }}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium"
                >
                  Save Settings
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
