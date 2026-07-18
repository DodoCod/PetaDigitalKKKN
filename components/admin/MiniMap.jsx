"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";

const PUSAT_DESA = [-7.6653, 110.269];
const GOOGLE_SUBDOMAINS = ["mt0", "mt1", "mt2", "mt3"];

export default function MiniMap({ lat, lng, onPick }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);

  useEffect(() => {
    const map = L.map(containerRef.current, { zoomControl: true }).setView(
      lat && lng ? [lat, lng] : PUSAT_DESA,
      17
    );
    // Catatan: sengaja pakai citra satelit POLOS ("lyrs=s"), BUKAN "hybrid"
    // ("lyrs=y"). Layer hybrid menampilkan ikon bisnis/POI (mis. "Tanjid
    // Cell", ikon gembok, dsb) yang digambar langsung oleh Google ke dalam
    // gambar tile-nya — itu bukan marker dari aplikasi kita dan tidak bisa
    // diubah gayanya. Untuk peta kecil pemilih koordinat, citra polos lebih
    // jelas karena tidak ada ikon asing yang membingungkan.
    L.tileLayer("https://{s}.google.com/vt/lyrs=s&x={x}&y={y}&z={z}", {
      maxZoom: 21,
      maxNativeZoom: 21,
      subdomains: GOOGLE_SUBDOMAINS,
      attribution: "Imagery &copy; Google"
    }).addTo(map);

    // Sengaja TIDAK pakai ikon default Leaflet (L.marker tanpa opsi `icon`).
    // Path gambar ikon default Leaflet (marker-icon.png dkk) rusak kalau
    // di-bundle lewat Next.js/webpack, sehingga pin tidak pernah muncul di
    // peta. Gambar pin sendiri lewat divIcon supaya tidak bergantung ke
    // asset itu sama sekali, sekalian samakan warnanya dengan tema.
    const pinIcon = L.divIcon({
      className: "",
      html: `
        <div style="width:30px;height:30px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);
                    background:#1B4D3E;border:2px solid #fff;box-shadow:0 3px 10px rgba(15,46,36,.35);
                    display:flex;align-items:center;justify-content:center;">
          <span style="transform:rotate(45deg);width:9px;height:9px;background:#fff;border-radius:50%;"></span>
        </div>
      `,
      iconSize: [30, 30],
      iconAnchor: [15, 30]
    });

    const marker = L.marker(lat && lng ? [lat, lng] : PUSAT_DESA, { draggable: true, icon: pinIcon }).addTo(map);
    marker.on("dragend", () => {
      const p = marker.getLatLng();
      onPick(p.lat, p.lng);
    });
    map.on("click", (e) => {
      marker.setLatLng(e.latlng);
      onPick(e.latlng.lat, e.latlng.lng);
    });

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sinkron kalau lat/lng berubah dari luar (input manual, GPS, pilih dari daftar)
  useEffect(() => {
    if (!mapRef.current || !markerRef.current || !lat || !lng) return;
    markerRef.current.setLatLng([lat, lng]);
    mapRef.current.flyTo([lat, lng], 19, { duration: 0.8 });
  }, [lat, lng]);

  return <div ref={containerRef} className="h-56 w-full overflow-hidden rounded-xl2 border border-line" />;
}