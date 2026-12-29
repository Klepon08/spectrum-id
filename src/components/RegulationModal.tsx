import { BookOpen, Info, ShieldAlert, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { LICENSE_TYPE_META } from "../data/spectrumBands";
import type { LicenseType } from "../types/spectrum";

export interface RegulationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const LICENSE_ORDER: readonly LicenseType[] = [
  "izin-pita",
  "isr",
  "izin-kelas",
];

export function RegulationModal({ isOpen, onClose }: RegulationModalProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-3 backdrop-blur-[2px] sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="regulation-modal-title"
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-xl"
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cat-cellular-border bg-cat-cellular-soft text-cat-cellular"
              aria-hidden="true"
            >
              <BookOpen className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="regulation-modal-title"
                className="text-sm font-semibold text-ink sm:text-base"
              >
                Referensi Regulasi &amp; Ruang Lingkup
              </h2>
              <p className="rf-num text-[11px] text-ink-muted">
                spectrum-id · TASFRI 2026
              </p>
            </div>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Tutup modal referensi regulasi"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-ink-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cat-cellular"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="space-y-5 overflow-y-auto px-5 py-4 text-xs leading-relaxed sm:text-sm">
          {/* Primary References */}
          <section aria-labelledby="reg-primary-heading" className="space-y-2">
            <div className="flex items-center gap-1.5 text-ink">
              <Info className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              <h3
                id="reg-primary-heading"
                className="text-xs font-semibold tracking-wider uppercase"
              >
                Referensi Utama
              </h3>
            </div>
            <ul className="space-y-2 rounded-lg border border-border bg-canvas/70 p-3.5 text-xs leading-relaxed text-ink-muted sm:text-sm">
              <li>
                <span className="font-semibold text-ink">
                  Permenkomdigi Nomor 8 Tahun 2026
                </span>{" "}
                tentang Tabel Alokasi Spektrum Frekuensi Radio Indonesia (
                <span className="font-medium text-ink">TASFRI 2026</span>), yang
                mengacu pada{" "}
                <span className="font-medium text-ink">
                  ITU Radio Regulations edisi 2024
                </span>
                .
              </li>
              <li>
                <span className="font-semibold text-ink">
                  Rilis Resmi Kementerian Komdigi 2026
                </span>{" "}
                mengenai 5 pita utama seluler 5G Indonesia (
                <span className="rf-num text-ink">n28</span> 700 MHz,{" "}
                <span className="rf-num text-ink">n3</span> 1.800 MHz,{" "}
                <span className="rf-num text-ink">n1</span> 2.100 MHz,{" "}
                <span className="rf-num text-ink">n40</span> 2.300 MHz,{" "}
                <span className="rf-num text-ink">n41</span> 2.600 MHz) serta
                ketentuan pemanfaatan pita{" "}
                <span className="font-medium text-ink">Izin Kelas</span> (
                <span className="rf-num text-ink">920–923 MHz</span>,{" "}
                <span className="rf-num text-ink">2,4 GHz</span>,{" "}
                <span className="rf-num text-ink">5 GHz / 5,8 GHz</span>, dan{" "}
                <span className="rf-num text-ink">6 GHz</span>).
              </li>
            </ul>
          </section>

          {/* 3 License Schemes */}
          <section aria-labelledby="reg-license-heading" className="space-y-2">
            <h3
              id="reg-license-heading"
              className="text-xs font-semibold tracking-wider text-ink uppercase"
            >
              Ringkasan 3 Skema Izin Spektrum
            </h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {LICENSE_ORDER.map((licenseId) => {
                const meta = LICENSE_TYPE_META[licenseId];
                return (
                  <div
                    key={licenseId}
                    className="rounded-lg border border-border bg-canvas/50 p-3"
                  >
                    <p className="text-xs font-semibold text-ink">
                      {meta.shortLabel}
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium text-ink-muted">
                      {meta.label}
                    </p>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-ink-muted">
                      {meta.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Scope & Disclaimer */}
          <section
            aria-labelledby="reg-disclaimer-heading"
            className="flex items-start gap-2.5 rounded-lg border border-cat-broadcast-border bg-cat-broadcast-soft/50 p-3.5"
          >
            <ShieldAlert
              className="mt-0.5 h-4 w-4 shrink-0 text-cat-broadcast"
              aria-hidden="true"
            />
            <div className="space-y-1 text-xs leading-relaxed text-ink">
              <h3 id="reg-disclaimer-heading" className="font-semibold">
                Catatan Ruang Lingkup &amp; Disclaimer
              </h3>
              <p className="text-ink-muted">
                <span className="font-medium text-ink">spectrum-id</span> adalah
                alat bantu edukatif dan referensi cepat untuk mahasiswa,
                pembelajar telekomunikasi, maupun praktisi RF (mencakup 23 pita
                utama terkurasi). Perhitungan propagasi menggunakan model ideal
                ruang bebas (<span className="rf-num text-ink">FSPL</span>)
                tanpa memperhitungkan redaman hujan, halangan bangunan, gain
                antena, maupun interferensi lingkungan.
              </p>
              <p className="text-ink-muted">
                Untuk keperluan pengajuan izin, alokasi kanal rinci, atau
                sertifikasi perangkat resmi, selalu rujuk dokumen resmi dan
                ketentuan terbaru dari{" "}
                <span className="font-medium text-ink">
                  Kementerian Komdigi Republik Indonesia
                </span>
                .
              </p>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-border bg-canvas/50 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela referensi regulasi"
            className="cursor-pointer rounded-lg bg-ink px-4 py-2 text-xs font-medium text-surface transition-colors hover:bg-ink/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cat-cellular sm:text-sm"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
