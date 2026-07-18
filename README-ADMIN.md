# Panduan Setup Panel Admin — Peta Dusun Joho

Panel admin memakai **Google Sheets** sebagai database dan **Google Drive**
untuk menyimpan foto. Jembatannya adalah satu **Google Apps Script Web App**
gratis (tidak perlu hosting/database berbayar).

Ikuti langkah-langkah ini urut dari atas ke bawah.

---

## 1. Buat Google Sheet

1. Buka [sheets.google.com](https://sheets.google.com) → buat spreadsheet baru.
2. Beri nama, misalnya **"DB Peta Dusun Joho"**.
3. Boleh dibiarkan kosong — sheet `lokasi` dan header kolom akan **dibuat
   otomatis** oleh script saat pertama kali dijalankan.

## 2. Buat folder Google Drive untuk foto

1. Buka [drive.google.com](https://drive.google.com) → buat folder baru,
   misalnya **"Foto Peta Dusun Joho"**.
2. Buka folder itu, lihat URL di address bar:
   `https://drive.google.com/drive/folders/`**`ABCDEF123...`**
3. Salin bagian ID setelah `/folders/` itu — ini `DRIVE_FOLDER_ID` yang
   dipakai di langkah 4.

## 3. Tempel kode backend (Apps Script)

1. Di Google Sheet yang tadi dibuat: menu **Extensions/Ekstensi → Apps Script**.
2. Hapus kode default (`function myFunction() {}`), lalu tempel seluruh isi
   file **`apps-script/Code.gs`** dari folder proyek ini.
3. Simpan (ikon disket / Ctrl+S). Beri nama project, misalnya "API Peta Joho".

## 4. Atur Script Properties (password admin & folder foto)

1. Masih di editor Apps Script: klik ⚙️ **Project Settings** (ikon roda gigi
   di kiri).
2. Scroll ke **Script Properties** → **Add script property**, tambahkan dua
   baris:

   | Property         | Value                                    |
   |------------------|-------------------------------------------|
   | `ADMIN_PASSWORD` | password bebas untuk login admin, misalnya `joho2026` |
   | `DRIVE_FOLDER_ID`| ID folder Drive dari langkah 2             |

3. Klik **Save script properties**.

> Ganti `ADMIN_PASSWORD` dengan password Anda sendiri yang lebih aman —
> jangan pakai contoh di atas.

## 5. Deploy sebagai Web App

1. Kembali ke editor kode (ikon `< >`).
2. Klik **Deploy → New deployment**.
3. Klik ikon ⚙️ di samping "Select type" → pilih **Web app**.
4. Isi:
   - **Execute as**: `Me (email Anda)`
   - **Who has access**: `Anyone` (supaya peta publik & admin bisa mengakses
     tanpa perlu login akun Google)
5. Klik **Deploy**. Google akan minta izin akses ke Sheet & Drive Anda —
   klik **Authorize**, lalu **Advanced → Go to (nama project) → Allow**.
6. Setelah selesai, salin **Web app URL** yang muncul (bentuknya seperti
   `https://script.google.com/macros/s/AKfycbx.../exec`).

> Setiap kali Anda **mengubah isi Code.gs**, harus **Deploy → Manage
> deployments → ✏️ Edit → New version → Deploy** lagi supaya perubahan
> aktif di Web App URL yang sama.

## 6. Sambungkan ke website

1. Buka file **`js/config.js`** di proyek website.
2. Isi `API_URL` dengan Web App URL dari langkah 5:

   ```js
   const CONFIG = {
     API_URL: "https://script.google.com/macros/s/AKfycbx.../exec"
   };
   ```

3. Simpan, lalu upload ulang website (atau refresh jika sedang dites lokal).
4. Buka `index.html` → peta akan otomatis mengambil data dari Google Sheet.
   Buka `admin.html` → login pakai `ADMIN_PASSWORD` yang diatur di langkah 4.

## 7. (Opsional) Pindahkan data lama `data/lokasi.json` ke Sheet

Data 11 titik yang sudah ada sekarang masih berupa file statis
`data/lokasi.json`, dengan foto disimpan sebagai file lokal (`img/...jpg`),
bukan link Google Drive. Ada dua cara memindahkannya:

- **Cara mudah (disarankan)**: buka `admin.html`, tambahkan ulang satu per
  satu titik yang masih relevan lewat form (nama, kategori, klik lokasi di
  mini-map, upload ulang fotonya). Ini sekalian jadi foto yang tersimpan
  rapi di Drive.
- **Cara cepat lewat script**: buka `apps-script/Code.gs` di editor Apps
  Script, cari fungsi `importDataLama()`, tempel isi array dari
  `data/lokasi.json` ke variabel `DATA_LAMA`, lalu jalankan fungsi itu sekali
  (tombol ▶ Run, pilih fungsi `importDataLama`). Catatan: kolom `foto` akan
  ikut ke-import apa adanya (`img/masjid.jpg`, dst) — foto itu **tidak akan
  tampil** di popup peta karena bukan link Drive yang valid. Anda perlu edit
  ulang titik itu lewat `admin.html` dan upload ulang fotonya supaya foto ikut
  tersimpan ke Drive.

## 8. (Kalau foto pernah gagal tampil sebelumnya) Perbaiki link foto lama

Versi lama script ini menyimpan link foto pakai format
`drive.google.com/thumbnail?id=...`, yang ternyata **tidak andal** — Google
sering membatasi/mematikan endpoint ini sehingga foto gagal tampil di popup
peta (muncul ikon rusak). Ini sudah diperbaiki: foto baru yang diupload lewat
`admin.html` sekarang otomatis pakai format `lh3.googleusercontent.com/d/...`
yang jauh lebih stabil.

Kalau Sheet Anda sudah berisi titik dengan foto yang diupload **sebelum**
perbaikan ini, link lamanya perlu dikonversi juga (tidak otomatis berubah):

1. Buka `apps-script/Code.gs` di editor Apps Script.
2. Pilih fungsi `perbaikiUrlFotoLama` dari dropdown fungsi, lalu klik ▶ Run.
3. Cek log (View → Logs) untuk melihat berapa foto yang berhasil diperbaiki.
4. Refresh `index.html` — foto yang tadinya gagal tampil sekarang seharusnya
   sudah muncul.

Ini aman dijalankan berkali-kali dan tidak akan mengubah link yang sudah
benar.

## Cara kerja singkat

- **Peta publik** (`index.html`) memanggil `API_URL?action=list` → dapat
  semua titik dari Sheet, tanpa perlu password.
- **Panel admin** (`admin.html`) memanggil aksi `login`, `create`, `update`,
  `delete` — semuanya lewat POST dan wajib menyertakan `ADMIN_PASSWORD` yang
  benar, dicek di server (Code.gs), bukan hanya di browser.
- **Foto** dikompres di browser (maks lebar 1280px) sebelum dikirim, lalu
  disimpan sebagai file di folder Drive yang diatur di langkah 2, dan
  otomatis dibagikan sebagai "siapa saja yang punya link bisa melihat" supaya
  bisa dipakai sebagai gambar di popup peta.
- Kategori baru yang diketik langsung di form admin akan otomatis muncul di
  peta dengan warna abu-abu default (`KATEGORI_CONFIG["default"]`). Untuk
  memberi warna & ikon khusus, tambahkan entrinya di **`js/kategori.js`**.

## Keamanan — perlu diketahui

Ini bukan sistem login penuh (tidak ada akun terpisah per admin, tidak ada
enkripsi khusus di luar HTTPS bawaan Google). Cukup memadai untuk situs
informasi desa/KKN, tapi:

- Jangan bagikan `ADMIN_PASSWORD` sembarangan.
- Siapa pun yang tahu password bisa mengubah/menghapus semua titik.
- Jika password bocor, cukup ganti nilainya di **Script Properties**
  (langkah 4) — tidak perlu deploy ulang.
