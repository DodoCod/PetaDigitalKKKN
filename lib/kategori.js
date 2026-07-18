import { Landmark, Users, Home, Building2, Wheat, Backpack, UtensilsCrossed, MapPin } from "lucide-react";

// KATEGORI_CONFIG — dipakai bersama oleh peta publik dan panel admin,
// supaya warna & ikon kategori selalu konsisten di kedua tempat.
// `ikon` adalah komponen React dari lucide-react (bukan emoji lagi).
export const KATEGORI_CONFIG = {
  "Kepala Wilayah": { warna: "#C08A2E", ikon: Landmark },
  "Ketua RW": { warna: "#3E8E5A", ikon: Users },
  "Ketua RT": { warna: "#B5482A", ikon: Home },
  Masjid: { warna: "#1B4D3E", ikon: Building2 },
  Mushola: { warna: "#2F7A8C", ikon: Building2 },
  "Mitra Tani": { warna: "#6B8E23", ikon: Wheat },
  PAUD: { warna: "#C08A2E", ikon: Backpack },
  Kuliner: { warna: "#B5482A", ikon: UtensilsCrossed },
  default: { warna: "#5B6B5E", ikon: MapPin }
};

export function getKategoriConfig(kategori) {
  return KATEGORI_CONFIG[kategori] || KATEGORI_CONFIG.default;
}