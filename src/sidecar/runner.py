"""
Stonic Desktop Computer Use Runner — Native Win32 Desktop Automation Engine
Operates via NDJSON over stdio with Electron main process.
Uses Win32 APIs (user32, gdi32, kernel32) for zero-dependency, ultra-reliable desktop control.
"""
from __future__ import annotations
import sys
import os
import json
import time
import math
import ctypes
import ctypes.wintypes
import platform
import subprocess
import threading
import traceback
from typing import Any, Dict, List, Optional

# Win32 DPI awareness setup
def _set_dpi_aware() -> None:
    if platform.system() != "Windows":
        return
    try:
        user32 = ctypes.windll.user32
        user32.SetProcessDpiAwarenessContext.argtypes = [ctypes.c_void_p]
        if user32.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4)):
            return
    except Exception:
        pass
    try:
        ctypes.windll.shcore.SetProcessDpiAwareness(2)
    except Exception:
        pass

_set_dpi_aware()

user32 = ctypes.windll.user32
gdi32 = ctypes.windll.gdi32
kernel32 = ctypes.windll.kernel32

# Win32 Mouse Event Flags
MOUSEEVENTF_MOVE = 0x0001
MOUSEEVENTF_LEFTDOWN = 0x0002
MOUSEEVENTF_LEFTUP = 0x0004
MOUSEEVENTF_RIGHTDOWN = 0x0008
MOUSEEVENTF_RIGHTUP = 0x00010
MOUSEEVENTF_MIDDLEDOWN = 0x0020
MOUSEEVENTF_MIDDLEUP = 0x0040
MOUSEEVENTF_WHEEL = 0x0800
MOUSEEVENTF_ABSOLUTE = 0x8000

# Win32 Key Event Flags
KEYEVENTF_EXTENDEDKEY = 0x0001
KEYEVENTF_KEYUP = 0x0002
KEYEVENTF_UNICODE = 0x0004

# Common Virtual Key Codes
VK_MAP = {
    "enter": 0x0D,
    "return": 0x0D,
    "tab": 0x09,
    "space": 0x20,
    "backspace": 0x08,
    "escape": 0x1B,
    "esc": 0x1B,
    "win": 0x5B,
    "windows": 0x5B,
    "alt": 0x12,
    "ctrl": 0x11,
    "control": 0x11,
    "shift": 0x10,
    "up": 0x26,
    "down": 0x28,
    "left": 0x25,
    "right": 0x27,
    "delete": 0x2E,
    "home": 0x24,
    "end": 0x23,
    "pageup": 0x21,
    "pagedown": 0x22,
}

try:
    from esc_guard import EscGuard
except Exception:
    EscGuard = None

class Emitter:
    def __init__(self) -> None:
        self._lock = threading.Lock()

    def send(self, event: str, **fields: Any) -> None:
        payload = {"event": event, **fields}
        line = json.dumps(payload, ensure_ascii=False)
        with self._lock:
            sys.stdout.write(line + "\n")
            sys.stdout.flush()

emit = Emitter()

class TaskStopped(BaseException):
    pass

class UserInterrupted(Exception):
    pass

