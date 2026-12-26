"""
Esc = stop — physical keyboard Esc detector.
Intercepts physical Esc key via WH_KEYBOARD_LL hook while allowing simulated Esc from agents.
"""
from __future__ import annotations
import ctypes
import logging
import platform
import threading
from ctypes import wintypes
from typing import Callable, Optional, Set, Tuple

log = logging.getLogger("esc-guard")
_WINDOWS = platform.system() == "Windows"

WH_KEYBOARD_LL = 13
HC_ACTION = 0
WM_QUIT = 0x0012
WM_KEYDOWN, WM_SYSKEYDOWN = 0x0100, 0x0104
PM_NOREMOVE = 0x0000
LLKHF_INJECTED = 0x10
VK_ESCAPE = 0x1B
MODIFIER_VKS = frozenset({0x10, 0x11, 0x12, 0x5B, 0x5C, 0xA0, 0xA1, 0xA2, 0xA3, 0xA4, 0xA5})

class EscFilter:
    def __init__(self, is_down: Optional[Callable[[int], bool]] = None) -> None:
        self._is_down = is_down or (lambda _vk: True)
        self._mods: Set[int] = set()
        self._esc_ours = False

    def _modifier_held(self) -> bool:
        self._mods = {vk for vk in self._mods if self._is_down(vk)}
        return bool(self._mods)

    def feed(self, vk: int, down: bool, injected: bool) -> Tuple[bool, bool]:
        if injected:
            return False, False
        if vk in MODIFIER_VKS:
            if down:
                self._mods.add(vk)
            else:
                self._mods.discard(vk)
            return False, False
        if vk != VK_ESCAPE:
            return False, False
        if down:
            if self._esc_ours:
                return True, False
            if self._modifier_held():
                return False, False
            self._esc_ours = True
            return True, True
        if self._esc_ours:
            self._esc_ours = False
            return True, False
        return False, False

if _WINDOWS:
    _user32 = ctypes.WinDLL("user32", use_last_error=True)
    _kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)

    _LRESULT = ctypes.c_ssize_t
    _HOOKPROC = ctypes.WINFUNCTYPE(_LRESULT, ctypes.c_int, wintypes.WPARAM, wintypes.LPARAM)

    class _KBDLLHOOKSTRUCT(ctypes.Structure):
        _fields_ = [
            ("vkCode", wintypes.DWORD),
            ("scanCode", wintypes.DWORD),
            ("flags", wintypes.DWORD),
            ("time", wintypes.DWORD),
            ("dwExtraInfo", ctypes.c_size_t),
        ]

    _PKBD = ctypes.POINTER(_KBDLLHOOKSTRUCT)
    _user32.SetWindowsHookExW.argtypes = [ctypes.c_int, _HOOKPROC, ctypes.c_void_p, wintypes.DWORD]
    _user32.SetWindowsHookExW.restype = ctypes.c_void_p
    _user32.UnhookWindowsHookEx.argtypes = [ctypes.c_void_p]
    _user32.UnhookWindowsHookEx.restype = wintypes.BOOL
    _user32.CallNextHookEx.argtypes = [ctypes.c_void_p, ctypes.c_int, wintypes.WPARAM, wintypes.LPARAM]
    _user32.CallNextHookEx.restype = _LRESULT
    _user32.GetMessageW.argtypes = [ctypes.POINTER(wintypes.MSG), wintypes.HWND, wintypes.UINT, wintypes.UINT]
    _user32.GetMessageW.restype = ctypes.c_int
    _user32.PeekMessageW.argtypes = [ctypes.POINTER(wintypes.MSG), wintypes.HWND, wintypes.UINT, wintypes.UINT, wintypes.UINT]
    _user32.PeekMessageW.restype = wintypes.BOOL
    _user32.PostThreadMessageW.argtypes = [wintypes.DWORD, wintypes.UINT, wintypes.WPARAM, wintypes.LPARAM]
    _user32.PostThreadMessageW.restype = wintypes.BOOL
    _user32.GetAsyncKeyState.argtypes = [ctypes.c_int]
    _user32.GetAsyncKeyState.restype = ctypes.c_short
    _kernel32.GetCurrentThreadId.restype = wintypes.DWORD
    _kernel32.GetModuleHandleW.argtypes = [wintypes.LPCWSTR]
    _kernel32.GetModuleHandleW.restype = ctypes.c_void_p

    def _key_is_down(vk: int) -> bool:
        return bool(_user32.GetAsyncKeyState(vk) & 0x8000)

class _Session:
    def __init__(self) -> None:
        self.thread: Optional[threading.Thread] = None
        self.thread_id = 0
        self.ready = threading.Event()
        self.ok = False
        self.cancelled = False

class EscGuard:
    def __init__(self, on_escape: Callable[[], None]) -> None:
        self._on_escape = on_escape
        self._lock = threading.Lock()
        self._session: Optional[_Session] = None

    @property
    def armed(self) -> bool:
        s = self._session
        return bool(s and s.ok and s.thread is not None and s.thread.is_alive())

    def arm(self, timeout: float = 1.0) -> bool:
        if not _WINDOWS:
            return False
        with self._lock:
            if self.armed:
                return True
            session = _Session()
            session.thread = threading.Thread(target=self._run, args=(session,), name="esc-guard", daemon=True)
            self._session = session
            session.thread.start()
            session.ready.wait(timeout)
            return session.ok

    def disarm(self) -> None:
        with self._lock:
            session, self._session = self._session, None
        if session is None or session.thread is None:
            return
        session.cancelled = True
        session.ready.wait(1.0)
        if session.thread_id:
            _user32.PostThreadMessageW(session.thread_id, WM_QUIT, 0, 0)
        session.thread.join(1.0)

    def _run(self, session: _Session) -> None:
        flt = EscFilter(_key_is_down)

        def proc(n_code: int, w_param: int, l_param: int) -> int:
            try:
                if n_code == HC_ACTION:
                    kb = ctypes.cast(l_param, _PKBD).contents
                    down = w_param in (WM_KEYDOWN, WM_SYSKEYDOWN)
                    swallow, fire = flt.feed(int(kb.vkCode), down, bool(kb.flags & LLKHF_INJECTED))
                    if fire:
                        self._on_escape()
                    if swallow:
                        return 1
            except Exception:
                pass
            return _user32.CallNextHookEx(None, n_code, w_param, l_param)

        proc_ref = _HOOKPROC(proc)
        msg = wintypes.MSG()
        session.thread_id = _kernel32.GetCurrentThreadId()
        _user32.PeekMessageW(ctypes.byref(msg), None, 0, 0, PM_NOREMOVE)
        hook = _user32.SetWindowsHookExW(WH_KEYBOARD_LL, proc_ref, _kernel32.GetModuleHandleW(None), 0)
        if not hook:
            hook = _user32.SetWindowsHookExW(WH_KEYBOARD_LL, proc_ref, None, 0)
        session.ok = bool(hook)
        session.ready.set()
        if not hook:
            return
        try:
            while not session.cancelled:
                got = _user32.GetMessageW(ctypes.byref(msg), None, 0, 0)
                if got in (0, -1):
                    break
        finally:
            _user32.UnhookWindowsHookEx(hook)
