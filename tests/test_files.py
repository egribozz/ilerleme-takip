"""Dosyaların birbiriyle tutarlı olduğunu kontrol eder (pytest ya da unittest ile çalışır)."""
import base64
import importlib.util
import json
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
HAS_CRYPTO = importlib.util.find_spec("cryptography") is not None


def read(name: str) -> str:
    return (ROOT / name).read_text(encoding="utf-8")


class AppFilesTest(unittest.TestCase):
    def test_cached_files_exist(self) -> None:
        block = re.search(r"const FILES = \[(.*?)\];", read("sw.js"), re.S).group(1)
        for name in re.findall(r'"([^"]+)"', block):
            if name != "./":
                self.assertTrue((ROOT / name).is_file(), name)

    def test_manifest_icons_exist(self) -> None:
        for icon in json.loads(read("manifest.webmanifest"))["icons"]:
            self.assertTrue((ROOT / icon["src"]).is_file(), icon["src"])

    def test_private_plan_is_ignored_by_git(self) -> None:
        self.assertIn("plan.json", read(".gitignore").splitlines())

    @unittest.skipUnless((ROOT / "plan.json").is_file(), "kişisel plan bu kopyada yok")
    def test_plan_has_ten_days(self) -> None:
        self.assertEqual(len(json.loads(read("plan.json"))["days"]), 10)

    @unittest.skipUnless(HAS_CRYPTO, "cryptography kurulu değil")
    def test_encryption_round_trip(self) -> None:
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM

        import sifrele

        salt = bytes(16)
        box = sifrele.encrypt(b"gizli plan", "deneme-parolasi-123", salt)
        key = sifrele.derive_key("deneme-parolasi-123", salt)
        plain = AESGCM(key).decrypt(base64.b64decode(box["iv"]), base64.b64decode(box["data"]), None)
        self.assertEqual(plain, b"gizli plan")
        self.assertNotIn("gizli plan", json.dumps(box))


if __name__ == "__main__":
    unittest.main()