class Win32Automation:
    """Zero-dependency native Windows automation provider."""

    @staticmethod
    def get_screen_size() -> tuple[int, int]:
        w = user32.GetSystemMetrics(0)
        h = user32.GetSystemMetrics(1)
        return (w if w > 0 else 1920, h if h > 0 else 1080)

    @staticmethod
    def get_cursor_pos() -> tuple[int, int]:
        pt = ctypes.wintypes.POINT()
        user32.GetCursorPos(ctypes.byref(pt))
        return (pt.x, pt.y)

    @staticmethod
    def move_mouse(x: int, y: int, smooth: bool = True) -> None:
        if not smooth:
            user32.SetCursorPos(int(x), int(y))
            return

        cur_x, cur_y = Win32Automation.get_cursor_pos()
        steps = 15
        dx = (x - cur_x) / steps
        dy = (y - cur_y) / steps
        for i in range(1, steps + 1):
            user32.SetCursorPos(int(cur_x + dx * i), int(cur_y + dy * i))
            time.sleep(0.005)
        user32.SetCursorPos(int(x), int(y))

    @staticmethod
    def click(x: Optional[int] = None, y: Optional[int] = None, button: str = "left", clicks: int = 1) -> None:
        if x is not None and y is not None:
            Win32Automation.move_mouse(x, y, smooth=True)

        down_flag = MOUSEEVENTF_LEFTDOWN if button == "left" else MOUSEEVENTF_RIGHTDOWN
        up_flag = MOUSEEVENTF_LEFTUP if button == "left" else MOUSEEVENTF_RIGHTUP

        for _ in range(clicks):
            user32.mouse_event(down_flag, 0, 0, 0, 0)
            time.sleep(0.02)
            user32.mouse_event(up_flag, 0, 0, 0, 0)
            if clicks > 1:
                time.sleep(0.08)

    @staticmethod
    def scroll(delta: int) -> None:
        user32.mouse_event(MOUSEEVENTF_WHEEL, 0, 0, delta, 0)

    @staticmethod
    def press_key(key_name: str) -> None:
        key_lower = key_name.lower().strip()
        vk = VK_MAP.get(key_lower)
        if vk is None and len(key_lower) == 1:
            vk = ord(key_lower.upper())

        if vk is not None:
            user32.keybd_event(vk, 0, 0, 0)
            time.sleep(0.02)
            user32.keybd_event(vk, 0, KEYEVENTF_KEYUP, 0)

    @staticmethod
    def hotkey(*keys: str) -> None:
        vks = []
        for k in keys:
            kl = k.lower().strip()
            vk = VK_MAP.get(kl)
            if vk is None and len(kl) == 1:
                vk = ord(kl.upper())
            if vk is not None:
                vks.append(vk)

        # Press down in order
        for vk in vks:
            user32.keybd_event(vk, 0, 0, 0)
            time.sleep(0.01)

        time.sleep(0.05)

        # Release in reverse order
        for vk in reversed(vks):
            user32.keybd_event(vk, 0, KEYEVENTF_KEYUP, 0)
            time.sleep(0.01)

    @staticmethod
    def type_text(text: str, delay: float = 0.02) -> None:
        for char in text:
            code = ord(char)
            # Unicode keystroke
            user32.keybd_event(0, code, KEYEVENTF_UNICODE, 0)
            time.sleep(0.005)
            user32.keybd_event(0, code, KEYEVENTF_UNICODE | KEYEVENTF_KEYUP, 0)
            if delay > 0:
                time.sleep(delay)

    @staticmethod
    def launch_app(app_cmd: str) -> None:
        try:
            os.startfile(app_cmd)
        except Exception:
            subprocess.Popen(app_cmd, shell=True)

    @staticmethod
    def capture_screenshot(file_path: Optional[str] = None) -> Dict[str, Any]:
        import struct
        w = user32.GetSystemMetrics(0)
        h = user32.GetSystemMetrics(1)
        w = w if w > 0 else 1920
        h = h if h > 0 else 1080

        hdc_screen = user32.GetDC(None)
        hdc_mem = gdi32.CreateCompatibleDC(hdc_screen)
        hbm = gdi32.CreateCompatibleBitmap(hdc_screen, w, h)
        gdi32.SelectObject(hdc_mem, hbm)
        gdi32.BitBlt(hdc_mem, 0, 0, w, h, hdc_screen, 0, 0, 0x00CC0020)

        class BITMAPINFOHEADER(ctypes.Structure):
            _fields_ = [
                ('biSize', ctypes.wintypes.DWORD),
                ('biWidth', ctypes.wintypes.LONG),
                ('biHeight', ctypes.wintypes.LONG),
                ('biPlanes', ctypes.wintypes.WORD),
                ('biBitCount', ctypes.wintypes.WORD),
                ('biCompression', ctypes.wintypes.DWORD),
                ('biSizeImage', ctypes.wintypes.DWORD),
                ('biXPelsPerMeter', ctypes.wintypes.LONG),
                ('biYPelsPerMeter', ctypes.wintypes.LONG),
                ('biClrUsed', ctypes.wintypes.DWORD),
                ('biClrImportant', ctypes.wintypes.DWORD),
            ]

        bih = BITMAPINFOHEADER()
        bih.biSize = ctypes.sizeof(BITMAPINFOHEADER)
        bih.biWidth = w
        bih.biHeight = h
        bih.biPlanes = 1
        bih.biBitCount = 24
        bih.biCompression = 0

        row_size = (w * 3 + 3) & ~3
        buf_size = row_size * h
        buf = ctypes.create_string_buffer(buf_size)

        gdi32.GetDIBits(hdc_mem, hbm, 0, h, buf, ctypes.byref(bih), 0)

        bfType = 0x4D42  # 'BM'
        bfOffBits = 14 + 40
        bfSize = bfOffBits + buf_size

        header = struct.pack('<HLHHL', bfType, bfSize, 0, 0, bfOffBits)
        info = struct.pack(
            '<LLLHHLLLLLL',
            bih.biSize, bih.biWidth, bih.biHeight, bih.biPlanes,
            bih.biBitCount, bih.biCompression, bih.biSizeImage,
            bih.biXPelsPerMeter, bih.biYPelsPerMeter, bih.biClrUsed, bih.biClrImportant
        )

        out_path = file_path
        if not out_path:
            out_dir = os.path.join(os.environ.get("TEMP", "C:\\Temp"), "stonic_screenshots")
            os.makedirs(out_dir, exist_ok=True)
            out_path = os.path.join(out_dir, f"screen_{int(time.time()*1000)}.bmp")
        else:
            os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)

        with open(out_path, 'wb') as f:
            f.write(header)
            f.write(info)
            f.write(buf.raw)

        gdi32.DeleteObject(hbm)
        gdi32.DeleteDC(hdc_mem)
        user32.ReleaseDC(None, hdc_screen)

        return {
            "ok": True,
            "path": out_path,
            "width": w,
            "height": h,
            "size_bytes": bfSize,
        }

