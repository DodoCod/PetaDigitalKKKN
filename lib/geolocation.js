// Dipisah dari MiniMap.jsx supaya file ini TIDAK meng-import Leaflet.
// Kalau digabung, mengimpor useLokasiSaya dari halaman admin akan ikut
// menyeret modul Leaflet ke server bundle (Leaflet menyentuh `window` saat
// dimuat), dan bikin prerender Next.js gagal dengan "window is not defined".
export function useLokasiSaya() {
  return function gunakanLokasiSaya(onSukses, onGagal) {
    if (!navigator.geolocation) {
      onGagal("Perangkat/browser ini tidak mendukung fitur lokasi.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => onSukses(pos.coords.latitude, pos.coords.longitude),
      () => onGagal("Tidak dapat mengambil lokasi Anda. Pastikan izin lokasi diaktifkan.")
    );
  };
}
