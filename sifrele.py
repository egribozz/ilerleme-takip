"""plan.json dosyasını şifreleyip plan.enc.json üretir; --yayinla ile GitHub'a da gönderir.

Parola yalnızca ilk çalıştırmada sorulur. Ondan türetilen anahtar, GitHub'a gitmeyen
anahtar.local dosyasında saklanır. Parolayı değiştirmek için anahtar.local ve
plan.enc.json dosyalarını silip yeniden çalıştır.
"""
import argparse
import base64
import getpass
import json
import os
import subprocess
import sys
import unicodedata
from pathlib import Path

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC

ROOT = Path(__file__).resolve().parent
ITERATIONS = 600_000
MIN_LENGTH = 12
KEY_NAME = "anahtar.local"


def to_base64(data: bytes) -> str:
    return base64.b64encode(data).decode("ascii")


def derive_key(password: str, salt: bytes, iterations: int = ITERATIONS) -> bytes:
    secret = unicodedata.normalize("NFC", password).encode("utf-8")
    return PBKDF2HMAC(hashes.SHA256(), 32, salt, iterations).derive(secret)


def encrypt(plain: bytes, key: bytes, salt: bytes) -> dict:
    iv = os.urandom(12)
    data = AESGCM(key).encrypt(iv, plain, None)
    return {"iterations": ITERATIONS, "salt": to_base64(salt), "iv": to_base64(iv), "data": to_base64(data)}


def decrypt(box: dict, key: bytes) -> bytes:
    return AESGCM(key).decrypt(base64.b64decode(box["iv"]), base64.b64decode(box["data"]), None)


def read_box(path: Path) -> dict | None:
    return json.loads(path.read_text(encoding="utf-8")) if path.is_file() else None


def saved_key(path: Path, salt: bytes) -> bytes | None:
    saved = read_box(path)
    if saved and saved["salt"] == to_base64(salt):
        return base64.b64decode(saved["key"])
    return None


def ask_password() -> str:
    password = getpass.getpass("Parola (yazarken ekranda görünmez): ")
    if len(password) < MIN_LENGTH:
        sys.exit(f"Parola en az {MIN_LENGTH} karakter olmalı.")
    if getpass.getpass("Parolayı tekrar yaz: ") != password:
        sys.exit("Parolalar aynı değil.")
    return password


def encrypt_plan(root: Path) -> None:
    target, key_file = root / "plan.enc.json", root / KEY_NAME
    plain = (root / "plan.json").read_bytes()
    json.loads(plain)  # bozuk dosyayı yayınlamamak için
    old = read_box(target)
    # Eski tuz yeniden kullanılır; böylece telefon parolayı tekrar sormaz.
    salt = base64.b64decode(old["salt"]) if old else os.urandom(16)
    key = saved_key(key_file, salt)
    if key is None:
        key = derive_key(ask_password(), salt)
        if old:
            try:
                decrypt(old, key)
            except InvalidTag:
                sys.exit("Bu parola öncekiyle aynı değil. Hiçbir şey değiştirilmedi.")
        key_file.write_text(json.dumps({"salt": to_base64(salt), "key": to_base64(key)}), encoding="utf-8")
    elif old and decrypt(old, key) == plain:
        print("Plan değişmemiş.")
        return
    target.write_text(json.dumps(encrypt(plain, key, salt)), encoding="utf-8")
    print(f"Hazır: {target.name}")


def git(root: Path, *args: str) -> int:
    return subprocess.run(["git", *args], cwd=root, check=False).returncode


def publish(root: Path, message: str) -> None:
    # Yalnızca zaten takip edilen dosyalar ve şifreli plan eklenir.
    if git(root, "add", "-u") or git(root, "add", "plan.enc.json"):
        sys.exit("git add başarısız.")
    if git(root, "diff", "--cached", "--quiet") and git(root, "commit", "-m", message):
        sys.exit("git commit başarısız.")
    if git(root, "push"):
        sys.exit("git push başarısız.")
    print("Yayınlandı. Telefonda 1-2 dakika içinde görünür.")


def main(argv: list[str] | None = None, root: Path = ROOT) -> None:
    parser = argparse.ArgumentParser(description="Planı şifrele ve yayınla.")
    parser.add_argument("--yayinla", action="store_true", help="commit ve push da yap")
    parser.add_argument("--mesaj", default="Plan guncellemesi", help="commit mesajı")
    args = parser.parse_args(argv)
    encrypt_plan(root)
    if args.yayinla:
        publish(root, args.mesaj)


if __name__ == "__main__":
    main()
