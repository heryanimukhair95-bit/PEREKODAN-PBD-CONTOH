# PEREKODAN PBD

Sistem rekod Pentaksiran Bilik Darjah untuk guru menetapkan Tahap Penguasaan murid selepas PdPC.

## Fungsi Utama

- Borang rekod TP murid mengikut kelas
- Dropdown kelas dan murid daripada Google Sheet CSV
- Dropdown subjek, Standard Kandungan dan Standard Pembelajaran daripada Google Sheet CSV
- Dropdown kemahiran daripada Google Sheet CSV
- Butang TP 1 hingga TP 6 dan TD
- Butang pilih semua TP
- Simpan rekod ke Google Sheet melalui Google Apps Script
- Dashboard Analisis dengan tapisan kelas, subjek, Standard Kandungan, Standard Pembelajaran dan julat tarikh
- Fungsi cetak laporan

## Fail Projek

- `index.html` - struktur halaman aplikasi
- `styles.css` - gaya paparan sistem
- `app.js` - logik aplikasi, Google Sheet CSV dan Apps Script
- `apps-script/Code.gs` - kod Google Apps Script untuk simpan dan baca rekod
- `apps-script/README.md` - panduan deploy Apps Script
- `PEREKODAN_PBD_FULL.html` - versi satu fail lengkap

## Cara Guna Di GitHub Pages

1. Muat naik semua fail ke repository GitHub.
2. Pastikan `index.html`, `styles.css`, dan `app.js` berada di root repository.
3. Pergi ke `Settings` > `Pages`.
4. Pilih branch utama, contoh `main`.
5. Buka URL GitHub Pages yang diberikan.

## Nota Apps Script

URL Apps Script sudah ditetapkan dalam `app.js` pada pemboleh ubah:

```js
const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbxbrUGEFkp0ME8vAP4mBAo2D0tHgCcnwxiQOaCMkNiw9ojVTSIY_LsDsBa1g3rYOIHOdw/exec";
```

Jika cikgu deploy Apps Script baharu, tukar URL tersebut kepada URL Web App baharu.