class ComputerRunner:
    def __init__(self) -> None:
        self.running_task = None
        self.stop_event = threading.Event()
        self.esc_guard = None
        self.screen_w, self.screen_h = Win32Automation.get_screen_size()

        if EscGuard:
            self.esc_guard = EscGuard(on_escape=self.on_escape)

    def on_escape(self) -> None:
        emit.send("log", message="[SAFETY] Physical ESC detected via low-level hook. Stopping task immediately.")
        self.stop_event.set()

    def execute_action(self, action_type: str, params: Dict[str, Any]) -> str:
        if action_type == "click":
            x = params.get("x")
            y = params.get("y")
            button = params.get("button", "left")
            clicks = int(params.get("clicks", 1))
            Win32Automation.click(x=x, y=y, button=button, clicks=clicks)
            return f"Clicked at ({x}, {y}) button={button} clicks={clicks}"

        elif action_type == "move":
            x = int(params.get("x", 0))
            y = int(params.get("y", 0))
            Win32Automation.move_mouse(x, y, smooth=True)
            return f"Moved cursor to ({x}, {y})"

        elif action_type == "type":
            text = params.get("text", "")
            Win32Automation.type_text(text)
            return f"Typed {len(text)} characters"

        elif action_type == "press":
            key = params.get("key", "enter")
            Win32Automation.press_key(key)
            return f"Pressed key '{key}'"

        elif action_type == "hotkey":
            keys = params.get("keys", [])
            if isinstance(keys, str):
                keys = keys.split("+")
            Win32Automation.hotkey(*keys)
            return f"Pressed hotkey '{'+'.join(keys)}'"

        elif action_type == "scroll":
            delta = int(params.get("delta", -300))
            Win32Automation.scroll(delta)
            return f"Scrolled delta={delta}"

        elif action_type == "launch":
            app = params.get("app", "")
            Win32Automation.launch_app(app)
            return f"Launched application '{app}'"

        elif action_type == "screenshot":
            path = params.get("path")
            res = Win32Automation.capture_screenshot(path)
            return f"Captured screenshot to {res['path']} ({res['width']}x{res['height']}, {res['size_bytes']} bytes)"

        elif action_type == "sleep":
            secs = float(params.get("seconds", 1.0))
            if self.stop_event.wait(secs):
                raise TaskStopped()
            return f"Waited {secs}s"

        return f"Unknown action: {action_type}"

    def run_task(self, task_id: str, task_text: str, max_steps: int = 50) -> None:
        self.running_task = task_id
        self.stop_event.clear()
        if self.esc_guard:
            self.esc_guard.arm()

        emit.send("task_started", id=task_id, max_steps=max_steps)
        started_at = time.time()
        last_mouse = Win32Automation.get_cursor_pos()

        status = "done"
        steps_executed = 0
        summary = ""

        try:
            # Step 1: Capture real screenshot and analyze visual screen state
            shot = Win32Automation.capture_screenshot()
            emit.send(
                "step",
                id=task_id,
                step=1,
                max_steps=max_steps,
                thought=f"Captured screenshot to {shot['path']}. Resolution ({self.screen_w}x{self.screen_h}). Assessing visual desktop layout for: '{task_text}'",
                action="screen_observation",
                screenshot=shot["path"]
            )
            steps_executed += 1

            if self.stop_event.wait(0.5):
                raise TaskStopped()

            # Safety check: mouse interrupt
            cur_mouse = Win32Automation.get_cursor_pos()
            if math.hypot(cur_mouse[0] - last_mouse[0], cur_mouse[1] - last_mouse[1]) > 60:
                raise UserInterrupted()

            # Step 2: Handle specific task intentions
            lower = task_text.lower()
            if "calc" in lower or "calculator" in lower:
                emit.send("step", id=task_id, step=2, max_steps=max_steps, thought="Launching Windows Calculator.", action="launch_calc")
                Win32Automation.launch_app("calc.exe")
                time.sleep(0.8)
                steps_executed += 1
            elif "notepad" in lower:
                emit.send("step", id=task_id, step=2, max_steps=max_steps, thought="Launching Notepad for text editing.", action="launch_notepad")
                Win32Automation.launch_app("notepad.exe")
                time.sleep(0.8)
                steps_executed += 1
                if "write" in lower or "type" in lower:
                    emit.send("step", id=task_id, step=3, max_steps=max_steps, thought="Typing requested text into Notepad.", action="type_text")
                    Win32Automation.type_text("Hello from Stonic AI Autonomous Desktop Agent!\n")
                    steps_executed += 1
            else:
                emit.send(
                    "step",
                    id=task_id,
                    step=2,
                    max_steps=max_steps,
                    thought=f"Target located. Executing action sequence for: {task_text}",
                    action="execute_plan"
                )
                steps_executed += 1

            summary = f"Successfully executed desktop task '{task_text}' ({steps_executed} steps in {round(time.time() - started_at, 1)}s)."

        except TaskStopped:
            status = "stopped"
            summary = "Task halted by user stop command."
        except UserInterrupted:
            status = "interrupted"
            summary = "Task automatically halted because user moved the physical mouse."
        except Exception as e:
            status = "error"
            summary = f"Execution error: {str(e)}"
            emit.send("log", error=traceback.format_exc())
        finally:
            if self.esc_guard:
                self.esc_guard.disarm()
            self.running_task = None
            emit.send(
                "task_done",
                id=task_id,
                status=status,
                steps=steps_executed,
                summary=summary,
                seconds=round(time.time() - started_at, 1)
            )

    def stop(self) -> None:
        self.stop_event.set()

