"""Dosyaların birbiriyle tutarlı olduğunu kontrol eder (pytest ya da unittest ile çalışır)."""
import importlib.util
import json
import re
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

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
        self.assertIn("anahtar.local", read(".gitignore").splitlines())

    @unittest.skipUnless((ROOT / "plan.json").is_file(), "kişisel plan bu kopyada yok")
    def test_plan_has_fifteen_days(self) -> None:
        self.assertEqual(len(json.loads(read("plan.json"))["days"]), 15)

    @unittest.skipUnless(HAS_CRYPTO, "cryptography kurulu değil")
    def test_encryption_round_trip(self) -> None:
        import sifrele

        salt = bytes(16)
        key = sifrele.derive_key("deneme-parolasi-123", salt)
        box = sifrele.encrypt(b"gizli plan", key, salt)
        self.assertEqual(sifrele.decrypt(box, key), b"gizli plan")
        self.assertNotIn("gizli plan", json.dumps(box))

    @unittest.skipUnless(HAS_CRYPTO, "cryptography kurulu değil")
    def test_password_is_asked_only_once_and_must_match(self) -> None:
        import sifrele

        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / "plan.json").write_text('{"gun": 1}', encoding="utf-8")
            with mock.patch("getpass.getpass", return_value="deneme-parolasi-123") as ask:
                sifrele.main([], root)
                (root / "plan.json").write_text('{"gun": 2}', encoding="utf-8")
                sifrele.main([], root)
            self.assertEqual(ask.call_count, 2)  # yalnızca ilk seferde: parola + tekrar
            published = (root / "plan.enc.json").read_text(encoding="utf-8")
            (root / sifrele.KEY_NAME).unlink()
            with mock.patch("getpass.getpass", return_value="baska-parola-456789"):
                with self.assertRaises(SystemExit):
                    sifrele.main([], root)
            self.assertEqual((root / "plan.enc.json").read_text(encoding="utf-8"), published)


if __name__ == "__main__":
    unittest.main()
