# Sambungan Google Apps Script

Ikuti langkah ini untuk menyimpan rekod PBD ke Google Sheet.

1. Buka Google Sheet yang mahu digunakan sebagai pangkalan data rekod.
2. Pergi ke `Extensions` > `Apps Script`.
3. Padam kod sedia ada, kemudian tampal kandungan fail `Code.gs`.
4. Tekan `Save`.
5. Klik `Deploy` > `New deployment`.
6. Pilih jenis `Web app`.
7. Tetapkan:
   - `Execute as`: `Me`
   - `Who has access`: `Anyone`
8. Klik `Deploy`, kemudian salin URL Web App yang berakhir dengan `/exec`.
9. Buka fail `app.js` dan tampal URL itu pada:

```js
const APPS_SCRIPT_URL = "PASTE_URL_WEB_APP_DI_SINI";
```

Selepas URL dimasukkan, sistem akan:

- menghantar rekod yang disimpan ke sheet `REKOD_PBD`
- membaca semula rekod daripada sheet tersebut untuk paparan Dashboard Analisis
- mengemaskini rekod lama jika `id` rekod yang sama disimpan semula
