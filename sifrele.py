"""plan.json dosyasını parolayla şifreleyip plan.enc.json üretir."""
import base64
import getpass
import json
import os
import sys
import unicodedata
from pathlib import Path

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC

ROOT = Path(__file__).resolve().parent
ITERATIONS = 600_000
MIN_LENGTH = 12


def to_base64(data: bytes) -> str:
    return base64.b64encode(data).decode("ascii")


def derive_key(password: str, salt: bytes, iterations: int = ITERATIONS) -> bytes:
    secret = unicodedata.normalize("NFC", password).encode("utf-8")
    return PBKDF2HMAC(hashes.SHA256(), 32, salt, iterations).derive(secret)


def encrypt(plain: bytes, password: str, salt: bytes) -> dict:
    iv = os.urandom(12)
    data = AESGCM(derive_key(password, salt)).encrypt(iv, plain, None)
    return {"iterations": ITERATIONS, "salt": to_base64(salt), "iv": to_base64(iv), "data": to_base64(data)}


def read_salt(path: Path) -> bytes:
    """Eski tuzu yeniden kullanır; böylece aynı parolada telefon tekrar sormaz."""
    if path.is_file():
        return base64.b64decode(json.loads(path.read_text(encoding="utf-8"))["salt"])
    return os.urandom(16)


def main() -> None:
    source, target = ROOT / "plan.json", ROOT / "plan.enc.json"
    password = getpass.getpass("Parola (yazarken ekranda görünmez): ")
    if len(password) < MIN_LENGTH:
        sys.exit(f"Parola en az {MIN_LENGTH} karakter olmalı.")
    if getpass.getpass("Parolayı tekrar yaz: ") != password:
        sys.exit("Parolalar aynı değil.")
    plain = source.read_bytes()
    json.loads(plain)  # bozuk dosyayı yayınlamamak için
    target.write_text(json.dumps(encrypt(plain, password, read_salt(target))), encoding="utf-8")
    print(f"Hazır: {target.name}")


if __name__ == "__main__":
    main()
