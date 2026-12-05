#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Mesélő – saját, helyi karakteres AI csevegő (llama-server + Qwen).

Indítás:  Windows: start.bat   |   Linux/macOS: ./start.sh  (vagy: python3 server.py)

Ez a fájl:
  * elindítja a llama-servert a config.ini alapján (ha még nem fut),
  * kiszolgálja a webes felületet (web/ mappa) a helyi hálózatra / Tailscale-re,
  * tárolja a karaktereket, beszélgetéseket és beállításokat (data/ mappa),
  * továbbítja a kéréseket a llama-server felé (streaminggel).

Csak a Python szabványos könyvtárát használja – nem kell semmit telepíteni.
"""
from __future__ import annotations

import base64
import codecs
import configparser
import hashlib
import hmac
import http.client
import http.server
import json
import mimetypes
import os
import queue
import re
import secrets
import shlex
import shutil
import socket
import subprocess
import sys
import threading
import time
import urllib.parse
import webbrowser

VERSION = "1.0.0"
ROOT = os.path.dirname(os.path.abspath(__file__))
WEB_DIR = os.path.join(ROOT, "web")
DATA_DIR = os.path.join(ROOT, "data")
DEFAULTS_DIR = os.path.join(ROOT, "defaults")
LOG_DIR = os.path.join(ROOT, "logs")
CONFIG_PATH = os.path.join(ROOT, "config.ini")
CONFIG_EXAMPLE = os.path.join(ROOT, "config.example.ini")
IS_WINDOWS = os.name == "nt"

sys.path.insert(0, os.path.join(ROOT, "lib"))
try:
    import qrcodegen  # MIT licenc, Project Nayuki
except Exception:  # pragma: no cover
    qrcodegen = None

if IS_WINDOWS:
    os.system("")  # ANSI színek bekapcsolása a Windows konzolon
    try:
        # A "gyors szerkesztés" (QuickEdit) kikapcsolása: különben ha az ablakba kattintasz,
        # a Windows megállítja a kiírást – és vele együtt a programot is.
        import ctypes

        _k32 = ctypes.windll.kernel32
        _h = _k32.GetStdHandle(-10)
        _mode = ctypes.c_uint32()
        if _k32.GetConsoleMode(_h, ctypes.byref(_mode)):
            _k32.SetConsoleMode(_h, (_mode.value & ~0x0040) | 0x0080)
    except Exception:
        pass
try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")  # type: ignore[attr-defined]
except Exception:
    pass

C_RESET, C_DIM, C_BOLD = "\033[0m", "\033[2m", "\033[1m"
C_GREEN, C_YELLOW, C_RED, C_CYAN, C_MAGENTA = "\033[32m", "\033[33m", "\033[31m", "\033[36m", "\033[35m"

# Minden konzolkiírás egy külön szálon megy ki, így a kiírás soha nem akasztja meg a programot.
_out_q: "queue.Queue[str]" = queue.Queue()


def _printer() -> None:
    while True:
        text = _out_q.get()
        try:
            sys.stdout.write(text)
            sys.stdout.flush()
        except Exception:
            pass
        finally:
            _out_q.task_done()


threading.Thread(target=_printer, daemon=True).start()


def say(msg: str = "", color: str = "") -> None:
    _out_q.put(f"{color}{msg}{C_RESET if color else ''}\n")


def out_raw(text: str) -> None:
    _out_q.put(text)


def flush_out(timeout: float = 2.0) -> None:
    end = time.time() + timeout
    while _out_q.unfinished_tasks and time.time() < end:
        time.sleep(0.02)


# --------------------------------------------------------------------------- config


class Config:
    def __init__(self) -> None:
        if not os.path.exists(CONFIG_PATH) and os.path.exists(CONFIG_EXAMPLE):
            shutil.copyfile(CONFIG_EXAMPLE, CONFIG_PATH)
        cp = configparser.ConfigParser(interpolation=None)
        try:
            cp.read(CONFIG_PATH, encoding="utf-8-sig")
        except configparser.Error as e:
            say(f"[!] Hibás config.ini: {e}", C_RED)
        g = lambda sec, key, default="": cp.get(sec, key, fallback=default).strip()  # noqa: E731
        b = lambda sec, key, default: cp.getboolean(sec, key, fallback=default)  # noqa: E731

        self.llama_autostart = b("llama", "autostart", True)
        self.llama_folder = os.path.expandvars(os.path.expanduser(g("llama", "folder")))
        self.llama_exe = os.path.expandvars(os.path.expanduser(g("llama", "exe")))
        self.llama_args = " ".join(g("llama", "args").split())
        self.llama_host = g("llama", "host", "127.0.0.1") or "127.0.0.1"
        self.llama_port = int(g("llama", "port", "8080") or 8080)
        # Hol látszódjon a llama-server kimenete:
        #   window  = saját ablakban, pont mint kézi indításkor (Windowson ez az alapértelmezett)
        #   loading = a Mesélő ablakában, amíg a modell betölt; always = mindig; never = soha
        default_console = "window" if IS_WINDOWS else "loading"
        self.llama_console = (g("llama", "console", default_console) or default_console).lower()
        if self.llama_console == "window" and not IS_WINDOWS:
            self.llama_console = "loading"

        self.app_host = g("app", "host", "0.0.0.0") or "0.0.0.0"
        self.app_port = int(g("app", "port", "8000") or 8000)
        self.password = g("app", "password")
        self.open_browser = b("app", "open_browser", True)

    def exe_path(self) -> str:
        if self.llama_exe:
            return self.llama_exe
        name = "llama-server.exe" if IS_WINDOWS else "llama-server"
        candidates = [os.path.join(self.llama_folder, name), os.path.join(self.llama_folder, "build", "bin", name)]
        for c in candidates:
            if os.path.isfile(c):
                return c
        found = shutil.which(name)
        return found or candidates[0]


CFG = Config()


# --------------------------------------------------------------------------- llama-server


class Llama:
    """A llama-server folyamat indítása, figyelése és állapota."""

    def __init__(self, cfg: Config) -> None:
        self.cfg = cfg
        self.proc: subprocess.Popen | None = None
        self.state = "unknown"  # starting | ready | external | down | crashed | missing
        self.started = 0.0
        self.n_ctx = 0
        self.model = ""
        self.log_path = os.path.join(LOG_DIR, "llama-server.log")
        self._log_file = None
        self._job = None
        self.echo = False  # a llama-server kimenetének mutatása a konzolban
        self.last_line = ""  # a kimenet utolsó sora (a felület is mutatja betöltés közben)

    # --- HTTP helpers
    def _get(self, path: str, timeout: float = 2.0):
        conn = http.client.HTTPConnection(self.cfg.llama_host, self.cfg.llama_port, timeout=timeout)
        try:
            conn.request("GET", path)
            r = conn.getresponse()
            return r.status, r.read()
        finally:
            conn.close()

    def health(self) -> str:
        try:
            status, _ = self._get("/health")
        except (OSError, http.client.HTTPException):
            return "down"
        if status == 200:
            return "ok"
        if status == 503:
            return "loading"
        return "error"

    def fetch_props(self) -> None:
        try:
            status, body = self._get("/props", 3.0)
            if status == 200:
                p = json.loads(body.decode("utf-8", "replace"))
                dgs = p.get("default_generation_settings") or {}
                self.n_ctx = int(dgs.get("n_ctx") or p.get("n_ctx") or 0)
                mp = p.get("model_alias") or p.get("model_path") or ""
                if mp:
                    self.model = os.path.basename(str(mp))
        except Exception:
            pass
        if not self.model:
            try:
                status, body = self._get("/v1/models", 3.0)
                if status == 200:
                    d = json.loads(body.decode("utf-8", "replace"))
                    self.model = os.path.basename(str(d["data"][0]["id"]))
            except Exception:
                pass

    # --- process
    def command(self) -> list[str] | str:
        exe = self.cfg.exe_path()
        args = self.cfg.llama_args
        extra = []
        if not re.search(r"(^|\s)--host(\s|=)", args):
            extra += ["--host", self.cfg.llama_host]
        if not re.search(r"(^|\s)--port(\s|=)", args):
            extra += ["--port", str(self.cfg.llama_port)]
        if IS_WINDOWS:
            # Windowson a parancssort szövegként adjuk át, így pont úgy működik, mint a terminálban.
            return f'"{exe}" {args} {" ".join(extra)}'.strip()
        return [exe] + shlex.split(args) + extra

    def start(self) -> None:
        h = self.health()
        if h in ("ok", "loading"):
            self.state = "external" if h == "ok" else "starting"
            say(f"✓ A llama-server már fut ({self.cfg.llama_host}:{self.cfg.llama_port}) – azt használom.", C_GREEN)
            threading.Thread(target=self._watch_external, daemon=True).start()
            return
        if not self.cfg.llama_autostart:
            self.state = "down"
            say("! A llama-server nem fut, az automatikus indítás ki van kapcsolva (config.ini → autostart).", C_YELLOW)
            threading.Thread(target=self._watch_external, daemon=True).start()
            return
        exe = self.cfg.exe_path()
        if not os.path.isfile(exe):
            self.state = "missing"
            say(f"[!] Nem találom a llama-servert: {exe}", C_RED)
            say("    Állítsd be a helyes mappát a config.ini fájlban ([llama] → folder).", C_RED)
            threading.Thread(target=self._watch_external, daemon=True).start()
            return
        if self.cfg.llama_console == "window":
            return self._start_window(exe)
        os.makedirs(LOG_DIR, exist_ok=True)
        self._log_file = open(self.log_path, "wb")
        cmd = self.command()
        say(f"▶ llama-server indítása…", C_CYAN)
        say(f"  {cmd if isinstance(cmd, str) else ' '.join(cmd)}", C_DIM)
        say(f"  (napló: {self.log_path})", C_DIM)
        if self.cfg.llama_console != "never":
            say("  A llama-server kimenete alább látható, amíg a modell betölt:", C_DIM)
            say()
        try:
            self.proc = subprocess.Popen(
                cmd,
                cwd=os.path.dirname(exe) or None,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                stdin=subprocess.DEVNULL,
                bufsize=0,
            )
        except OSError as e:
            self.state = "crashed"
            say(f"[!] Nem sikerült elindítani a llama-servert: {e}", C_RED)
            return
        self.state = "starting"
        self.started = time.time()
        self.echo = self.cfg.llama_console != "never"
        threading.Thread(target=self._pump, daemon=True).start()
        threading.Thread(target=self._watch_process, daemon=True).start()

    def _start_window(self, exe: str) -> None:
        """Windows: a llama-server saját konzolablakban fut – pontosan úgy, mintha kézzel indítanád."""
        inner = self.command()  # szövegként, pl. "E:\\...\\llama-server.exe" -hf ... --port 8080
        # Ha a llama-server hibával áll le, az ablak nyitva marad (pause), hogy látszódjon a hibaüzenet.
        cmd = f'cmd /c "title llama-server & {inner} || pause"'
        say("▶ llama-server indítása külön ablakban (lent a tálcán)…", C_CYAN)
        say(f"  {inner}", C_DIM)
        si = subprocess.STARTUPINFO()
        si.dwFlags |= subprocess.STARTF_USESHOWWINDOW
        si.wShowWindow = 7  # SW_SHOWMINNOACTIVE: kis méretre téve indul, nem veszi el a fókuszt
        try:
            self.proc = subprocess.Popen(cmd, cwd=os.path.dirname(exe) or None,
                                         creationflags=subprocess.CREATE_NEW_CONSOLE, startupinfo=si)
        except OSError as e:
            self.state = "crashed"
            say(f"[!] Nem sikerült elindítani a llama-servert: {e}", C_RED)
            return
        self._job = _win_kill_on_close_job(self.proc)
        self.state = "starting"
        self.started = time.time()
        threading.Thread(target=self._watch_process, daemon=True).start()

    def _pump(self) -> None:
        """A llama-server kimenetének továbbítása: mindig a naplóba, betöltés közben a konzolra is."""
        proc, log = self.proc, self._log_file
        if not proc or not proc.stdout:
            return
        dec = codecs.getincrementaldecoder("utf-8")(errors="replace")
        tail = ""
        while True:
            try:
                chunk = proc.stdout.read(8192)
            except (OSError, ValueError):
                break
            if not chunk:
                break
            try:
                log.write(chunk)
                log.flush()
            except (OSError, ValueError):
                pass
            text = dec.decode(chunk)
            tail = (tail + text)[-4000:]
            parts = [p.strip() for p in re.split(r"[\r\n]+", re.sub(r"\x1b\[[0-9;]*[A-Za-z]", "", tail))]
            parts = [p for p in parts if p]
            if parts:
                self.last_line = parts[-1][:200]
            if self.echo:
                out_raw(C_DIM + text + C_RESET)

    def _became_ready(self) -> None:
        self.fetch_props()
        took = f" ({time.time() - self.started:.0f} mp)" if self.started else ""
        info = ", ".join(x for x in [self.model, f"{self.n_ctx} token kontextus" if self.n_ctx else ""] if x)
        say(f"✓ A modell betöltve{took}. {info}", C_GREEN)
        say(f"  Jó szórakozást! (Leállítás: Ctrl+C vagy zárd be ezt az ablakot.)", C_DIM)

    def _watch_process(self) -> None:
        last_note = 0.0
        while self.proc and self.proc.poll() is None:
            h = self.health()
            if h == "ok":
                if self.state != "ready":
                    self.state = "ready"
                    if self.cfg.llama_console == "loading":
                        self.echo = False
                        say()
                    self._became_ready()
                time.sleep(5)
                continue
            if self.state == "ready":  # elérhetetlenné vált, de még fut
                self.state = "starting"
            if not self.echo and time.time() - last_note > 15:
                last_note = time.time()
                where = " – a részleteket a llama-server ablakában látod (tálca)" if self.cfg.llama_console == "window" else ""
                say(f"  … modell betöltése folyamatban ({time.time() - self.started:.0f} mp){where}", C_DIM)
            time.sleep(1)
        if self.proc is not None:
            code = self.proc.poll()
            self.state = "crashed"
            self.echo = False
            time.sleep(0.3)  # a kimenet maradéka még kiíródhat
            say()
            if self.cfg.llama_console == "window":
                say(f"[!] A llama-server leállt (kilépési kód: {code}).", C_RED)
                return
            say(f"[!] A llama-server leállt (kilépési kód: {code}). Az utolsó sorok a naplóból:", C_RED)
            for line in self.log_tail(15):
                say("    " + line, C_DIM)

    def _watch_external(self) -> None:
        announced = self.state == "external"
        if announced:
            self.fetch_props()
        while True:
            h = self.health()
            if h == "ok":
                if self.state not in ("ready", "external"):
                    self.state = "external"
                if not announced:
                    announced = True
                    self._became_ready()
            elif h == "loading":
                self.state = "starting"
            elif self.state in ("ready", "external", "starting"):
                self.state = "down"
                announced = False
            time.sleep(3)

    def log_tail(self, n: int = 20) -> list[str]:
        try:
            with open(self.log_path, "r", encoding="utf-8", errors="replace") as f:
                lines = f.read().splitlines()
            return lines[-n:]
        except OSError:
            return []

    def status(self) -> dict:
        st = self.state
        if st in ("ready", "external"):
            st = "ready"
        d = {"state": st, "n_ctx": self.n_ctx, "model": self.model}
        if st == "starting" and self.last_line:
            d["detail"] = self.last_line
        if st in ("crashed", "missing"):
            d["log"] = self.log_tail(12)
        return d

    def stop(self) -> None:
        p, self.proc = self.proc, None
        job, self._job = getattr(self, "_job", None), None
        if job:  # a llama-server ablakát (és benne mindent) egyben zárjuk be
            say("■ llama-server leállítása…", C_DIM)
            try:
                import ctypes

                ctypes.windll.kernel32.TerminateJobObject(job, 0)
                return
            except Exception:
                pass
        if p and p.poll() is None:
            say("■ llama-server leállítása…", C_DIM)
            try:
                p.terminate()
                p.wait(timeout=8)
            except Exception:
                try:
                    p.kill()
                except Exception:
                    pass


def _win_kill_on_close_job(proc: subprocess.Popen):
    """Windows job object: ha a Mesélő bármi módon kilép, a llama-server is leáll vele."""
    try:
        import ctypes
        from ctypes import wintypes

        k32 = ctypes.windll.kernel32
        k32.CreateJobObjectW.restype = wintypes.HANDLE
        k32.CreateJobObjectW.argtypes = [ctypes.c_void_p, wintypes.LPCWSTR]
        k32.SetInformationJobObject.argtypes = [wintypes.HANDLE, ctypes.c_int, ctypes.c_void_p, wintypes.DWORD]
        k32.AssignProcessToJobObject.argtypes = [wintypes.HANDLE, wintypes.HANDLE]
        k32.TerminateJobObject.argtypes = [wintypes.HANDLE, wintypes.UINT]

        class BASIC(ctypes.Structure):
            _fields_ = [("PerProcessUserTimeLimit", ctypes.c_int64), ("PerJobUserTimeLimit", ctypes.c_int64),
                        ("LimitFlags", wintypes.DWORD), ("MinimumWorkingSetSize", ctypes.c_size_t),
                        ("MaximumWorkingSetSize", ctypes.c_size_t), ("ActiveProcessLimit", wintypes.DWORD),
                        ("Affinity", ctypes.c_size_t), ("PriorityClass", wintypes.DWORD), ("SchedulingClass", wintypes.DWORD)]

        class IOC(ctypes.Structure):
            _fields_ = [(n, ctypes.c_uint64) for n in ("r", "w", "o", "rt", "wt", "ot")]

        class EXT(ctypes.Structure):
            _fields_ = [("Basic", BASIC), ("Io", IOC), ("ProcessMemoryLimit", ctypes.c_size_t),
                        ("JobMemoryLimit", ctypes.c_size_t), ("PeakProcessMemoryUsed", ctypes.c_size_t),
                        ("PeakJobMemoryUsed", ctypes.c_size_t)]

        job = k32.CreateJobObjectW(None, None)
        if not job:
            return None
        info = EXT()
        info.Basic.LimitFlags = 0x2000  # JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
        k32.SetInformationJobObject(job, 9, ctypes.byref(info), ctypes.sizeof(info))
        if not k32.AssignProcessToJobObject(job, int(proc._handle)):  # type: ignore[attr-defined]
            return None
        return job
    except Exception:
        return None


LLAMA = Llama(CFG)


# --------------------------------------------------------------------------- storage

ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
DATA_URL_RE = re.compile(r"^data:image/(png|jpeg|jpg|webp|gif);base64,(.+)$", re.S)


class Store:
    def __init__(self, root: str) -> None:
        self.root = root
        self.chars = os.path.join(root, "characters")
        self.chats = os.path.join(root, "chats")
        self.avatars = os.path.join(root, "avatars")
        self.settings_path = os.path.join(root, "settings.json")
        self.lock = threading.RLock()
        self._meta: dict[str, tuple[float, dict]] = {}
        for d in (self.chars, self.chats, self.avatars):
            os.makedirs(d, exist_ok=True)
        self._seed()

    # --- helpers
    @staticmethod
    def _read(path: str, default=None):
        try:
            with open(path, "r", encoding="utf-8") as f:
                return json.load(f)
        except (OSError, ValueError):
            return default

    @staticmethod
    def _write(path: str, obj) -> None:
        tmp = f"{path}.{secrets.token_hex(4)}.tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(obj, f, ensure_ascii=False, indent=1)
        os.replace(tmp, path)

    def _seed(self) -> None:
        marker = os.path.join(self.root, ".seeded")
        if os.path.exists(marker):
            return
        src = os.path.join(DEFAULTS_DIR, "characters")
        if os.path.isdir(src) and not os.listdir(self.chars):
            for name in sorted(os.listdir(src)):
                if name.endswith(".json"):
                    shutil.copyfile(os.path.join(src, name), os.path.join(self.chars, name))
        with open(marker, "w") as f:
            f.write(time.strftime("%Y-%m-%d %H:%M:%S"))

    def secret(self) -> bytes:
        p = os.path.join(self.root, ".secret")
        with self.lock:
            if not os.path.exists(p):
                with open(p, "w") as f:
                    f.write(secrets.token_hex(32))
            with open(p) as f:
                return f.read().strip().encode()

    # --- characters
    def list_characters(self) -> list:
        out = []
        with self.lock:
            for name in os.listdir(self.chars):
                if name.endswith(".json"):
                    c = self._read(os.path.join(self.chars, name))
                    if isinstance(c, dict) and c.get("id"):
                        out.append(c)
        out.sort(key=lambda c: c.get("createdAt") or 0)
        return out

    def _drop_avatar_files(self, cid: str) -> None:
        for name in os.listdir(self.avatars):
            if name.rsplit(".", 1)[0] == cid:
                try:
                    os.remove(os.path.join(self.avatars, name))
                except OSError:
                    pass

    def save_character(self, cid: str, c: dict) -> dict:
        c["id"] = cid
        now = int(time.time() * 1000)
        c.setdefault("createdAt", now)
        c["updatedAt"] = now
        with self.lock:
            av = c.get("avatar") or ""
            m = DATA_URL_RE.match(av) if isinstance(av, str) else None
            if m:
                ext = "jpg" if m.group(1) in ("jpeg", "jpg") else m.group(1)
                raw = base64.b64decode(m.group(2))
                if len(raw) > 8 * 1024 * 1024:
                    raise ValueError("A kép túl nagy (max. 8 MB).")
                self._drop_avatar_files(cid)
                with open(os.path.join(self.avatars, f"{cid}.{ext}"), "wb") as f:
                    f.write(raw)
                c["avatar"] = f"/api/avatars/{cid}.{ext}?v={now}"
            elif not av:
                self._drop_avatar_files(cid)
                c["avatar"] = ""
            self._write(os.path.join(self.chars, f"{cid}.json"), c)
        return c

    def delete_character(self, cid: str) -> None:
        with self.lock:
            try:
                os.remove(os.path.join(self.chars, f"{cid}.json"))
            except OSError:
                pass
            self._drop_avatar_files(cid)
            for meta in self.list_chats():
                if meta.get("characterId") == cid:
                    self.delete_chat(meta["id"])

    # --- chats
    @staticmethod
    def _chat_meta(chat: dict) -> dict:
        msgs = chat.get("messages") or []
        last = msgs[-1] if msgs else None
        preview = ""
        if last:
            preview = str(last.get("content") or "")
            preview = re.sub(r"\s+", " ", preview).strip()[:140]
        return {
            "id": chat.get("id"),
            "characterId": chat.get("characterId"),
            "title": chat.get("title") or "",
            "lang": chat.get("lang") or "hu",
            "createdAt": chat.get("createdAt") or 0,
            "updatedAt": chat.get("updatedAt") or 0,
            "count": len(msgs),
            "preview": preview,
            "lastRole": last.get("role") if last else "",
            "parent": (chat.get("branchOf") or {}).get("chatId") or "",
        }

    def list_chats(self) -> list:
        out = []
        with self.lock:
            seen = set()
            for name in os.listdir(self.chats):
                if not name.endswith(".json"):
                    continue
                cid = name[:-5]
                path = os.path.join(self.chats, name)
                try:
                    mtime = os.path.getmtime(path)
                except OSError:
                    continue
                seen.add(cid)
                cached = self._meta.get(cid)
                if cached and cached[0] == mtime:
                    out.append(cached[1])
                    continue
                chat = self._read(path)
                if isinstance(chat, dict):
                    meta = self._chat_meta(chat)
                    self._meta[cid] = (mtime, meta)
                    out.append(meta)
            for k in list(self._meta):
                if k not in seen:
                    del self._meta[k]
        out.sort(key=lambda m: m.get("updatedAt") or 0, reverse=True)
        return out

    def get_chat(self, cid: str):
        with self.lock:
            return self._read(os.path.join(self.chats, f"{cid}.json"))

    def save_chat(self, cid: str, chat: dict):
        """Optimista zárolás: ha közben máshol (pl. telefonon) módosult, 409-et adunk vissza."""
        with self.lock:
            cur = self.get_chat(cid)
            if isinstance(cur, dict) and int(cur.get("rev") or 0) != int(chat.get("rev") or 0):
                return 409, {"error": "conflict", "chat": cur}
            chat["id"] = cid
            chat["rev"] = int(chat.get("rev") or 0) + 1
            self._write(os.path.join(self.chats, f"{cid}.json"), chat)
            return 200, {"rev": chat["rev"], "meta": self._chat_meta(chat)}

    def delete_chat(self, cid: str) -> None:
        with self.lock:
            try:
                os.remove(os.path.join(self.chats, f"{cid}.json"))
            except OSError:
                pass
            self._meta.pop(cid, None)

    # --- settings
    def get_settings(self) -> dict:
        with self.lock:
            s = self._read(self.settings_path, {})
            return s if isinstance(s, dict) else {}

    def save_settings(self, s: dict) -> None:
        with self.lock:
            self._write(self.settings_path, s)


STORE = Store(DATA_DIR)
AUTH_TOKEN = hmac.new(STORE.secret(), CFG.password.encode("utf-8"), hashlib.sha256).hexdigest() if CFG.password else ""


# --------------------------------------------------------------------------- network helpers


def lan_ip() -> str:
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))
        return s.getsockname()[0]
    except OSError:
        return ""
    finally:
        s.close()


def _is_tailscale(ip: str) -> bool:
    try:
        a, b, *_ = (int(x) for x in ip.split("."))
        return a == 100 and 64 <= b <= 127
    except ValueError:
        return False


_ts_cache: dict = {}


def tailscale_info() -> dict:
    """Tailscale IP és MagicDNS név (ha a Tailscale telepítve van)."""
    if _ts_cache and time.time() - _ts_cache.get("t", 0) < 60:
        return _ts_cache["v"]
    info = {"ip": "", "dns": ""}
    exes = [shutil.which("tailscale") or ""]
    if IS_WINDOWS:
        exes.append(os.path.join(os.environ.get("ProgramFiles", r"C:\Program Files"), "Tailscale", "tailscale.exe"))
    for exe in exes:
        if not exe or not os.path.isfile(exe):
            continue
        try:
            flags = 0x08000000 if IS_WINDOWS else 0  # CREATE_NO_WINDOW
            out = subprocess.run([exe, "status", "--json"], capture_output=True, timeout=4, creationflags=flags)
            d = json.loads(out.stdout.decode("utf-8", "replace") or "{}")
            me = d.get("Self") or {}
            for ip in me.get("TailscaleIPs") or []:
                if "." in ip:
                    info["ip"] = ip
                    break
            info["dns"] = (me.get("DNSName") or "").rstrip(".")
            break
        except Exception:
            continue
    if not info["ip"]:
        try:
            for res in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
                ip = res[4][0]
                if _is_tailscale(ip):
                    info["ip"] = ip
                    break
        except OSError:
            pass
    _ts_cache.update({"t": time.time(), "v": info})
    return info


def addresses() -> list:
    port = CFG.app_port
    out = [{"kind": "local", "url": f"http://localhost:{port}"}]
    if CFG.app_host in ("0.0.0.0", "::", ""):
        ip = lan_ip()
        ts = tailscale_info()
        if ip and not _is_tailscale(ip) and not ip.startswith("127."):
            out.append({"kind": "lan", "url": f"http://{ip}:{port}"})
        if ts.get("ip"):
            out.append({"kind": "tailscale", "url": f"http://{ts['ip']}:{port}"})
    return out


def qr_svg(text: str) -> str:
    if not qrcodegen:
        return ""
    qr = qrcodegen.QrCode.encode_text(text, qrcodegen.QrCode.Ecc.MEDIUM)
    border = 2
    n = qr.get_size() + border * 2
    parts = []
    for y in range(qr.get_size()):
        for x in range(qr.get_size()):
            if qr.get_module(x, y):
                parts.append(f"M{x + border},{y + border}h1v1h-1z")
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {n} {n}" shape-rendering="crispEdges">'
        f'<rect width="100%" height="100%" fill="#fff"/><path d="{"".join(parts)}" fill="#000"/></svg>'
    )


def qr_terminal(text: str) -> list[str]:
    """QR-kód félblokk karakterekkel (sötét háttérű konzolhoz: a világos modul a 'tinta')."""
    if not qrcodegen:
        return []
    qr = qrcodegen.QrCode.encode_text(text, qrcodegen.QrCode.Ecc.LOW)
    size, border = qr.get_size(), 2

    def light(x: int, y: int) -> bool:
        if x < 0 or y < 0 or x >= size or y >= size:
            return True
        return not qr.get_module(x, y)

    lines = []
    for y in range(-border, size + border, 2):
        row = []
        for x in range(-border, size + border):
            top, bottom = light(x, y), light(x, y + 1)
            row.append("█" if top and bottom else "▀" if top else "▄" if bottom else " ")
        lines.append("".join(row))
    return lines


# --------------------------------------------------------------------------- HTTP


class Handler(http.server.BaseHTTPRequestHandler):
    server_version = f"Meselo/{VERSION}"
    protocol_version = "HTTP/1.1"
    timeout = 300  # a tétlen (keep-alive) kapcsolatokat 5 perc után lezárjuk

    def log_message(self, fmt, *args):  # csendes konzol
        pass

    # --- response helpers
    def send_bytes(self, code: int, data: bytes, ctype: str, headers: dict | None = None) -> None:
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        for k, v in (headers or {}).items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def send_json(self, code: int, obj, headers: dict | None = None) -> None:
        data = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        h = {"Cache-Control": "no-store"}
        h.update(headers or {})
        self.send_bytes(code, data, "application/json; charset=utf-8", h)

    def read_body(self, limit: int = 32 * 1024 * 1024) -> bytes:
        n = int(self.headers.get("Content-Length") or 0)
        if n > limit:
            raise ValueError("Túl nagy kérés.")
        return self.rfile.read(n) if n else b""

    def read_json(self):
        raw = self.read_body()
        return json.loads(raw.decode("utf-8")) if raw else None

    # --- auth
    def authed(self) -> bool:
        if not CFG.password:
            return True
        cookie = self.headers.get("Cookie") or ""
        for part in cookie.split(";"):
            k, _, v = part.strip().partition("=")
            if k == "meselo_auth" and hmac.compare_digest(v, AUTH_TOKEN):
                return True
        return False

    # --- dispatch
    def do_HEAD(self):
        self._dispatch("GET")

    def do_GET(self):
        self._dispatch("GET")

    def do_POST(self):
        self._dispatch("POST")

    def do_PUT(self):
        self._dispatch("PUT")

    def do_DELETE(self):
        self._dispatch("DELETE")

    def _dispatch(self, method: str) -> None:
        try:
            url = urllib.parse.urlsplit(self.path)
            path = urllib.parse.unquote(url.path)
            query = urllib.parse.parse_qs(url.query)
            if not path.startswith("/api/"):
                if method != "GET":
                    return self.send_json(405, {"error": "method not allowed"})
                return self.serve_static(path)
            self.api(method, path[5:].strip("/").split("/"), query)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass
        except Exception as e:  # pragma: no cover
            say(f"[hiba] {self.command} {self.path}: {e!r}", C_RED)
            try:
                self.send_json(500, {"error": str(e)})
            except Exception:
                pass

    # --- static files
    def serve_static(self, path: str) -> None:
        if path in ("", "/"):
            path = "/index.html"
        full = os.path.realpath(os.path.join(WEB_DIR, path.lstrip("/")))
        if not full.startswith(os.path.realpath(WEB_DIR) + os.sep) or not os.path.isfile(full):
            return self.send_bytes(404, b"Not found", "text/plain; charset=utf-8")
        st = os.stat(full)
        etag = f'"{int(st.st_mtime)}-{st.st_size}"'
        if self.headers.get("If-None-Match") == etag:
            self.send_response(304)
            self.send_header("ETag", etag)
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        ctype = mimetypes.guess_type(full)[0] or "application/octet-stream"
        if full.endswith(".webmanifest"):
            ctype = "application/manifest+json"
        if ctype.startswith("text/") or ctype in ("application/javascript", "application/json", "image/svg+xml"):
            ctype += "; charset=utf-8"
        with open(full, "rb") as f:
            data = f.read()
        self.send_bytes(200, data, ctype, {"ETag": etag, "Cache-Control": "no-cache"})

    # --- API
    def api(self, method: str, parts: list, query: dict) -> None:
        head = parts[0] if parts else ""
        arg = parts[1] if len(parts) > 1 else ""

        # Nyilvános végpontok
        if head == "status" and method == "GET":
            if not self.authed():
                return self.send_json(200, {"auth_required": True, "authed": False, "version": VERSION})
            d = LLAMA.status()
            d.update({"auth_required": bool(CFG.password), "authed": True, "version": VERSION})
            return self.send_json(200, d)
        if head == "login" and method == "POST":
            body = self.read_json() or {}
            if CFG.password and hmac.compare_digest(str(body.get("password", "")), CFG.password):
                cookie = f"meselo_auth={AUTH_TOKEN}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax"
                return self.send_json(200, {"ok": True}, {"Set-Cookie": cookie})
            time.sleep(1.0)
            return self.send_json(403, {"error": "bad password"})

        if not self.authed():
            return self.send_json(401, {"error": "auth required"})

        if head == "logout" and method == "POST":
            return self.send_json(200, {"ok": True}, {"Set-Cookie": "meselo_auth=; Path=/; Max-Age=0"})

        # LLM proxy
        if head == "llm" and arg == "chat" and method == "POST":
            return self.proxy("/v1/chat/completions")

        # Karakterek
        if head == "characters":
            if method == "GET" and not arg:
                return self.send_json(200, STORE.list_characters())
            if not ID_RE.match(arg):
                return self.send_json(400, {"error": "bad id"})
            if method == "PUT":
                body = self.read_json()
                if not isinstance(body, dict):
                    return self.send_json(400, {"error": "bad body"})
                try:
                    return self.send_json(200, STORE.save_character(arg, body))
                except ValueError as e:
                    return self.send_json(400, {"error": str(e)})
            if method == "DELETE":
                STORE.delete_character(arg)
                return self.send_json(200, {"ok": True})

        if head == "avatars" and method == "GET":
            name = arg.split("?")[0]
            if not re.match(r"^[A-Za-z0-9_-]{1,64}\.(png|jpg|webp|gif)$", name):
                return self.send_json(404, {"error": "not found"})
            p = os.path.join(STORE.avatars, name)
            if not os.path.isfile(p):
                return self.send_json(404, {"error": "not found"})
            with open(p, "rb") as f:
                data = f.read()
            ctype = mimetypes.guess_type(p)[0] or "image/jpeg"
            return self.send_bytes(200, data, ctype, {"Cache-Control": "private, max-age=31536000, immutable"})

        # Beszélgetések
        if head == "chats":
            if method == "GET" and not arg:
                return self.send_json(200, STORE.list_chats())
            if not ID_RE.match(arg):
                return self.send_json(400, {"error": "bad id"})
            if method == "GET":
                chat = STORE.get_chat(arg)
                return self.send_json(200, chat) if chat else self.send_json(404, {"error": "not found"})
            if method == "PUT":
                body = self.read_json()
                if not isinstance(body, dict):
                    return self.send_json(400, {"error": "bad body"})
                code, res = STORE.save_chat(arg, body)
                return self.send_json(code, res)
            if method == "DELETE":
                STORE.delete_chat(arg)
                return self.send_json(200, {"ok": True})

        # Beállítások
        if head == "settings":
            if method == "GET":
                return self.send_json(200, STORE.get_settings())
            if method == "PUT":
                body = self.read_json()
                if isinstance(body, dict):
                    STORE.save_settings(body)
                    return self.send_json(200, {"ok": True})
                return self.send_json(400, {"error": "bad body"})

        # Telefonos elérés
        if head == "addresses" and method == "GET":
            return self.send_json(200, {"addresses": addresses(), "port": CFG.app_port})
        if head == "qr" and method == "GET":
            text = (query.get("text") or [""])[0][:500]
            svg = qr_svg(text) if text else ""
            if not svg:
                return self.send_json(404, {"error": "qr unavailable"})
            return self.send_bytes(200, svg.encode(), "image/svg+xml; charset=utf-8", {"Cache-Control": "max-age=3600"})

        return self.send_json(404, {"error": "not found"})

    def proxy(self, upstream_path: str) -> None:
        body = self.read_body()
        conn = http.client.HTTPConnection(CFG.llama_host, CFG.llama_port, timeout=1800)
        try:
            conn.request("POST", upstream_path, body=body, headers={"Content-Type": "application/json"})
            resp = conn.getresponse()
        except (OSError, http.client.HTTPException) as e:
            conn.close()
            msg = "A llama-server nem érhető el. Fut? (Nézd meg a konzolablakot.)"
            if LLAMA.state == "starting":
                msg = "A modell még töltődik, várj egy kicsit…"
            return self.send_json(503, {"error": {"message": msg, "detail": str(e)}})
        self.send_response(resp.status)
        self.send_header("Content-Type", resp.getheader("Content-Type") or "application/json")
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Accel-Buffering", "no")
        self.send_header("Connection", "close")
        self.end_headers()
        self.close_connection = True
        try:
            while True:
                chunk = resp.read1(65536)
                if not chunk:
                    break
                self.wfile.write(chunk)
                self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError, OSError):
            pass  # a böngésző megszakította (Stop gomb) – a kapcsolat bontása leállítja a generálást
        finally:
            conn.close()


class Server(http.server.ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = not IS_WINDOWS  # Windowson ez engedné, hogy két példány ugyanazon a porton fusson

    def handle_error(self, request, client_address) -> None:
        # A telefon (pl. ha a böngésző a háttérbe kerül) gyakran megszakítja a kapcsolatot – ez normális, nem hiba.
        exc = sys.exc_info()[1]
        if isinstance(exc, (ConnectionError, TimeoutError, OSError)):
            return
        say(f"[hiba] {client_address[0]}: {exc!r}", C_RED)


# --------------------------------------------------------------------------- main


def banner() -> None:
    say()
    say("  ✦ Mesélő " + VERSION, C_MAGENTA + C_BOLD)
    say("  helyi karakteres AI csevegő", C_DIM)
    say()


def print_addresses() -> None:
    addrs = addresses()
    labels = {"local": "Ezen a gépen", "lan": "Telefonról (ugyanazon a Wi-Fi-n)", "tailscale": "Telefonról bárhonnan (Tailscale)"}
    say("  Megnyitás:", C_BOLD)
    for a in addrs:
        say(f"   • {labels.get(a['kind'], a['kind']):<34} {a['url']}", C_CYAN)
    phone = next((a for a in addrs if a["kind"] == "tailscale"), None) or next((a for a in addrs if a["kind"] == "lan"), None)
    if phone:
        say()
        say(f"  Olvasd be a telefonoddal ({phone['url']}):", C_DIM)
        for line in qr_terminal(phone["url"]):
            say("    " + line)
    if CFG.password:
        say("  🔒 Jelszóvédelem bekapcsolva.", C_DIM)
    elif any(a["kind"] != "local" for a in addrs):
        say("  Tipp: a config.ini-ben jelszót is beállíthatsz ([app] → password).", C_DIM)
    say()


def _on_sigterm(*_args) -> None:
    raise KeyboardInterrupt


def main() -> None:
    try:
        import signal

        signal.signal(signal.SIGTERM, _on_sigterm)  # Linux/macOS: leállításkor a llama-servert is leállítjuk
    except (ValueError, OSError, AttributeError):
        pass
    banner()
    try:
        server = Server((CFG.app_host, CFG.app_port), Handler)
    except OSError as e:
        say(f"[!] A {CFG.app_port}-es port foglalt vagy nem elérhető ({e}).", C_RED)
        say("    Talán már fut egy Mesélő? Vagy állíts be másik portot a config.ini-ben ([app] → port).", C_RED)
        if CFG.open_browser:
            webbrowser.open(f"http://localhost:{CFG.app_port}")
        flush_out()
        sys.exit(1)

    threading.Thread(target=server.serve_forever, daemon=True).start()
    print_addresses()
    LLAMA.start()
    if CFG.open_browser:
        threading.Timer(1.0, lambda: webbrowser.open(f"http://localhost:{CFG.app_port}")).start()
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        pass
    finally:
        say()
        say("Leállítás…", C_DIM)
        server.shutdown()
        LLAMA.stop()
        flush_out()


if __name__ == "__main__":
    main()
