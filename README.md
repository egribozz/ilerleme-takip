# İlerleme Takip

Birden fazla programı takvim üzerinde izlemek için küçük bir web uygulaması. Telefonda ana ekrana eklenir, bilgisayarda tarayıcıda açılır. Kütüphane, sunucu ya da hesap gerektirmez.

## Mimari

```
plan.enc.json (şifreli kişisel plan) -> plan.js (parolayla açar) -> store.js (kayıt, localStorage) -> app.js (program listesi, takvim, görev, not, hatırlatma)
sw.js -> dosyaları önbelleğe alır, internetsiz açılır
```

## Kurulum ve kullanım

Bilgisayarda denemek için:

```powershell
python -m http.server 8765
```

Sonra `http://localhost:8765` adresini aç. iPhone'da yayınlanan adresi Safari ile açıp **Paylaş → Ana Ekrana Ekle** de.

## Kişisel plan

`plan.json` yalnızca kendi bilgisayarında durur (`.gitignore`). Yayınlamadan önce şifrele:

```powershell
pip install -r requirements.txt
python sifrele.py --yayinla
```

Parola yalnızca ilk seferde sorulur (anahtar, GitHub'a gitmeyen `anahtar.local` dosyasında kalır). Oluşan `plan.enc.json` yayınlanır; telefonda parola bir kez girilir. Dosya herkese açık olduğu için parola uzun olmalı (en az 12 karakter).

## Test

```powershell
python -m unittest discover tests
```

## Sınırlar

- Notlar cihaza özeldir; telefon ve bilgisayar kendiliğinden eşitlenmez (yedek indir / yükle var).
- Alarm, telefonun takvimine eklenen bir etkinliktir; Saat uygulamasındaki gibi uzun çalmaz.
- Site verileri silinirse notlar da silinir.
