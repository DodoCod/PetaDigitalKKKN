import { API_URL } from "./config";

export function apiSiap() {
  return Boolean(API_URL);
}

// Peta publik: pakai Apps Script kalau API_URL sudah diisi, kalau belum
// pakai /data/lokasi.json (mode lama, tanpa admin) supaya peta tetap jalan.
export async function ambilDaftarLokasi() {
  const sumber = apiSiap() ? `${API_URL}?action=list` : "/data/lokasi.json";
  const res = await fetch(sumber, apiSiap() ? { cache: "no-store" } : undefined);
  if (!res.ok) throw new Error("Gagal memuat data lokasi");
  const hasil = await res.json();
  const data = Array.isArray(hasil) ? hasil : hasil.data;
  if (!data) throw new Error("Format data lokasi tidak dikenali");
  return data;
}

export async function apiList() {
  const res = await fetch(`${API_URL}?action=list`, { cache: "no-store" });
  return res.json();
}

// Catatan: header text/plain supaya browser TIDAK melakukan CORS preflight
// (OPTIONS) — Apps Script Web App tidak menangani preflight. Isi body tetap
// JSON biasa, cukup di-parse manual lewat JSON.parse di Code.gs.
export async function apiPost(action, payload, password) {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action, password, ...payload })
  });
  return res.json();
}

export async function apiLogin(password) {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action: "login", password })
  });
  return res.json();
}