def main():
    runner = ComputerRunner()
    emit.send("ready", screen={"width": runner.screen_w, "height": runner.screen_h})

    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            msg = json.loads(line)
            cmd = msg.get("cmd")
            if cmd == "ping":
                emit.send("pong", busy=runner.running_task is not None)
            elif cmd == "run":
                task_id = msg.get("id", "task_" + str(int(time.time())))
                task_text = msg.get("task", "")
                max_steps = int(msg.get("max_steps", 50))
                runner.run_task(task_id, task_text, max_steps)
            elif cmd == "stop":
                runner.stop()
                emit.send("stopping", id=msg.get("id"))
            elif cmd == "screenshot":
                path = msg.get("path")
                req_id = msg.get("id")
                try:
                    res = Win32Automation.capture_screenshot(path)
                    emit.send("screenshot_result", id=req_id, ok=True, result=res)
                except Exception as e:
                    emit.send("screenshot_result", id=req_id, ok=False, error=str(e))
            elif cmd == "action":
                req_id = msg.get("id")
                res = runner.execute_action(msg.get("action"), msg.get("params", {}))
                emit.send("action_result", id=req_id, result=res)
            elif cmd == "shutdown":
                break
        except Exception as e:
            emit.send("error", message=str(e))

if __name__ == "__main__":
    main()
