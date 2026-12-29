import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { LICENSE_TYPE_META, SPECTRUM_BANDS } from '../data/spectrumBands';
import type { LicenseType, VerificationStatus } from '../types/spectrum';
import { VerificationBadge } from './ui/Badge';
import { Button } from './ui/Button';

export interface RegulationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const LICENSE_ORDER: readonly LicenseType[] = [
  'izin-pita',
  'isr',
  'izin-kelas',
];

const PROVENANCE_ITEMS: readonly {
  status: VerificationStatus;
  description: string;
}[] = [
  {
    status: 'VERIFIED',
    description:
      'Terkonfirmasi langsung pada dokumen resmi regulator (TASFRI / rilis Komdigi) atau lembar spesifikasi pabrikan.',
  },
  {
    status: 'PARTIALLY_VERIFIED',
    description:
      'Rujukan utama tersedia, namun sebagian detail teknis atau angka alokasi spesifik belum diverifikasi dari SK primer.',
  },
  {
    status: 'UNVERIFIED',
    description:
      'Catatan belum memiliki konfirmasi sumber primer dan ditampilkan secara transparan tanpa nilai spekulatif.',
  },
  {
    status: 'HISTORICAL',
    description:
      'Data entitas lama atau alokasi pra-konsolidasi yang disimpan untuk konteks riwayat korporasi.',
  },
];

