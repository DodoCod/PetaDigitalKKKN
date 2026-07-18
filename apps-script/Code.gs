/**
 * =========================================================
 * PETA DUSUN JOHO — BACKEND ADMIN (Google Apps Script)
 * =========================================================
 * Database   : Google Sheets (sheet "lokasi" pada spreadsheet ini)
 * Penyimpanan foto : Google Drive (folder yang ditentukan lewat
 *                     Script Properties -> DRIVE_FOLDER_ID)
 * Autentikasi admin : password sederhana lewat Script Properties
 *                      -> ADMIN_PASSWORD (bukan sistem login penuh,
 *                      cukup untuk kebutuhan situs desa/KKN).
 *
 * Cara setup lengkap ada di README-ADMIN.md.
 * =========================================================
 */

const SHEET_NAME = "lokasi";
const HEADERS = ["id", "nama", "kategori", "lat", "lng", "deskripsi", "foto", "updated_at"];

/* ---------------------------------------------------------
   SETUP AWAL: sheet & folder
   --------------------------------------------------------- */
function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
  }
  return sheet;
}

function getFolder_() {
  const folderId = PropertiesService.getScriptProperties().getProperty("DRIVE_FOLDER_ID");
  if (!folderId) throw new Error("DRIVE_FOLDER_ID belum diatur di Script Properties.");
  return DriveApp.getFolderById(folderId);
}

function checkPassword_(password) {
  const real = PropertiesService.getScriptProperties().getProperty("ADMIN_PASSWORD");
  return !!real && password === real;
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

/* ---------------------------------------------------------
   ENTRY POINT: GET (baca data, publik — dipakai peta & admin)
   --------------------------------------------------------- */
function doGet(e) {
  const action = (e.parameter && e.parameter.action) || "list";
  if (action === "list") {
    return jsonResponse_({ ok: true, data: bacaSemuaLokasi_() });
  }
  return jsonResponse_({ ok: false, error: "Aksi GET tidak dikenal." });
}

/* ---------------------------------------------------------
   ENTRY POINT: POST (login, create, update, delete — perlu password)
   --------------------------------------------------------- */
function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return jsonResponse_({ ok: false, error: "Body request tidak valid." });
  }

  const action = body.action;

  if (action === "login") {
    return jsonResponse_({ ok: checkPassword_(body.password) });
  }

  if (!checkPassword_(body.password)) {
    return jsonResponse_({ ok: false, error: "Password admin salah atau sesi berakhir." });
  }

  try {
    if (action === "create") return jsonResponse_(buatLokasi_(body));
    if (action === "update") return jsonResponse_(perbaruiLokasi_(body));
    if (action === "delete") return jsonResponse_(hapusLokasi_(body));
    return jsonResponse_({ ok: false, error: "Aksi POST tidak dikenal." });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message });
  }
}

/* ---------------------------------------------------------
   BACA DATA
   --------------------------------------------------------- */
function bacaSemuaLokasi_() {
  const sheet = getSheet_();
  const nilai = sheet.getDataRange().getValues();
  return nilai
    .slice(1) // buang baris header
    .filter((baris) => baris[0]) // buang baris kosong
    .map((baris) => ({
      id: baris[0],
      nama: baris[1],
      kategori: baris[2],
      lat: Number(baris[3]),
      lng: Number(baris[4]),
      deskripsi: baris[5],
      foto: baris[6]
    }));
}

function cariBarisById_(sheet, id) {
  const nilai = sheet.getDataRange().getValues();
  for (let i = 1; i < nilai.length; i++) {
    if (nilai[i][0] === id) return i + 1; // nomor baris di sheet (1-indexed)
  }
  return -1;
}

/* ---------------------------------------------------------
   FOTO -> GOOGLE DRIVE
   --------------------------------------------------------- */
function simpanFoto_(gambarBase64, namaFile) {
  const cocok = gambarBase64.match(/^data:(image\/\w+);base64,(.+)$/);
  if (!cocok) throw new Error("Format gambar tidak valid.");

  const mimeType = cocok[1];
  const data = cocok[2];
  const blob = Utilities.newBlob(Utilities.base64Decode(data), mimeType, namaFile);

  const folder = getFolder_();
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  // PENTING: JANGAN pakai "drive.google.com/uc?export=view" atau
  // "drive.google.com/thumbnail?id=..." — keduanya sudah tidak andal lagi
  // (sering balik error 403/429/400 saat dipakai langsung sebagai <img src>,
  // Google sudah beberapa kali mematikan/membatasi endpoint ini).
  //
  // Format "lh3.googleusercontent.com/d/FILE_ID=wXXX" jauh lebih stabil —
  // ini format yang sama dipakai Google Slides/Docs untuk menampilkan
  // gambar dari Drive, dan tidak mudah kena rate-limit.
  return "https://lh3.googleusercontent.com/d/" + file.getId() + "=w1000";
}

