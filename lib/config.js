// Tempel URL "Web app" hasil deploy Google Apps Script ke file .env.local
// (lihat .env.local.example) sebagai NEXT_PUBLIC_API_URL. Selama kosong,
// peta publik otomatis memakai /data/lokasi.json sebagai sumber data.
export const API_URL = process.env.NEXT_PUBLIC_API_URL || "https://script.google.com/macros/s/AKfycbwFA6VPEA-Xx3Wiu-WWvHMpt9jN6TlF9E0MfQR9OM-YJbSz71Ias-M9KkwjdDHQ5CGO/exec";
