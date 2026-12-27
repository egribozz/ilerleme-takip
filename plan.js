// Kişisel planı yükler. Yayınlanan sitede plan yalnızca şifreli durur ve parolayla açılır.
window.Plan = (() => {
  "use strict";

  const KEY = "ilerleme-anahtar";
  const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const base64 = (buffer) => btoa(String.fromCharCode(...new Uint8Array(buffer)));
  let box = null;

  async function fetchJson(name) {
    try {
      const response = await fetch(name);
      return response.ok ? await response.json() : null;
    } catch (_) {
      return null;
    }
  }

  async function decrypt(rawKey) {
    const key = await crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["decrypt"]);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(box.iv) }, key, bytes(box.data));
    return JSON.parse(new TextDecoder().decode(plain));
  }

  async function load() {
    const open = await fetchJson("plan.json"); // yalnızca kendi bilgisayarında bulunur
    if (open) return { plan: open, locked: false };
    box = await fetchJson("plan.enc.json");
    if (!box) return { plan: null, locked: false };
    try {
      const saved = localStorage.getItem(KEY);
      if (saved) return { plan: await decrypt(bytes(saved)), locked: false };
    } catch (_) { /* parola değişmiş olabilir: yeniden sorulur */ }
    return { plan: null, locked: true };
  }

  // Parola doğruysa planı döner ve anahtarı bu cihazda saklar; yanlışsa hata verir.
  async function unlock(password) {
    const secret = new TextEncoder().encode(password.normalize("NFC"));
    const material = await crypto.subtle.importKey("raw", secret, "PBKDF2", false, ["deriveBits"]);
    const rawKey = await crypto.subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", salt: bytes(box.salt), iterations: box.iterations }, material, 256);
    const plan = await decrypt(rawKey);
    localStorage.setItem(KEY, base64(rawKey));
    return plan;
  }

  return { load, unlock };
})();
