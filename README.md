# Peta Dusun Joho — versi Next.js

Migrasi dari HTML/CSS/JS vanilla ke **Next.js 14 (App Router) + Tailwind CSS**.
Backend (Google Apps Script `Code.gs` + Google Sheet + Google Drive) **tidak
berubah sama sekali** — cukup hubungkan lewat environment variable.

## Yang berubah dari versi lama

- Semua font disatukan lewat `next/font` (Space Grotesk untuk judul, Inter
  untuk teks, JetBrains Mono khusus untuk koordinat/data) — tidak ada lagi
  campuran font di HTML lama.
- **Tidak ada satupun `alert()`/`confirm()` bawaan browser.** Semua diganti:
  - `useToast()` → notifikasi kecil di pojok layar (pengganti toast lama).
  - `useModal()` → `confirmModal()` (pengganti `confirm()`) dan
    `alertModal()` (pengganti `alert()`), tampil sebagai modal yang seragam
    dengan tema hijau desa.
- UI dirapikan ulang dengan Tailwind: kartu, spasi, radius, dan warna
  konsisten di seluruh halaman (peta publik & panel admin).
- Upload foto tetap pakai desain kartu (Foto Kamera / Pilih File) →
  preview + tombol hapus + lightbash pratinjau penuh, sekarang berbasis
  state React, bukan manipulasi DOM manual.

## Struktur folder

```
app/
  layout.jsx        # font + provider Toast/Modal global
  page.jsx           # peta publik (dynamic import, no SSR — Leaflet butuh window)
  admin/page.jsx      # panel admin (login, form, daftar titik)
components/
  ui/Toast.jsx        # sistem notifikasi
  ui/Modal.jsx         # confirmModal() / alertModal() + <Modal> generik (lightbox dsb)
  map/PetaApp.jsx      # seluruh logika peta publik (basemap, filter, search, dst.)
  admin/PhotoField.jsx # field upload foto (kartu → preview → lightbox)
  admin/MiniMap.jsx    # peta kecil pemilih koordinat di form admin
lib/
  config.js           # NEXT_PUBLIC_API_URL
  kategori.js          # KATEGORI_CONFIG (warna & simbol tiap kategori)
  api.js               # fetch ke Apps Script (list/create/update/delete/login)
  image.js              # kompresi foto di browser sebelum upload
  geolocation.js         # helper "Gunakan Lokasi Saya"
public/data/            # dusun.geojson, jalan.geojson, lokasi.json (fallback)
public/img/               # foto lama (fallback, bukan dari Drive)
```

## Menjalankan di komputer kamu

```bash
npm install
cp .env.local.example .env.local
# lalu isi NEXT_PUBLIC_API_URL di .env.local dengan URL Web App Apps Script kamu
npm run dev
```

Buka `http://localhost:3000` untuk peta publik, `http://localhost:3000/admin`
untuk panel admin.

Selama `NEXT_PUBLIC_API_URL` masih kosong, peta publik otomatis memakai
`public/data/lokasi.json` (mode lama tanpa admin) supaya tetap bisa dilihat.

## Deploy

Next.js paling gampang di-deploy ke **Vercel** (gratis untuk project kecil):

1. Push folder ini ke GitHub.
2. Import repo-nya di [vercel.com](https://vercel.com).
3. Di pengaturan project → Environment Variables, tambahkan
   `NEXT_PUBLIC_API_URL` dengan URL Web App Apps Script kamu.
4. Deploy.

Kalau mau tetap self-host: `npm run build` lalu `npm run start` (butuh
Node.js server, tidak bisa jadi file statis biasa seperti versi lama karena
Next.js App Router).

## Yang TIDAK berubah

- `apps-script/Code.gs` — tetap sama persis, tidak perlu deploy ulang.
- Struktur Google Sheet & folder Drive — tetap sama.
- `perbaikiUrlFotoLama()` — masih relevan kalau ada foto lama yang linknya
  belum valid.
