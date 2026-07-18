"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { apiList, apiLogin, apiPost, apiSiap } from "@/lib/api";
import { KATEGORI_CONFIG, getKategoriConfig } from "@/lib/kategori";
import { useToast } from "@/components/ui/Toast";
import { useModal } from "@/components/ui/Modal";
import PhotoField from "@/components/admin/PhotoField";
import { useLokasiSaya } from "@/lib/geolocation";
import { Lock, Navigation, Trees, LogOut, ArrowLeft } from "lucide-react";

const MiniMap = dynamic(() => import("@/components/admin/MiniMap"), { ssr: false });

const FORM_KOSONG = { nama: "", kategori: "", lat: null, lng: null, deskripsi: "", foto: "" };

export default function AdminPage() {
  const { showToast } = useToast();
  const { confirmModal, alertModal } = useModal();
  const gunakanLokasiSaya = useLokasiSaya();

  const [masuk, setMasuk] = useState(false);
  const [siapCekSesi, setSiapCekSesi] = useState(false);
  const [password, setPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");

  const [semuaTitik, setSemuaTitik] = useState([]);
  const [memuatDaftar, setMemuatDaftar] = useState(false);
  const [cari, setCari] = useState("");

  const [form, setForm] = useState(FORM_KOSONG);
  const [sedangEdit, setSedangEdit] = useState(null);
  const [kategoriBaru, setKategoriBaru] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);
  const [menghapusId, setMenghapusId] = useState(null);
  const [mencariLokasi, setMencariLokasi] = useState(false);

  useEffect(() => {
    if (sessionStorage.getItem("adminPassword")) setMasuk(true);
    setSiapCekSesi(true);
  }, []);

  useEffect(() => {
    if (masuk) muatDaftarTitik();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [masuk]);

  async function muatDaftarTitik() {
    if (!apiSiap()) return;
    setMemuatDaftar(true);
    try {
      const hasil = await apiList();
      if (!hasil.ok) throw new Error(hasil.error || "Gagal memuat data");
      setSemuaTitik(hasil.data || []);
    } catch (err) {
      showToast(`Gagal memuat data: ${err.message}`, { variant: "error" });
    } finally {
      setMemuatDaftar(false);
    }
  }

  async function cobaLogin(e) {
    e.preventDefault();
    if (!apiSiap()) {
      showToast("NEXT_PUBLIC_API_URL belum diisi. Lihat README.", { variant: "error" });
      return;
    }
    const pass = password.trim();
    if (!pass) return;
    setLoginLoading(true);
    setLoginError("");
    try {
      const hasil = await apiLogin(pass);
      if (hasil.ok) {
        sessionStorage.setItem("adminPassword", pass);
        setMasuk(true);
      } else {
        setLoginError("Password salah. Coba lagi.");
      }
    } catch {
      setLoginError("Gagal menghubungi server. Periksa koneksi / API_URL.");
    } finally {
      setLoginLoading(false);
    }
  }

  function keluar() {
    sessionStorage.removeItem("adminPassword");
    setMasuk(false);
  }

  function resetForm() {
    setSedangEdit(null);
    setForm(FORM_KOSONG);
    setKategoriBaru(false);
  }

  function mulaiEdit(titik) {
    setSedangEdit(titik.id);
    setKategoriBaru(false);
    setForm({
      nama: titik.nama,
      kategori: titik.kategori,
      lat: titik.lat,
      lng: titik.lng,
      deskripsi: titik.deskripsi || "",
      foto: titik.foto || ""
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submitForm(e) {
    e.preventDefault();
    if (!apiSiap()) {
      showToast("NEXT_PUBLIC_API_URL belum diisi. Lihat README.", { variant: "error" });
      return;
    }
    if (form.lat == null || form.lng == null || Number.isNaN(form.lat) || Number.isNaN(form.lng)) {
      showToast("Koordinat belum diisi. Klik peta atau gunakan lokasi GPS.", { variant: "error" });
      return;
    }
    if (!form.nama.trim() || !form.kategori.trim()) {
      showToast("Nama dan kategori wajib diisi.", { variant: "error" });
      return;
    }

    const password = sessionStorage.getItem("adminPassword") || "";
    const fotoAdalahDataUrl = form.foto.startsWith("data:");

    const payload = {
      nama: form.nama.trim(),
      kategori: form.kategori.trim(),
      lat: form.lat,
      lng: form.lng,
      deskripsi: form.deskripsi.trim(),
      fotoLama: !fotoAdalahDataUrl ? form.foto : "",
      gambarBase64: fotoAdalahDataUrl ? form.foto : undefined
    };

    setMenyimpan(true);
    try {
      const hasil = sedangEdit
        ? await apiPost("update", { id: sedangEdit, ...payload }, password)
        : await apiPost("create", payload, password);

      if (!hasil.ok) {
        showToast(hasil.error || "Gagal menyimpan titik.", { variant: "error" });
        return;
      }
      showToast(sedangEdit ? "Perubahan disimpan." : "Titik baru ditambahkan.");
      resetForm();
      muatDaftarTitik();
    } catch {
      showToast("Gagal menghubungi server.", { variant: "error" });
    } finally {
      setMenyimpan(false);
    }
  }

  async function hapusTitik(titik) {
    const yakin = await confirmModal(`Hapus titik "${titik.nama}"? Tindakan ini tidak bisa dibatalkan.`, {
      title: "Hapus titik?",
      confirmText: "Ya, hapus",
      danger: true
    });
    if (!yakin) return;

    const password = sessionStorage.getItem("adminPassword") || "";
    setMenghapusId(titik.id);
    try {
      const hasil = await apiPost("delete", { id: titik.id }, password);
      if (!hasil.ok) {
        showToast(hasil.error || "Gagal menghapus titik.", { variant: "error" });
        return;
      }
      showToast("Titik dihapus.");
      if (sedangEdit === titik.id) resetForm();
      muatDaftarTitik();
    } catch {
      showToast("Gagal menghubungi server.", { variant: "error" });
    } finally {
      setMenghapusId(null);
    }
  }

  function pakaiLokasiSaya() {
    setMencariLokasi(true);
    gunakanLokasiSaya(
      (lat, lng) => {
        setForm((f) => ({ ...f, lat, lng }));
        setMencariLokasi(false);
      },
      (pesan) => {
        alertModal(pesan, { title: "Lokasi tidak tersedia" });
        setMencariLokasi(false);
      }
    );
  }

  const kategoriUnik = useMemo(() => {
    const set = new Set([
      ...Object.keys(KATEGORI_CONFIG).filter((k) => k !== "default"),
      ...semuaTitik.map((t) => t.kategori)
    ]);
    return [...set].sort();
  }, [semuaTitik]);

  const daftarTampil = useMemo(() => {
    const kata = cari.trim().toLowerCase();
    if (!kata) return semuaTitik;
    return semuaTitik.filter(
      (t) => t.nama.toLowerCase().includes(kata) || t.kategori.toLowerCase().includes(kata)
    );
  }, [semuaTitik, cari]);

  if (!siapCekSesi) return null;

  if (!masuk) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-cream px-4">
        <form
          onSubmit={cobaLogin}
          className="w-full max-w-sm rounded-xl2 border border-line bg-white p-8 shadow-strong"
        >
          <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-full bg-forest/10 text-forest">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="font-display text-xl font-semibold text-forest-deep">Panel Admin</h1>
          <p className="mt-1 text-sm text-ink/60">Masuk untuk mengelola titik penting Dusun Joho.</p>

          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password admin"
            className="mt-6 w-full rounded-lg border border-line px-3.5 py-2.5 text-sm outline-none transition focus:border-forest"
            autoFocus
          />
          {loginError && <p className="mt-2 text-sm text-clay">{loginError}</p>}

          <button
            type="submit"
            disabled={loginLoading}
            className="mt-4 w-full rounded-lg bg-forest px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-forest-deep disabled:opacity-60"
          >
            {loginLoading ? "Memeriksa..." : "Masuk"}
          </button>

          <Link href="/" className="mt-5 block text-center text-sm font-semibold text-forest hover:underline">
            ← Lihat Peta
          </Link>
        </form>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-cream pb-16">
      <header className="flex items-center justify-between border-b border-line bg-white px-6 py-4">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-forest text-forest">
            <Trees className="h-5 w-5" />
          </span>
          <div>
            <h1 className="font-display text-lg font-semibold leading-none text-forest-deep">Panel Admin</h1>
            <p className="mt-1 text-xs text-ink/50">Peta Dusun Joho — kelola titik penting</p>
          </div>
        </div>
        <button
          onClick={keluar}
          title="Keluar"
          aria-label="Keluar"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-ink/70 transition hover:border-clay hover:text-clay"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </header>

      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-6 py-8 lg:grid-cols-[1fr_1fr]">
        {/* ---------- FORM ---------- */}
        <section className="rounded-xl2 border border-line bg-white p-6 shadow-soft">
          <h2 className="font-display text-lg font-semibold text-forest-deep">
            {sedangEdit ? `Edit: ${form.nama}` : "Tambah Titik Baru"}
          </h2>

          <form onSubmit={submitForm} className="mt-5 flex flex-col gap-5">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-ink">Nama Lokasi</label>
              <input
                value={form.nama}
                onChange={(e) => setForm((f) => ({ ...f, nama: e.target.value }))}
                placeholder="Contoh: Ketua RT 05"
                required
                className="w-full rounded-lg border border-line px-3.5 py-2.5 text-sm outline-none transition focus:border-forest"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-ink">Kategori</label>
              {kategoriBaru ? (
                <div className="flex gap-2">
                  <input
                    value={form.kategori}
                    onChange={(e) => setForm((f) => ({ ...f, kategori: e.target.value }))}
                    placeholder="Nama kategori baru"
                    required
                    autoFocus
                    className="flex-1 rounded-lg border border-line px-3.5 py-2.5 text-sm outline-none transition focus:border-forest"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setKategoriBaru(false);
                      setForm((f) => ({ ...f, kategori: "" }));
                    }}
                    className="whitespace-nowrap rounded-lg border border-line px-3 text-xs font-semibold text-ink/60 transition hover:bg-cream"
                  >
                    Pilih dari daftar
                  </button>
                </div>
              ) : (
                <select
                  value={form.kategori}
                  onChange={(e) => {
                    if (e.target.value === "__baru__") {
                      setKategoriBaru(true);
                      setForm((f) => ({ ...f, kategori: "" }));
                    } else {
                      setForm((f) => ({ ...f, kategori: e.target.value }));
                    }
                  }}
                  required
                  className="w-full rounded-lg border border-line bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-forest"
                >
                  <option value="" disabled>
                    Pilih kategori
                  </option>
                  {kategoriUnik.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                  <option value="__baru__">+ Tambah kategori baru...</option>
                </select>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-ink">Koordinat</label>
              <MiniMap lat={form.lat} lng={form.lng} onPick={(lat, lng) => setForm((f) => ({ ...f, lat, lng }))} />
              <button
                type="button"
                onClick={pakaiLokasiSaya}
                disabled={mencariLokasi}
                className="mt-2.5 flex items-center gap-2 rounded-lg border border-line bg-white px-3.5 py-2 text-sm font-semibold text-ink/70 transition hover:border-forest hover:text-forest-deep disabled:cursor-not-allowed disabled:opacity-60"
              >
                {mencariLokasi ? (
                  <>
                    <Spinner /> Mencari lokasi...
                  </>
                ) : (
                  <>
                    <Navigation className="h-4 w-4" /> Gunakan Lokasi Saya
                  </>
                )}
              </button>
              <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                <input
                  type="number"
                  step="any"
                  value={form.lat ?? ""}
                  onChange={(e) => setForm((f) => ({ ...f, lat: parseFloat(e.target.value) }))}
                  placeholder="Latitude"
                  className="w-full rounded-lg border border-line px-3.5 py-2.5 text-sm outline-none transition focus:border-forest"
                />
                <input
                  type="number"
                  step="any"
                  value={form.lng ?? ""}
                  onChange={(e) => setForm((f) => ({ ...f, lng: parseFloat(e.target.value) }))}
                  placeholder="Longitude"
                  className="w-full rounded-lg border border-line px-3.5 py-2.5 text-sm outline-none transition focus:border-forest"
                />
              </div>
              {form.lat != null && form.lng != null && !Number.isNaN(form.lat) && (
                <a
                  href={`https://www.google.com/maps?q=${form.lat},${form.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-block text-sm font-semibold text-forest hover:underline"
                >
                  Buka di Google Maps ↗
                </a>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-ink">Deskripsi</label>
              <textarea
                value={form.deskripsi}
                onChange={(e) => setForm((f) => ({ ...f, deskripsi: e.target.value }))}
                placeholder="Deskripsi singkat titik ini"
                rows={3}
                className="w-full resize-y rounded-lg border border-line px-3.5 py-2.5 text-sm outline-none transition focus:border-forest"
              />
            </div>

            <PhotoField value={form.foto} onChange={(foto) => setForm((f) => ({ ...f, foto }))} />

            <div className="flex gap-2.5 pt-1">
              <button
                type="submit"
                disabled={menyimpan}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-forest px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-forest-deep disabled:cursor-not-allowed disabled:opacity-60"
              >
                {menyimpan && <Spinner light />}
                {menyimpan ? "Menyimpan..." : sedangEdit ? "Simpan Perubahan" : "Simpan Titik"}
              </button>
              {sedangEdit && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-ink/70 transition hover:bg-cream"
                >
                  Batal
                </button>
              )}
            </div>
          </form>
        </section>

        {/* ---------- DAFTAR TITIK ---------- */}
        <section className="h-fit rounded-xl2 border border-line bg-white p-6 shadow-soft">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <h2 className="font-display text-lg font-semibold text-forest-deep">Titik Tersimpan</h2>
              <span className="rounded-full bg-forest/10 px-2.5 py-0.5 text-xs font-bold text-forest-deep">
                {semuaTitik.length}
              </span>
            </div>
            <Link
              href="/"
              className="flex items-center gap-1.5 text-sm font-semibold text-forest hover:underline"
            >
              <ArrowLeft className="h-4 w-4" /> Lihat Peta
            </Link>
          </div>

          <input
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari nama atau kategori..."
            className="mt-4 w-full rounded-lg border border-line px-3.5 py-2.5 text-sm outline-none transition focus:border-forest"
          />

          <div className="mt-4 flex max-h-[640px] flex-col gap-2.5 overflow-y-auto">
            {memuatDaftar && <p className="py-6 text-center text-sm text-ink/50">Memuat data...</p>}
            {!memuatDaftar && daftarTampil.length === 0 && (
              <p className="py-6 text-center text-sm text-ink/50">Belum ada titik. Tambahkan lewat form di kiri.</p>
            )}
            {daftarTampil.map((t) => {
              const cfg = getKategoriConfig(t.kategori);
              return (
                <div
                  key={t.id}
                  className="flex items-center gap-3 rounded-xl2 border border-line p-2.5"
                >
                  {t.foto ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={t.foto}
                      alt={t.nama}
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                        e.currentTarget.nextSibling.style.display = "flex";
                      }}
                      className="h-[52px] w-[52px] flex-shrink-0 rounded-lg object-cover"
                    />
                  ) : null}
                  <div
                    className="flex h-[52px] w-[52px] flex-shrink-0 items-center justify-center rounded-lg bg-cream"
                    style={{ display: t.foto ? "none" : "flex", color: cfg.warna }}
                  >
                    <cfg.ikon size={20} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-ink">{t.nama}</div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold" style={{ color: cfg.warna }}>
                      <cfg.ikon size={12} /> {t.kategori}
                    </span>
                  </div>
                  <div className="flex flex-shrink-0 gap-1.5">
                    <button
                      onClick={() => mulaiEdit(t)}
                      disabled={menghapusId === t.id}
                      className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-ink/70 transition hover:border-forest hover:text-forest-deep disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => hapusTitik(t)}
                      disabled={menghapusId === t.id}
                      className="flex items-center gap-1.5 rounded-lg bg-clay-light px-3 py-1.5 text-xs font-semibold text-clay transition hover:bg-clay hover:text-white disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      {menghapusId === t.id && <Spinner small clay />}
                      {menghapusId === t.id ? "Menghapus..." : "Hapus"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}

function Spinner({ light, small, clay }) {
  const ukuran = small ? "h-3 w-3" : "h-4 w-4";
  const warna = light
    ? "border-white/30 border-t-white"
    : clay
    ? "border-clay/25 border-t-clay"
    : "border-forest/25 border-t-forest";
  return <span className={`inline-block ${ukuran} flex-shrink-0 animate-spin rounded-full border-2 ${warna}`} />;
}