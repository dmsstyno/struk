import { Bluetooth, CheckCircle2, FileDown, ImageDown, Plus, Printer, X } from 'lucide-react';
import { formatRupiah, ReceiptRecord } from '../types/receipt';

interface ReceiptCompletedModalProps {
  receipt: ReceiptRecord | null;
  onClose: () => void;
  onPrintBluetooth: (receipt: ReceiptRecord) => void;
  onPrintSystem: () => void;
  onDownloadImage: (receipt: ReceiptRecord) => void;
  onDownloadPdf: (receipt: ReceiptRecord) => void;
  printing: boolean;
  exporting: boolean;
  autoDownloadedNote: string | null;
}

export function ReceiptCompletedModal({
  receipt,
  onClose,
  onPrintBluetooth,
  onPrintSystem,
  onDownloadImage,
  onDownloadPdf,
  printing,
  exporting,
  autoDownloadedNote,
}: ReceiptCompletedModalProps) {
  if (!receipt) return null;

  return (
    <div className="no-print fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 font-display">
                Struk Berhasil Disimpan
              </h2>
              <p className="text-xs text-slate-500 font-mono">
                {receipt.receiptNumber} · {formatRupiah(receipt.total)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="min-h-[36px] min-w-[36px] rounded-lg text-slate-400 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {autoDownloadedNote && (
          <p className="mt-4 text-xs text-teal-800 bg-teal-50 border border-teal-200 rounded-xl px-3.5 py-2.5">
            {autoDownloadedNote}
          </p>
        )}

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onPrintBluetooth(receipt)}
            disabled={printing}
            className="min-h-[44px] px-3 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold flex items-center justify-center gap-2 hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
          >
            <Bluetooth className="w-4 h-4" />
            <span>{printing ? 'Mencetak...' : 'Cetak Bluetooth'}</span>
          </button>

          <button
            type="button"
            onClick={onPrintSystem}
            className="min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 text-slate-800 text-xs font-semibold flex items-center justify-center gap-2 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak Sistem</span>
          </button>

          <button
            type="button"
            onClick={() => onDownloadImage(receipt)}
            disabled={exporting}
            className="min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 text-slate-800 text-xs font-semibold flex items-center justify-center gap-2 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-60"
          >
            <ImageDown className="w-4 h-4" />
            <span>Unduh Gambar</span>
          </button>

          <button
            type="button"
            onClick={() => onDownloadPdf(receipt)}
            disabled={exporting}
            className="min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 text-slate-800 text-xs font-semibold flex items-center justify-center gap-2 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-60"
          >
            <FileDown className="w-4 h-4" />
            <span>Unduh PDF</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full min-h-[46px] rounded-xl bg-teal-700 text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-teal-800 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Buat Struk Baru</span>
        </button>
      </div>
    </div>
  );
}