function slugify_(teks) {
  return teks
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

/* ---------------------------------------------------------
   CREATE / UPDATE / DELETE
   --------------------------------------------------------- */
function buatLokasi_(body) {
  if (!body.nama || !body.kategori) {
    return { ok: false, error: "Nama dan kategori wajib diisi." };
  }

  const sheet = getSheet_();
  const id = slugify_(body.nama) + "-" + Date.now().toString(36);

  let fotoUrl = "";
  if (body.gambarBase64) {
    fotoUrl = simpanFoto_(body.gambarBase64, id + ".jpg");
  }

  sheet.appendRow([
    id,
    body.nama,
    body.kategori,
    Number(body.lat),
    Number(body.lng),
    body.deskripsi || "",
    fotoUrl,
    new Date()
  ]);

  return { ok: true, id: id, foto: fotoUrl };
}

function perbaruiLokasi_(body) {
  if (!body.id) return { ok: false, error: "ID titik tidak ada." };

  const sheet = getSheet_();
  const baris = cariBarisById_(sheet, body.id);
  if (baris === -1) return { ok: false, error: "Titik tidak ditemukan." };

  let fotoUrl = body.fotoLama || "";
  if (body.gambarBase64) {
    fotoUrl = simpanFoto_(body.gambarBase64, body.id + "-" + Date.now().toString(36) + ".jpg");
  }

  sheet
    .getRange(baris, 2, 1, 7)
    .setValues([[body.nama, body.kategori, Number(body.lat), Number(body.lng), body.deskripsi || "", fotoUrl, new Date()]]);

  return { ok: true, foto: fotoUrl };
}

function hapusLokasi_(body) {
  if (!body.id) return { ok: false, error: "ID titik tidak ada." };

  const sheet = getSheet_();
  const baris = cariBarisById_(sheet, body.id);
  if (baris === -1) return { ok: false, error: "Titik tidak ditemukan." };

  sheet.deleteRow(baris);
  return { ok: true };
}

/* ---------------------------------------------------------
   PERBAIKAN: konversi URL foto lama (format thumbnail/uc yang sudah
   tidak andal) ke format lh3.googleusercontent.com yang baru.
   Jalankan manual dari editor Apps Script SEKALI SAJA (pilih fungsi
   ini lalu Run) kalau sebelumnya sempat ada foto yang gagal tampil.
   Baris yang fotonya bukan link Drive (mis. "img/masjid.jpg" dari
   data lama) akan dilewati apa adanya.
   --------------------------------------------------------- */
function perbaikiUrlFotoLama() {
  const sheet = getSheet_();
  const nilai = sheet.getDataRange().getValues();
  let jumlahDiperbaiki = 0;

  for (let i = 1; i < nilai.length; i++) {
    const fotoLama = nilai[i][6]; // kolom "foto"
    if (!fotoLama) continue;

    const idMatch = fotoLama.match(/[?&]id=([^&]+)/) || fotoLama.match(/\/d\/([^/=]+)/);
    if (!idMatch) continue; // bukan link Drive lama yang bisa dikenali, lewati

    const fotoBaru = "https://lh3.googleusercontent.com/d/" + idMatch[1] + "=w1000";
    if (fotoBaru !== fotoLama) {
      sheet.getRange(i + 1, 7).setValue(fotoBaru); // kolom ke-7 = "foto"
      jumlahDiperbaiki++;
    }
  }

  Logger.log(jumlahDiperbaiki + " URL foto berhasil diperbaiki.");
  return jumlahDiperbaiki;
}

/* ---------------------------------------------------------
   OPSIONAL: import data lama dari data/lokasi.json sekali jalan.
   Jalankan manual dari editor Apps Script (pilih fungsi ini lalu Run)
   setelah menempelkan isi lokasi.json ke variabel DATA_LAMA di bawah.
   --------------------------------------------------------- */
function importDataLama() {
  const DATA_LAMA = [
    // Tempel isi array dari data/lokasi.json di sini, contoh:
    // { "id": "masjid-roudhotul-hadi", "nama": "Masjid Roudhotul Hadi",
    //   "kategori": "Masjid", "lat": -7.6658, "lng": 110.2682,
    //   "deskripsi": "...", "foto": "" }
  ];

  const sheet = getSheet_();
  DATA_LAMA.forEach((loc) => {
    sheet.appendRow([
      loc.id,
      loc.nama,
      loc.kategori,
      loc.lat,
      loc.lng,
      loc.deskripsi || "",
      loc.foto || "",
      new Date()
    ]);
  });
}
