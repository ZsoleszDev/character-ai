# -*- coding: utf-8 -*-
"""
Mesélő – titkosítás és felhasználói fiókok (csak a Python szabványos könyvtárával).

Hogyan védi az adatokat?
  * Minden felhasználónak van egy véletlen, 256 bites adatkulcsa. Ezzel van titkosítva minden
    adata (karakterek, beszélgetések, képek, beállítások) a data/users/<azonosító>/ mappában.
    A fájlnevek is titkosított azonosítók, így a nevükből sem derül ki semmi.
  * Az adatkulcsot a felhasználó jelszavából (scrypt) származtatott kulcs zárja le. Jelszó nélkül
    az adatok nem olvashatók – a gép tulajdonosa, sőt az admin számára sem.
    (A jelszót magát sehol nem tároljuk, csak egy ellenőrző lenyomatot.)
  * Belépéskor a böngésző egy véletlen titkot kap (sütiben). A szerver az adatkulcsot ezzel a
    titokkal lezárva tárolja – így a szerver újraindítása után sem kell újra belépni, de a
    sessions.json fájlból magából sem szerezhető meg a kulcs.
  * Titkosítás: SHAKE-256 kulcsfolyam + BLAKE2b hitelesítés (encrypt-then-MAC), 192 bites
    véletlen nonce. A módosított vagy sérült fájlt a program észreveszi és nem tölti be.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import shutil
import threading
import time
import unicodedata

MAGIC = b"MSL1"
NONCE_LEN = 24
TAG_LEN = 32
KEY_LEN = 32


class CryptoError(Exception):
    """Hibás kulcs, sérült vagy módosított adat."""


# --------------------------------------------------------------------------- alapok


def b64e(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).decode("ascii").rstrip("=")


def b64d(s: str) -> bytes:
    s = str(s or "")
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def subkey(key: bytes, label: bytes) -> bytes:
    if len(key) != KEY_LEN:
        raise CryptoError("bad key length")
    return hashlib.blake2b(label, key=key, digest_size=KEY_LEN, person=b"meselo-subkey").digest()


def _xor(a: bytes, b: bytes) -> bytes:
    n = len(a)
    if not n:
        return b""
    return (int.from_bytes(a, "little") ^ int.from_bytes(b[:n], "little")).to_bytes(n, "little")


def _stream(ek: bytes, nonce: bytes, n: int) -> bytes:
    return hashlib.shake_256(b"meselo-stream-v1" + ek + nonce).digest(n) if n else b""


def _tag(mk: bytes, nonce: bytes, aad: bytes, ct: bytes) -> bytes:
    h = hashlib.blake2b(key=mk, digest_size=TAG_LEN, person=b"meselo-mac-v1")
    h.update(MAGIC)
    h.update(nonce)
    h.update(len(aad).to_bytes(8, "little"))
    h.update(aad)
    h.update(ct)
    return h.digest()


def seal(key: bytes, data: bytes, aad: bytes = b"") -> bytes:
    """Titkosítás + hitelesítés. Az `aad` (pl. a fájl neve) nincs benne, de hozzá van kötve."""
    ek, mk = subkey(key, b"enc"), subkey(key, b"mac")
    nonce = os.urandom(NONCE_LEN)
    ct = _xor(data, _stream(ek, nonce, len(data)))
    return MAGIC + nonce + ct + _tag(mk, nonce, aad, ct)


def unseal(key: bytes, blob: bytes, aad: bytes = b"") -> bytes:
    if len(blob) < len(MAGIC) + NONCE_LEN + TAG_LEN or blob[: len(MAGIC)] != MAGIC:
        raise CryptoError("not an encrypted blob")
    ek, mk = subkey(key, b"enc"), subkey(key, b"mac")
    nonce = blob[len(MAGIC): len(MAGIC) + NONCE_LEN]
    ct, tag = blob[len(MAGIC) + NONCE_LEN: -TAG_LEN], blob[-TAG_LEN:]
    if not hmac.compare_digest(tag, _tag(mk, nonce, aad, ct)):
        raise CryptoError("authentication failed")
    return _xor(ct, _stream(ek, nonce, len(ct)))


# --------------------------------------------------------------------------- jelszó → kulcs

_SCRYPT = {"n": 2 ** 15, "r": 8, "p": 1}
_SCRYPT_MAXMEM = 128 * 1024 * 1024
_PBKDF2_ITER = 600_000


def _scrypt_ok() -> bool:
    try:
        hashlib.scrypt(b"x", salt=b"y" * 16, maxmem=_SCRYPT_MAXMEM, dklen=16, **_SCRYPT)
        return True
    except Exception:
        return False


_HAS_SCRYPT = _scrypt_ok()


def new_kdf() -> dict:
    salt = b64e(os.urandom(16))
    if _HAS_SCRYPT:
        return {"alg": "scrypt", "salt": salt, **_SCRYPT}
    return {"alg": "pbkdf2-sha256", "salt": salt, "iter": _PBKDF2_ITER}


def derive(password: str, kdf: dict) -> tuple[bytes, bytes]:
    """(ellenőrző lenyomat, kulcstitkosító kulcs) a jelszóból."""
    pw = unicodedata.normalize("NFC", str(password)).encode("utf-8")
    salt = b64d(kdf["salt"])
    if kdf.get("alg") == "scrypt":
        out = hashlib.scrypt(pw, salt=salt, n=int(kdf["n"]), r=int(kdf["r"]), p=int(kdf["p"]),
                             maxmem=_SCRYPT_MAXMEM, dklen=64)
    elif kdf.get("alg") == "pbkdf2-sha256":
        out = hashlib.pbkdf2_hmac("sha256", pw, salt, int(kdf["iter"]), 64)
    else:
        raise CryptoError("unknown kdf")
    verifier = hashlib.sha256(b"meselo-verify-v1" + out[:32]).digest()
    return verifier, out[32:]


def _session_key(secret: bytes) -> bytes:
    return hashlib.blake2b(secret, digest_size=KEY_LEN, person=b"meselo-session").digest()


# --------------------------------------------------------------------------- fájlkezelés


def read_json(path: str, default=None):
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def write_bytes(path: str, data: bytes) -> None:
    tmp = f"{path}.{secrets.token_hex(4)}.tmp"
    with open(tmp, "wb") as f:
        f.write(data)
    os.replace(tmp, path)


def write_json(path: str, obj) -> None:
    write_bytes(path, json.dumps(obj, ensure_ascii=False, indent=1).encode("utf-8"))


# --------------------------------------------------------------------------- próbálkozások korlátozása


class RateLimit:
    """Hibás belépések korlátozása (IP-címenként és felhasználónként)."""

    def __init__(self, window: float = 600.0) -> None:
        self.window = window
        self.fails: dict[str, list[float]] = {}
        self.lock = threading.Lock()

    def wait_for(self, limits: dict[str, int]) -> int:
        """Hány másodpercig kell még várni (0 = mehet). limits: {kulcs: megengedett hibák száma}"""
        now = time.time()
        wait = 0.0
        with self.lock:
            for key, limit in limits.items():
                lst = [t for t in self.fails.get(key, []) if now - t < self.window]
                self.fails[key] = lst
                if len(lst) >= limit:
                    wait = max(wait, self.window - (now - lst[-limit]))
        return int(wait + 0.999)

    def fail(self, *keys: str) -> None:
        now = time.time()
        with self.lock:
            for k in keys:
                self.fails.setdefault(k, []).append(now)
            if len(self.fails) > 10000:  # ne nőjön a végtelenségig
                for k in list(self.fails)[:5000]:
                    del self.fails[k]

    def clear(self, *keys: str) -> None:
        with self.lock:
            for k in keys:
                self.fails.pop(k, None)


# --------------------------------------------------------------------------- fiókok és munkamenetek

NAME_RE = re.compile(r"^[^\x00-\x1f\x7f<>\"'&/\\]{1,32}$")
MIN_PASSWORD = 8
SESSION_MAX_IDLE = 180 * 24 * 3600


def norm_name(name: str) -> str:
    return unicodedata.normalize("NFC", str(name or "")).strip()


def name_key(name: str) -> str:
    return norm_name(name).casefold()


class AuthError(Exception):
    pass


class Accounts:
    """Felhasználók (data/users.json) és bejelentkezett eszközök (data/sessions.json)."""

    def __init__(self, data_dir: str) -> None:
        self.dir = data_dir
        self.users_path = os.path.join(data_dir, "users.json")
        self.sessions_path = os.path.join(data_dir, "sessions.json")
        self.lock = threading.RLock()
        self.kdf_slots = threading.BoundedSemaphore(2)  # a scrypt sok memóriát kér: egyszerre max. 2
        os.makedirs(data_dir, exist_ok=True)
        d = read_json(self.users_path, {}) or {}
        self.users: list[dict] = [u for u in d.get("users", []) if isinstance(u, dict) and u.get("id")]
        s = read_json(self.sessions_path, {}) or {}
        self.sessions: dict[str, dict] = {k: v for k, v in (s.get("sessions") or {}).items() if isinstance(v, dict)}
        self._sessions_saved = time.time()
        self._dummy_kdf = new_kdf()

    # --- tárolás
    def _save_users(self) -> None:
        write_json(self.users_path, {"version": 1, "users": self.users})

    def _save_sessions(self) -> None:
        write_json(self.sessions_path, {"version": 1, "sessions": self.sessions})
        self._sessions_saved = time.time()

    def user_dir(self, uid: str) -> str:
        return os.path.join(self.dir, "users", uid)

    # --- lekérdezések
    def has_users(self) -> bool:
        return bool(self.users)

    def get(self, uid: str) -> dict | None:
        return next((u for u in self.users if u["id"] == uid), None)

    def find(self, name: str) -> dict | None:
        k = name_key(name)
        return next((u for u in self.users if name_key(u["name"]) == k), None)

    def public(self, u: dict) -> dict:
        last = max((s.get("seen", 0) for s in self.sessions.values() if s.get("uid") == u["id"]), default=0)
        return {"id": u["id"], "name": u["name"], "admin": bool(u.get("admin")), "createdAt": u.get("createdAt", 0),
                "lastSeen": last}

    def list_public(self) -> list:
        with self.lock:
            return [self.public(u) for u in self.users]

    # --- kulcsok
    def _kdf(self, password: str, kdf: dict) -> tuple[bytes, bytes]:
        with self.kdf_slots:
            return derive(password, kdf)

    @staticmethod
    def _check_password(password: str) -> None:
        if len(str(password or "")) < MIN_PASSWORD:
            raise AuthError("password_short")

    def _wrap_user(self, u: dict, password: str, dk: bytes) -> None:
        kdf = new_kdf()
        verifier, kek = self._kdf(password, kdf)
        u["kdf"] = kdf
        u["verifier"] = b64e(verifier)
        u["key"] = b64e(seal(kek, dk, b"datakey:" + u["id"].encode()))

    # --- módosítások
    def create(self, name: str, password: str, admin: bool = False) -> tuple[dict, bytes]:
        name = norm_name(name)
        if not NAME_RE.match(name):
            raise AuthError("name_invalid")
        self._check_password(password)
        dk = os.urandom(KEY_LEN)
        with self.lock:
            if self.find(name):
                raise AuthError("name_taken")
            uid = "u" + secrets.token_hex(8)
            u = {"id": uid, "name": name, "admin": bool(admin), "createdAt": int(time.time() * 1000)}
            self._wrap_user(u, password, dk)
            if self.find(name):  # a kulcsszármaztatás alatt valaki más is létrehozhatta
                raise AuthError("name_taken")
            os.makedirs(self.user_dir(uid), exist_ok=True)
            self.users.append(u)
            self._save_users()
        return u, dk

    def verify(self, name: str, password: str) -> tuple[dict, bytes] | None:
        u = self.find(name)
        if not u:
            self._kdf(password, self._dummy_kdf)  # ugyanannyi ideig tartson, mint egy létező névnél
            return None
        verifier, kek = self._kdf(password, u["kdf"])
        if not hmac.compare_digest(verifier, b64d(u["verifier"])):
            return None
        try:
            dk = unseal(kek, b64d(u["key"]), b"datakey:" + u["id"].encode())
        except CryptoError:
            return None
        return u, dk

    def change_password(self, uid: str, old: str, new: str) -> None:
        self._check_password(new)
        u = self.get(uid)
        if not u:
            raise AuthError("not_found")
        res = self.verify(u["name"], old)
        if not res:
            raise AuthError("bad_password")
        _, dk = res
        with self.lock:
            self._wrap_user(u, new, dk)
            self._save_users()

    def set_admin(self, uid: str, admin: bool) -> None:
        with self.lock:
            u = self.get(uid)
            if not u:
                raise AuthError("not_found")
            if not admin and u.get("admin") and sum(1 for x in self.users if x.get("admin")) <= 1:
                raise AuthError("last_admin")
            u["admin"] = bool(admin)
            self._save_users()

    def delete(self, uid: str) -> None:
        with self.lock:
            u = self.get(uid)
            if not u:
                raise AuthError("not_found")
            if u.get("admin") and sum(1 for x in self.users if x.get("admin")) <= 1:
                raise AuthError("last_admin")
            self.users = [x for x in self.users if x["id"] != uid]
            self._save_users()
            for sid in [k for k, v in self.sessions.items() if v.get("uid") == uid]:
                del self.sessions[sid]
            self._save_sessions()
        shutil.rmtree(self.user_dir(uid), ignore_errors=True)

    # --- munkamenetek
    def new_session(self, uid: str, dk: bytes, agent: str = "", ip: str = "") -> tuple[str, str]:
        sid = secrets.token_hex(16)
        secret = secrets.token_bytes(32)
        now = int(time.time())
        rec = {"uid": uid, "key": b64e(seal(_session_key(secret), dk, f"session:{sid}:{uid}".encode())),
               "created": now, "seen": now, "agent": str(agent)[:200], "ip": str(ip)[:64]}
        with self.lock:
            self.sessions[sid] = rec
            self._save_sessions()
        return sid, f"{sid}.{b64e(secret)}"

    def resolve(self, token: str, ip: str = "") -> tuple[dict, bytes, str] | None:
        sid, _, sec = str(token or "").partition(".")
        if not re.fullmatch(r"[0-9a-f]{32}", sid) or not re.fullmatch(r"[A-Za-z0-9_-]{43}", sec):
            return None
        with self.lock:
            rec = self.sessions.get(sid)
            if not rec:
                return None
            now = int(time.time())
            if now - int(rec.get("seen", 0)) > SESSION_MAX_IDLE:
                del self.sessions[sid]
                self._save_sessions()
                return None
            u = self.get(rec.get("uid", ""))
            if not u:
                return None
            try:
                dk = unseal(_session_key(b64d(sec)), b64d(rec["key"]), f"session:{sid}:{u['id']}".encode())
            except (CryptoError, ValueError, KeyError):
                return None
            rec["seen"] = now
            if ip:
                rec["ip"] = str(ip)[:64]
            if time.time() - self._sessions_saved > 600:
                self._save_sessions()
            return u, dk, sid

    def end_session(self, sid: str) -> None:
        with self.lock:
            if self.sessions.pop(sid, None) is not None:
                self._save_sessions()

    def list_sessions(self, uid: str) -> list:
        with self.lock:
            out = [{"id": k, "created": v.get("created", 0), "seen": v.get("seen", 0), "agent": v.get("agent", ""),
                    "ip": v.get("ip", "")} for k, v in self.sessions.items() if v.get("uid") == uid]
        out.sort(key=lambda s: s["seen"], reverse=True)
        return out

    def end_sessions(self, uid: str, keep: str = "") -> int:
        with self.lock:
            sids = [k for k, v in self.sessions.items() if v.get("uid") == uid and k != keep]
            for k in sids:
                del self.sessions[k]
            if sids:
                self._save_sessions()
            return len(sids)

    def flush(self) -> None:
        with self.lock:
            self._save_sessions()