export function RegulationModal({ isOpen, onClose }: RegulationModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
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
    document.body.style.overflow = 'hidden';

    const focusTimer = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }

      if (event.key !== 'Tab' || !dialogRef.current) {
        return;
      }

      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusable.length === 0) {
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.cancelAnimationFrame(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="regulation-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3 sm:p-4 dark:bg-black/65 no-print"
          onClick={onClose}
        >
          <motion.div
            key="regulation-modal-dialog"
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="regulation-modal-title"
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(event) => event.stopPropagation()}
            className="surface-elevated flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4 sm:px-6">
              <div className="min-w-0">
                <h2
                  id="regulation-modal-title"
                  className="text-base font-semibold tracking-tight text-ink sm:text-lg"
                >
                  Referensi Regulasi &amp; Ruang Lingkup
                </h2>
                <p className="rf-num mt-0.5 text-xs text-ink-muted">
                  spectrum-id: TASFRI 2026
                </p>
              </div>

              <button
                ref={closeButtonRef}
                type="button"
                onClick={onClose}
                aria-label="Tutup modal referensi regulasi"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border-strong bg-surface text-ink transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:h-9 sm:w-9"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-6 overflow-y-auto px-5 py-5 text-xs leading-relaxed sm:px-6 sm:text-sm">
              <section
                aria-labelledby="reg-primary-heading"
                className="space-y-2"
              >
                <h3
                  id="reg-primary-heading"
                  className="text-xs font-semibold text-ink"
                >
                  Referensi Utama
                </h3>
                <ul className="list-disc space-y-2 pl-4 text-xs leading-relaxed text-ink-muted sm:text-sm">
                  <li>
                    <span className="font-semibold text-ink">
                      Permenkomdigi Nomor 8 Tahun 2026
                    </span>{' '}
                    tentang Tabel Alokasi Spektrum Frekuensi Radio Indonesia (
                    <span className="font-medium text-ink">TASFRI 2026</span>),
                    yang mengacu pada{' '}
                    <span className="font-medium text-ink">
                      ITU Radio Regulations edisi 2024
                    </span>
                    .
                  </li>
                  <li>
                    <span className="font-semibold text-ink">
                      Rilis Resmi Kementerian Komdigi 2026
                    </span>{' '}
                    mengenai 5 pita utama seluler 5G Indonesia (
                    <span className="rf-num text-ink">n28</span> 700 MHz,{' '}
                    <span className="rf-num text-ink">n3</span> 1.800 MHz,{' '}
                    <span className="rf-num text-ink">n1</span> 2.100 MHz,{' '}
                    <span className="rf-num text-ink">n40</span> 2.300 MHz,{' '}
                    <span className="rf-num text-ink">n41</span> 2.600 MHz)
                    serta ketentuan pemanfaatan pita{' '}
                    <span className="font-medium text-ink">Izin Kelas</span> (
                    <span className="rf-num text-ink">920-923 MHz</span>,{' '}
                    <span className="rf-num text-ink">2,4 GHz</span>,{' '}
                    <span className="rf-num text-ink">5 GHz / 5,8 GHz</span>,
                    dan <span className="rf-num text-ink">6 GHz</span>).
                  </li>
                </ul>
              </section>

              <section
                aria-labelledby="reg-license-heading"
                className="space-y-2"
              >
                <h3
                  id="reg-license-heading"
                  className="text-xs font-semibold text-ink"
                >
                  Ringkasan 3 Skema Izin Spektrum
                </h3>
                <div className="grid grid-cols-1 divide-y divide-border border-y border-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                  {LICENSE_ORDER.map((licenseId) => {
                    const meta = LICENSE_TYPE_META[licenseId];
                    return (
                      <div
                        key={licenseId}
                        className="py-3 sm:px-3.5 sm:first:pl-0 sm:last:pr-0"
                      >
                        <p className="text-xs font-semibold text-ink">
                          {meta.shortLabel}
                        </p>
                        <p className="mt-0.5 text-[11px] font-medium text-ink-muted">
                          {meta.label}
                        </p>
                        <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                          {meta.description}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section
                aria-labelledby="reg-attribution-heading"
                className="space-y-2 border-t border-border pt-4"
              >
                <h3
                  id="reg-attribution-heading"
                  className="text-xs font-semibold text-ink"
                >
                  Atribusi Data Geospasial &amp; Cuaca
                </h3>
                <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-ink-muted sm:text-sm">
                  <li>
                    <span className="font-semibold text-ink">
                      OpenStreetMap
                    </span>{' '}
                    (
                    <a
                      href="https://www.openstreetmap.org/copyright"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-accent underline underline-offset-2 hover:text-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      © OpenStreetMap contributors
                    </a>
                    ) sebagai sumber tile peta interaktif pada Link Planner,
                    tersedia di bawah lisensi terbuka ODbL tanpa API key.
                  </li>
                  <li>
                    <span className="font-semibold text-ink">Open-Meteo</span> (
                    <a
                      href="https://open-meteo.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-accent underline underline-offset-2 hover:text-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      open-meteo.com
                    </a>
                    ) untuk layanan Geocoding Indonesia, Elevation API (profil
                    kontur tanah), dan Weather API (curah hujan, suhu, dan
                    kelembapan titik tengah). Saat jaringan tidak tersedia atau
                    timeout, aplikasi beralih otomatis ke{' '}
                    <span className="font-medium text-ink">
                      Mode Offline / Manual
                    </span>
                    .
                  </li>
                </ul>
              </section>

              <section
                aria-labelledby="reg-provenance-heading"
                className="space-y-2 border-t border-border pt-4"
              >
                <h3
                  id="reg-provenance-heading"
                  className="text-xs font-semibold text-ink"
                >
                  Kebijakan Status Verifikasi Sumber (GTRID-Lite)
                </h3>
                <div className="divide-y divide-border border-y border-border">
                  {PROVENANCE_ITEMS.map((item) => (
                    <div
                      key={item.status}
                      className="flex flex-col gap-1.5 py-2.5 sm:flex-row sm:items-center sm:gap-3"
                    >
                      <div className="sm:w-44 sm:shrink-0">
                        <VerificationBadge status={item.status} />
                      </div>
                      <p className="text-xs leading-relaxed text-ink-muted">
                        {item.description}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              <section
                aria-labelledby="reg-disclaimer-heading"
                className="space-y-1.5 border-t border-border pt-4 text-xs leading-relaxed"
              >
                <h3
                  id="reg-disclaimer-heading"
                  className="text-xs font-semibold text-status-warning-ink"
                >
                  Ruang Lingkup &amp; Disclaimer
                </h3>
                <p className="text-ink-muted">
                  <span className="font-medium text-ink">spectrum-id</span>{' '}
                  adalah alat bantu edukatif dan referensi cepat untuk
                  mahasiswa, pembelajar telekomunikasi, maupun praktisi RF (
                  {SPECTRUM_BANDS.length} pita utama terkurasi saat ini).
                  Tampilan pratinjau dan mode Pembanding memakai model ideal
                  ruang bebas (<span className="rf-num text-ink">FSPL</span>),
                  sedangkan Link Planner menambahkan estimasi kelengkungan bumi
                  (<span className="rf-num text-ink">k = 4/3</span>), Zona
                  Fresnel ke-1, aproksimasi difraksi ITU-R P.526, serta model
                  redaman hujan tropis.
                </p>
                <p className="text-ink-muted">
                  Untuk pengajuan izin, alokasi kanal rinci, atau sertifikasi
                  perangkat resmi, selalu rujuk dokumen resmi{' '}
                  <span className="font-medium text-ink">
                    Kementerian Komdigi Republik Indonesia
                  </span>
                  .
                </p>
              </section>
            </div>

            <div className="flex justify-end border-t border-border bg-surface-subtle px-5 py-3 sm:px-6">
              <Button
                variant="primary"
                size="sm"
                onClick={onClose}
                aria-label="Tutup jendela referensi regulasi"
              >
                Tutup
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
