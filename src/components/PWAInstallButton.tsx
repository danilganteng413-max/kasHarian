import { useState } from 'react';
import { Check, Copy, MonitorDown, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, isEmbeddedIframe, install } =
    usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState<boolean>(false);
  const [copiedUrl, setCopiedUrl] = useState<boolean>(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuideModal(true);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors border border-blue-200 cursor-pointer whitespace-nowrap shrink-0"
        title="Install KasKu Audit ke perangkat Anda"
      >
        <MonitorDown className="w-4 h-4" aria-hidden="true" />
        <span className="hidden sm:inline">Install App</span>
      </button>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
        >
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-50 rounded-lg text-blue-600 shrink-0">
                  <Smartphone className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3
                  id="pwa-install-guide-title"
                  className="text-base font-bold text-slate-900"
                >
                  Install KasKu Audit di Perangkat
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-2.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                <p>
                  Untuk menginstal aplikasi di <strong>iPhone / iPad</strong>:
                </p>
                <ol className="list-decimal pl-5 space-y-1.5">
                  <li>
                    Buka halaman aplikasi ini di <strong>Safari</strong>.
                  </li>
                  <li className="flex items-center gap-1.5 flex-wrap">
                    <span>Ketuk ikon</span>
                    <Share className="w-3.5 h-3.5 text-blue-600 inline" aria-hidden="true" />
                    <strong>Bagikan (Share)</strong> di bilah Safari.
                  </li>
                  <li>
                    Pilih <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>.
                  </li>
                </ol>
              </div>
            ) : (
              <div className="space-y-2.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                {isEmbeddedIframe ? (
                  <p>
                    Browser membatasi instalasi aplikasi saat berada di dalam frame pratinjau. Salin dan buka URL aplikasi di tab <strong>Chrome / Edge / Safari</strong> langsung, lalu klik <strong>Install App</strong> atau ikon install di bilah alamat browser.
                  </p>
                ) : (
                  <p>
                    Di <strong>Chrome / Edge</strong> (Android maupun Desktop), buka menu browser (⋮) lalu pilih <strong>Install KasKu Audit</strong> atau <strong>Tambahkan ke Layar Utama</strong>.
                  </p>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <code className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono-tabular text-slate-700 truncate">
                    {typeof window !== 'undefined' ? window.location.href : ''}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopyUrl()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {copiedUrl ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Salin URL</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
