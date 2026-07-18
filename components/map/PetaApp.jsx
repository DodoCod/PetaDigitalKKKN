"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import L from "leaflet";
import { Menu, X, Map as IkonMap, Navigation, LayoutGrid, Loader2 } from "lucide-react";
import { ambilDaftarLokasi } from "@/lib/api";
import { getKategoriConfig } from "@/lib/kategori";
import { useModal } from "@/components/ui/Modal";

const PUSAT_DESA = [-7.6653, 110.269];
const GOOGLE_SUBDOMAINS = ["mt0", "mt1", "mt2", "mt3"];
const BASEMAP_SUDAH_BERLABEL = new Set(["hybrid", "jalan"]);
const BASEMAP_LABEL = { satelit: "Satelit", hybrid: "Hybrid", jalan: "Peta Jalan" };

function buatGoogleLayer(lyrs) {
  return L.tileLayer(`https://{s}.google.com/vt/lyrs=${lyrs}&x={x}&y={y}&z={z}`, {
    maxZoom: 21,
    maxNativeZoom: 21,
    subdomains: GOOGLE_SUBDOMAINS,
    attribution: "Imagery &copy; Google"
  });
}

function buatIconMarker(kategori) {
  const cfg = getKategoriConfig(kategori);
  const svgIkon = renderToStaticMarkup(<cfg.ikon size={16} color="#fff" strokeWidth={2.4} />);
  return L.divIcon({
    className: "",
    html: `<div class="marker-pin" style="background:${cfg.warna};"><span class="marker-glyph">${svgIkon}</span></div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 34],
    popupAnchor: [0, -32]
  });
}

function perkiraanTinggiPopup(loc) {
  let tinggi = 118; // badge + judul + koordinat + tombol + padding
  if (loc.deskripsi) tinggi += 34;
  if (loc.foto) tinggi += 130;
  return tinggi;
}

function buatPopupHTML(loc) {
  const cfg = getKategoriConfig(loc.kategori);
  const svgBadge = renderToStaticMarkup(<cfg.ikon size={12} color={cfg.warna} strokeWidth={2.5} />);
  const svgFallback = renderToStaticMarkup(<cfg.ikon size={34} color={cfg.warna} strokeWidth={1.4} />);
  const fotoHTML = loc.foto
    ? `<img src="${loc.foto}" alt="${loc.nama}" class="block h-[130px] w-full object-cover"
         onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
       <div class="hidden h-[130px] w-full items-center justify-center bg-cream" style="color:${cfg.warna}">${svgFallback}</div>`
    : "";
  const deskripsiHTML = loc.deskripsi
    ? `<p class="mt-1.5 text-[13px] leading-relaxed text-ink/70">${loc.deskripsi}</p>`
    : "";

  return `
    <div>
      ${fotoHTML}
      <div class="px-4 py-3.5">
        <span class="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wide" style="color:${cfg.warna}">${svgBadge} ${loc.kategori}</span>
        <h3 class="mt-1 font-display text-[15px] font-semibold leading-snug text-forest-deep">${loc.nama}</h3>
        ${deskripsiHTML}
        <div class="mt-2 text-[11px] text-ink/45">${loc.lat.toFixed(5)}, ${loc.lng.toFixed(5)}</div>
        <a class="popup-gmaps-btn mt-2.5 block rounded-lg bg-forest px-3 py-2 text-center text-[12.5px] font-semibold text-white no-underline"
           href="https://www.google.com/maps?q=${loc.lat},${loc.lng}" target="_blank" rel="noopener noreferrer">
           Buka di Google Maps ↗
        </a>
      </div>
    </div>
  `;
}

export default function PetaApp() {
  const { alertModal } = useModal();

  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersLayerRef = useRef(null);
  const basemapLayersRef = useRef(null);
  const labelOverlayRef = useRef(null);
  const jalanLayerRef = useRef(null);
  const polygonRef = useRef(null);
  const maskRef = useRef(null);
  const lokasiSayaMarkerRef = useRef(null);
  const markerIndexRef = useRef(new Map()); // id -> { marker, data }

  const [loading, setLoading] = useState(true);
  const [errorMuat, setErrorMuat] = useState("");
  const [semuaLokasi, setSemuaLokasi] = useState([]);
  const [kategoriAktif, setKategoriAktif] = useState(null);

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [basemapAktif, setBasemapAktif] = useState("satelit");
  const [basemapPanelOpen, setBasemapPanelOpen] = useState(false);
  const [labelOverlayAktif, setLabelOverlayAktif] = useState(false);
  const [jalanVisible, setJalanVisible] = useState(true);
  const [batasVisible, setBatasVisible] = useState(true);
  const [locating, setLocating] = useState(false);

  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);

  const popupTerbukaRef = useRef(null);
  const sidebarOpenRef = useRef(sidebarOpen);
  useEffect(() => {
    sidebarOpenRef.current = sidebarOpen;
  }, [sidebarOpen]);

  // Fokus & zoom ke satu titik dalam SATU gerakan animasi saja — target pusat
  // peta sudah dihitung duluan supaya card popup-nya (yang terbuka di atas
  // marker) langsung mendarat di tengah, tanpa perlu "lompatan" koreksi kedua
  // sesudahnya (itu yang bikin kesannya naik dua kali).
  function fokusKeTitik(loc) {
    const map = mapRef.current;
    if (!map) return;
    const zoom = Math.max(map.getZoom(), 18);
    const tinggiPopup = perkiraanTinggiPopup(loc);
    const offsetY = tinggiPopup / 2 + 34; // 34 ~ jarak ujung popup ke anchor marker
    const sidebarLebar = sidebarOpenRef.current && window.innerWidth >= 640 ? 320 : 0;

    const titikPx = map.project([loc.lat, loc.lng], zoom);
    const pusatPx = L.point(titikPx.x - sidebarLebar / 2, titikPx.y - offsetY);
    const pusatBaru = map.unproject(pusatPx, zoom);
    map.flyTo(pusatBaru, zoom, { duration: 0.7 });
  }

  // Jaga supaya card popup yang lagi kebuka selalu di tengah area peta yang
  // terlihat (bukan ketiban sidebar di layar besar), dipanggil tiap popup
  // dibuka dan tiap peta selesai bergerak (mis. sesudah flyTo ke suatu titik).
  function pusatkanPopupTerbuka() {
    const map = mapRef.current;
    const popup = popupTerbukaRef.current;
    if (!map || !popup) return;
    const popupEl = popup.getElement ? popup.getElement() : popup._container;
    if (!popupEl) return;

    const mapRect = containerRef.current.getBoundingClientRect();
    const sidebarLebar = sidebarOpenRef.current && window.innerWidth >= 640 ? 320 : 0;
    const areaKiri = mapRect.left + sidebarLebar;
    const targetTengahX = (areaKiri + mapRect.right) / 2;
    const targetTengahY = (mapRect.top + mapRect.bottom) / 2;

    const popRect = popupEl.getBoundingClientRect();
    const popTengahX = popRect.left + popRect.width / 2;
    const popTengahY = popRect.top + popRect.height / 2;

    const dx = popTengahX - targetTengahX;
    const dy = popTengahY - targetTengahY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      map.panBy([dx, dy], { animate: true, duration: 0.35 });
    }
  }

  // ---------- Init peta (sekali saja) ----------
  useEffect(() => {
    if (window.innerWidth <= 768) setSidebarOpen(false);

    const map = L.map(containerRef.current, { zoomControl: false, attributionControl: true }).setView(
      PUSAT_DESA,
      17
    );
    mapRef.current = map;

    map.on("popupopen", (e) => {
      popupTerbukaRef.current = e.popup;
      // Tunggu 1 frame supaya ukuran popup sudah ke-render sebelum diukur.
      requestAnimationFrame(() => requestAnimationFrame(pusatkanPopupTerbuka));
    });
    map.on("popupclose", (e) => {
      if (popupTerbukaRef.current === e.popup) popupTerbukaRef.current = null;
    });
    map.on("moveend", () => {
      if (popupTerbukaRef.current) pusatkanPopupTerbuka();
    });

    const basemapLayers = {
      satelit: buatGoogleLayer("s"),
      hybrid: buatGoogleLayer("y"),
      jalan: buatGoogleLayer("m")
    };
    basemapLayersRef.current = basemapLayers;
    basemapLayers.satelit.addTo(map);

    const labelOverlay = L.tileLayer("https://{s}.google.com/vt/lyrs=h&x={x}&y={y}&z={z}", {
      maxZoom: 21,
      maxNativeZoom: 21,
      subdomains: GOOGLE_SUBDOMAINS,
      pane: "labelOverlayPane",
      attribution: "Imagery &copy; Google"
    });
    labelOverlayRef.current = labelOverlay;
    map.createPane("labelOverlayPane");
    map.getPane("labelOverlayPane").style.zIndex = 350;
    map.getPane("labelOverlayPane").style.pointerEvents = "none";
    labelOverlay.addTo(map);

    L.control.zoom({ position: "topright" }).addTo(map);
    L.control.scale({ position: "bottomleft", metric: true, imperial: false }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);

    async function muatSemua() {
      try {
        const [geojsonDusun, dataLokasi, geojsonJalan] = await Promise.all([
          fetch("/data/dusun.geojson").then((r) => r.json()),
          ambilDaftarLokasi(),
          fetch("/data/jalan.geojson").then((r) => r.json())
        ]);

        // ---- Polygon dusun + mask ----
        const feature = geojsonDusun.features[0];
        const ring = feature.geometry.coordinates[0].map((c) => [c[1], c[0]]);

        const polygon = L.polygon(ring, {
          color: "#2E7D32",
          weight: 3,
          fillColor: "#2E7D32",
          fillOpacity: 0.1
        }).addTo(map);
        polygon.on("mouseover", function () {
          this.setStyle({ color: "#66BB6A", weight: 4 });
        });
        polygon.on("mouseout", function () {
          this.setStyle({ color: "#2E7D32", weight: 3 });
        });
        polygon.on("click", function () {
          L.popup()
            .setLatLng(polygon.getBounds().getCenter())
            .setContent(
              `<div class="p-1"><h3 class="font-display font-semibold text-forest-deep">${
                feature.properties.nama || "Dusun Joho"
              }</h3><p class="text-sm text-ink/60">${dataLokasi.length} titik penting tercatat</p></div>`
            )
            .openOn(map);
        });
        polygonRef.current = polygon;

        const ringDunia = [
          [85, -180],
          [85, 180],
          [-85, 180],
          [-85, -180]
        ];
        const arahRing = (pts) => {
          let jumlah = 0;
          for (let i = 0; i < pts.length; i++) {
            const [lat1, lng1] = pts[i];
            const [lat2, lng2] = pts[(i + 1) % pts.length];
            jumlah += (lng2 - lng1) * (lat2 + lat1);
          }
          return jumlah;
        };
        let ringLubang = ring.slice();
        if (Math.sign(arahRing(ringDunia)) === Math.sign(arahRing(ringLubang))) ringLubang = ringLubang.reverse();

        const mask = L.polygon([ringDunia, ringLubang], {
          stroke: false,
          fillColor: "#12181a",
          fillOpacity: 0.6,
          interactive: false
        }).addTo(map);
        maskRef.current = mask;

        map.fitBounds(polygon.getBounds(), { padding: [40, 40] });

        // ---- Jalan ----
        const jalanLayer = L.geoJSON(geojsonJalan, {
          style: { color: "#FFB300", weight: 4, opacity: 0.95, lineCap: "round", lineJoin: "round" }
        });
        jalanLayer.addLayer(
          L.geoJSON(geojsonJalan, {
            style: { color: "#FFFFFF", weight: 1.4, opacity: 0.85, dashArray: "1 6", lineCap: "round" }
          })
        );
        jalanLayerRef.current = jalanLayer;
        jalanLayer.addTo(map);

        // ---- Marker titik penting ----
        dataLokasi.forEach((loc) => {
          const marker = L.marker([loc.lat, loc.lng], { icon: buatIconMarker(loc.kategori) });
          marker.bindPopup(buatPopupHTML(loc), { maxWidth: 280, closeButton: true, autoPan: false });
          marker.on("click", () => fokusKeTitik(loc));
          marker.addTo(markersLayerRef.current);
          markerIndexRef.current.set(loc.id || `${loc.lat},${loc.lng}`, { marker, data: loc });
        });

        setSemuaLokasi(dataLokasi);
        setLoading(false);
      } catch (err) {
        console.error(err);
        setErrorMuat("Gagal memuat data peta. Periksa koneksi atau file data.");
        setLoading(false);
      }
    }
    muatSemua();

    return () => {
      map.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- Tutup popup card kalau tap di luar card-nya ----------
  // Leaflet sendiri sudah menutup popup kalau kita klik area peta di luar
  // card, tapi tidak untuk tap di elemen React lain yang overlay di atas
  // peta (sidebar, tombol-tombol, dll) — makanya perlu listener terpisah ini.
  useEffect(() => {
    function handlePointerDown(e) {
      const popup = popupTerbukaRef.current;
      if (!popup) return;
      const popupEl = popup.getElement ? popup.getElement() : popup._container;
      if (popupEl && popupEl.contains(e.target)) return; // tap di dalam card, biarkan
      mapRef.current?.closePopup();
    }
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  // ---------- Sinkron: filter kategori ----------
  useEffect(() => {
    markerIndexRef.current.forEach(({ marker, data }) => {
      const tampil = !kategoriAktif || data.kategori === kategoriAktif;
      const layer = markersLayerRef.current;
      if (!layer) return;
      if (tampil) {
        if (!layer.hasLayer(marker)) marker.addTo(layer);
      } else if (layer.hasLayer(marker)) {
        layer.removeLayer(marker);
      }
    });
  }, [kategoriAktif, semuaLokasi]);

  // ---------- Sinkron: label overlay on/off tergantung basemap ----------
  useEffect(() => {
    const map = mapRef.current;
    const overlay = labelOverlayRef.current;
    if (!map || !overlay) return;
    const perlu = labelOverlayAktif && !BASEMAP_SUDAH_BERLABEL.has(basemapAktif);
    if (perlu && !map.hasLayer(overlay)) overlay.addTo(map);
    if (!perlu && map.hasLayer(overlay)) map.removeLayer(overlay);
  }, [labelOverlayAktif, basemapAktif]);

  // ---------- Sinkron: toggle jalan ----------
  useEffect(() => {
    const map = mapRef.current;
    const layer = jalanLayerRef.current;
    if (!map || !layer) return;
    if (jalanVisible && !map.hasLayer(layer)) layer.addTo(map);
    if (!jalanVisible && map.hasLayer(layer)) map.removeLayer(layer);
  }, [jalanVisible, loading]);

  // ---------- Sinkron: toggle batas dusun ----------
  useEffect(() => {
    const map = mapRef.current;
    const polygon = polygonRef.current;
    const mask = maskRef.current;
    if (!map || !polygon || !mask) return;
    if (batasVisible) {
      if (!map.hasLayer(polygon)) polygon.addTo(map);
      if (!map.hasLayer(mask)) mask.addTo(map);
    } else {
      if (map.hasLayer(polygon)) map.removeLayer(polygon);
      if (map.hasLayer(mask)) map.removeLayer(mask);
    }
  }, [batasVisible, loading]);

  function pilihBasemap(pilihan) {
    if (pilihan === basemapAktif) {
      setBasemapPanelOpen(false);
      return;
    }
    const map = mapRef.current;
    const layers = basemapLayersRef.current;
    map.removeLayer(layers[basemapAktif]);
    layers[pilihan].addTo(map);
    layers[pilihan].bringToBack();
    setBasemapAktif(pilihan);
    setBasemapPanelOpen(false);
  }

  function pindahSidebar() {
    setSidebarOpen((v) => !v);
    setTimeout(() => mapRef.current?.invalidateSize(), 400);
  }

  function pakaiLokasiSaya() {
    if (!navigator.geolocation) {
      alertModal("Perangkat/browser ini tidak mendukung fitur lokasi.", { title: "Lokasi tidak tersedia" });
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const map = mapRef.current;
        if (lokasiSayaMarkerRef.current) map.removeLayer(lokasiSayaMarkerRef.current);
        const m = L.circleMarker([latitude, longitude], {
          radius: 8,
          color: "#FFFFFF",
          weight: 2,
          fillColor: "#1E88E5",
          fillOpacity: 1
        })
          .addTo(map)
          .bindPopup("Lokasi Anda saat ini");
        lokasiSayaMarkerRef.current = m;
        map.flyTo([latitude, longitude], 18, { duration: 1 });
        m.openPopup();
        setLocating(false);
      },
      () => {
        alertModal("Tidak dapat mengambil lokasi Anda. Pastikan izin lokasi diaktifkan.", { title: "Gagal mengambil lokasi" });
        setLocating(false);
      }
    );
  }

  function pilihHasilPencarian(item) {
    if (kategoriAktif && kategoriAktif !== item.data.kategori) setKategoriAktif(null);
    fokusKeTitik(item.data);
    item.marker.openPopup();
    setSearchOpen(false);
    setQuery(item.data.nama);
  }

  const kategoriHitung = useMemo(() => {
    const hitung = {};
    semuaLokasi.forEach((l) => (hitung[l.kategori] = (hitung[l.kategori] || 0) + 1));
    return hitung;
  }, [semuaLokasi]);

  const kategoriUnik = useMemo(() => [...new Set(semuaLokasi.map((l) => l.kategori))].sort(), [semuaLokasi]);

  const hasilPencarian = useMemo(() => {
    const kata = query.trim().toLowerCase();
    if (!kata) return [];
    return [...markerIndexRef.current.values()].filter(
      ({ data }) => data.nama.toLowerCase().includes(kata) || data.kategori.toLowerCase().includes(kata)
    );
  }, [query, semuaLokasi]);

  return (
    <div className="relative h-screen w-screen overflow-hidden">
      <div ref={containerRef} className="absolute inset-0 z-0" />

      {loading && (
        <div className="absolute inset-0 z-[900] flex flex-col items-center justify-center gap-3 bg-cream">
          <div className="h-9 w-9 animate-spin rounded-full border-[3px] border-forest/25 border-t-forest" />
          <span className="text-sm font-medium text-ink/60">
            {errorMuat || "Memuat peta Dusun Joho..."}
          </span>
        </div>
      )}

      {/* Backdrop mobile: tap di luar sidebar untuk menutupnya (cuma di layar kecil,
          di layar besar sidebar jadi bagian tetap dari layout jadi tidak butuh ini). */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="absolute inset-0 z-[750] bg-forest-deep/30 sm:hidden"
          aria-hidden="true"
        />
      )}

      {/* ---------- SIDEBAR ---------- */}
      <aside
        className={[
          "absolute left-0 top-0 z-[800] flex h-full w-[320px] max-w-[85vw] flex-col gap-4 overflow-y-auto border-r border-line bg-white/95 p-5 shadow-strong backdrop-blur transition-transform duration-300",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        ].join(" ")}
      >
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-lg font-semibold leading-tight text-forest-deep">Peta Dusun Joho</h1>
            <p className="text-xs text-ink/50">{semuaLokasi.length} titik penting tercatat</p>
          </div>
          <button
            onClick={pindahSidebar}
            aria-label="Sembunyikan sidebar"
            className="flex h-8 w-8 items-center justify-center rounded-full text-ink/50 transition hover:bg-cream"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search */}
        <div className="relative search-box">
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSearchOpen(true);
            }}
            onFocus={() => query.trim() && setSearchOpen(true)}
            placeholder="Cari nama atau kategori..."
            className="w-full rounded-lg border border-line px-3.5 py-2.5 text-sm outline-none transition focus:border-forest"
          />
          {searchOpen && query.trim() && (
            <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-10 max-h-72 overflow-y-auto rounded-xl2 border border-line bg-white shadow-strong">
              {hasilPencarian.length === 0 ? (
                <div className="p-4 text-sm text-ink/50">Tidak ada lokasi yang cocok.</div>
              ) : (
                hasilPencarian.map((item) => {
                  const cfg = getKategoriConfig(item.data.kategori);
                  return (
                    <button
                      key={item.data.id || item.data.nama}
                      onClick={() => pilihHasilPencarian(item)}
                      className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition hover:bg-cream"
                    >
                      <span
                        className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-white"
                        style={{ background: cfg.warna }}
                      >
                        <cfg.ikon size={16} />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-ink">{item.data.nama}</div>
                        <div className="truncate text-xs text-ink/50">{item.data.kategori}</div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Kategori filter */}
        <div>
          <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-ink/40">Kategori</h2>
          <div className="flex flex-col gap-1">
            <ItemKategori
              label="Semua"
              jumlah={semuaLokasi.length}
              warna="#37474F"
              Ikon={LayoutGrid}
              aktif={kategoriAktif === null}
              onClick={() => setKategoriAktif(null)}
            />
            {Object.keys(kategoriHitung)
              .sort()
              .map((kategori) => {
                const cfg = getKategoriConfig(kategori);
                return (
                  <ItemKategori
                    key={kategori}
                    label={kategori}
                    jumlah={kategoriHitung[kategori]}
                    warna={cfg.warna}
                    Ikon={cfg.ikon}
                    aktif={kategoriAktif === kategori}
                    onClick={() => setKategoriAktif(kategori)}
                  />
                );
              })}
          </div>
        </div>

        {/* Layer toggles */}
        <div>
          <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-ink/40">Layer</h2>
          <div className="flex flex-col gap-2.5">
            <ToggleBaris label="Jalan Dusun" checked={jalanVisible} onChange={setJalanVisible} />
            <ToggleBaris label="Batas Dusun" checked={batasVisible} onChange={setBatasVisible} />
            <ToggleBaris
              label="Label Peta"
              checked={labelOverlayAktif}
              onChange={setLabelOverlayAktif}
              disabled={BASEMAP_SUDAH_BERLABEL.has(basemapAktif)}
            />
          </div>
        </div>

        {/* Legenda */}
        <div>
          <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-ink/40">Legenda</h2>
          <div className="flex flex-col gap-1.5">
            {kategoriUnik.map((kategori) => {
              const cfg = getKategoriConfig(kategori);
              return (
                <div key={kategori} className="flex items-center gap-2 text-sm text-ink/70">
                  <span
                    className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-white"
                    style={{ background: cfg.warna }}
                  >
                    <cfg.ikon size={12} />
                  </span>
                  {kategori}
                </div>
              );
            })}
          </div>
        </div>

        <a
          href="/admin"
          className="mt-auto text-center text-xs font-semibold text-ink/40 transition hover:text-forest"
        >
          Panel Admin →
        </a>
      </aside>

      {!sidebarOpen && (
        <button
          onClick={pindahSidebar}
          className="absolute left-4 top-4 z-[800] flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-strong transition hover:bg-cream"
          aria-label="Tampilkan sidebar"
        >
          <Menu className="h-5 w-5 text-ink/70" />
        </button>
      )}

      {/* ---------- Basemap switcher ---------- */}
      <div
        className={[
          "absolute bottom-10 z-[800] flex flex-col-reverse items-start gap-2 transition-[left] duration-300",
          sidebarOpen ? "left-4 sm:left-[336px]" : "left-4"
        ].join(" ")}
      >
        <button
          onClick={() => setBasemapPanelOpen((v) => !v)}
          className="flex items-center gap-2 rounded-full bg-white px-3.5 py-2 text-sm font-semibold text-ink/70 shadow-strong transition hover:text-forest-deep"
        >
          <IkonMap className="h-4 w-4" /> {BASEMAP_LABEL[basemapAktif]}
        </button>
        {basemapPanelOpen && (
          <div className="flex flex-col gap-1 rounded-xl2 border border-line bg-white p-2 shadow-strong">
            {Object.keys(BASEMAP_LABEL).map((key) => (
              <button
                key={key}
                onClick={() => pilihBasemap(key)}
                className={[
                  "rounded-lg px-3.5 py-2 text-left text-sm font-medium transition",
                  key === basemapAktif ? "bg-forest text-white" : "text-ink/70 hover:bg-cream"
                ].join(" ")}
              >
                {BASEMAP_LABEL[key]}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ---------- Locate me ---------- */}
      <button
        onClick={pakaiLokasiSaya}
        disabled={locating}
        className="absolute bottom-8 right-4 z-[800] flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-strong transition hover:bg-cream disabled:opacity-60"
        aria-label="Gunakan lokasi saya"
      >
        {locating ? (
          <Loader2 className="h-5 w-5 animate-spin text-forest" />
        ) : (
          <Navigation className="h-5 w-5 text-forest-deep" />
        )}
      </button>
    </div>
  );
}

function ItemKategori({ label, jumlah, warna, Ikon, aktif, onClick }) {
  return (
    <button
      onClick={onClick}
      className={[
        "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition",
        aktif ? "bg-forest/10 font-semibold text-forest-deep" : "text-ink/70 hover:bg-cream"
      ].join(" ")}
    >
      <span
        className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-white"
        style={{ background: warna }}
      >
        <Ikon size={12} />
      </span>
      <span className="flex-1 truncate">{label}</span>
      <span className="text-xs text-ink/40">{jumlah}</span>
    </button>
  );
}

function ToggleBaris({ label, checked, onChange, disabled }) {
  return (
    <label className={["flex items-center justify-between text-sm", disabled ? "opacity-40" : "text-ink/70"].join(" ")}>
      {label}
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-8 cursor-pointer accent-forest"
      />
    </label>
  );
}