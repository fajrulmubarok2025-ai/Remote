# Kendali — Remote Semua Elektronik

Aplikasi remote universal untuk TV, AC, kipas angin, lampu pintar, audio/soundbar, proyektor, dan set-top box yang dioptimalkan untuk layar Super AMOLED **Samsung Galaxy A15**.

## Cara Build & Deploy di GitHub.com

Repository ini sudah dilengkapi dua workflow otomatis di folder `.github/workflows/`:

### 1. Build File APK Android Otomatis
1. Buka tab **Actions** di repository GitHub Anda.
2. Pilih workflow **Build Android APK (Kendali)** lalu klik **Run workflow** (atau otomatis berjalan setiap ada push ke branch `main`).
3. Setelah selesai (centang hijau), buka hasil run tersebut lalu unduh file **`.apk`** di bagian **Artifacts**.
4. Pasang di Samsung Galaxy A15. Nomor `versionCode` naik otomatis dan debug keystore disimpan di cache GitHub Actions sehingga pembaruan berikutnya bisa langsung dipasang menimpa versi lama tanpa uninstall.

### 2. Deploy Versi Web / PWA (GitHub Pages)
1. Buka **Settings → Pages** di GitHub.
2. Pada bagian **Source**, pilih **GitHub Actions**.
3. Workflow **Deploy ke GitHub Pages (PWA)** akan otomatis menerbitkan aplikasi ke alamat `https://<username>.github.io/<nama-repo>/`.
4. Buka alamat tersebut di Chrome / Samsung Internet lalu pilih **Pasang aplikasi** untuk dukungan mode offline, pintasan layar utama, dan update langsung tanpa uninstall.

## Pengembangan Lokal

```bash
npm install --legacy-peer-deps
npm run dev
npm run build
```
