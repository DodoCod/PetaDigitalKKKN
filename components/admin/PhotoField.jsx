"use client";

import { useRef, useState } from "react";
import { Maximize2, Camera, Upload, X } from "lucide-react";
import { kompresGambar } from "@/lib/image";
import { useToast } from "@/components/ui/Toast";
import { Modal } from "@/components/ui/Modal";

/**
 * value: string URL foto saat ini (atau "")
 * onChange(dataUrlBaru | "" ) dipanggil tiap kali foto berubah/dihapus
 */
export default function PhotoField({ value, onChange }) {
  const [gagalMuat, setGagalMuat] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const inputKamera = useRef(null);
  const inputFile = useRef(null);
  const { showToast } = useToast();

  const adaFoto = Boolean(value) && !gagalMuat;

  async function prosesFile(file) {
    if (!file) return;
    try {
      const dataUrl = await kompresGambar(file, 1280, 0.8);
      setGagalMuat(false);
      onChange(dataUrl);
    } catch {
      showToast("Gagal memproses foto.", { variant: "error" });
    }
  }

  function hapusFoto() {
    onChange("");
    setGagalMuat(false);
    if (inputKamera.current) inputKamera.current.value = "";
    if (inputFile.current) inputFile.current.value = "";
  }

  return (
    <div>
      <label className="mb-1.5 block text-sm font-semibold text-ink">
        Foto <span className="font-normal text-ink/50">(opsional)</span>
      </label>

      {!adaFoto ? (
        <>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => inputKamera.current?.click()}
              className="flex flex-col items-center justify-center gap-2.5 rounded-xl2 border border-dashed border-line bg-white px-3 py-6 text-ink/70 transition hover:border-forest hover:bg-forest/5 hover:text-forest-deep"
            >
              <Camera className="h-6 w-6" />
              <span className="text-[13px] font-semibold">Foto Kamera</span>
            </button>
            <button
              type="button"
              onClick={() => inputFile.current?.click()}
              className="flex flex-col items-center justify-center gap-2.5 rounded-xl2 border border-dashed border-line bg-white px-3 py-6 text-ink/70 transition hover:border-forest hover:bg-forest/5 hover:text-forest-deep"
            >
              <Upload className="h-6 w-6" />
              <span className="text-[13px] font-semibold">Pilih File</span>
            </button>
          </div>
          <p className="mt-2 text-[11.5px] text-ink/45">
            JPG atau PNG, otomatis dikompres sebelum diupload
          </p>
        </>
      ) : (
        <div className="relative">
          <img
            src={value}
            alt="Pratinjau foto"
            onError={() => {
              setGagalMuat(true);
              showToast("Foto gagal dimuat (link mungkin sudah tidak valid). Silakan upload ulang.", {
                variant: "error"
              });
            }}
            onClick={() => setLightboxOpen(true)}
            className="max-h-56 w-full cursor-zoom-in rounded-xl2 border border-line object-cover"
          />
          <button
            type="button"
            onClick={hapusFoto}
            title="Hapus foto"
            aria-label="Hapus foto"
            className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-forest-deep/60 text-white transition hover:bg-clay"
          >
            <X className="h-4 w-4" />
          </button>
          <span className="pointer-events-none absolute bottom-2 left-2 flex items-center gap-1.5 rounded-full bg-forest-deep/55 px-2.5 py-1 text-[11px] font-semibold text-white">
            <Maximize2 className="h-3.5 w-3.5" /> Lihat penuh
          </span>
        </div>
      )}

      <input
        ref={inputKamera}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => prosesFile(e.target.files?.[0])}
      />
      <input
        ref={inputFile}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => prosesFile(e.target.files?.[0])}
      />

      <Modal open={lightboxOpen} onClose={() => setLightboxOpen(false)} className="max-h-full max-w-full">
        <img src={value} alt="Pratinjau foto penuh" className="max-h-[85vh] max-w-full rounded-xl2 shadow-strong" />
        <button
          type="button"
          onClick={() => setLightboxOpen(false)}
          aria-label="Tutup pratinjau"
          className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
        >
          <X className="h-5 w-5" />
        </button>
      </Modal>
    </div>
  );
}