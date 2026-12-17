import { Copy, FileDown, History, ImageDown, Printer, Search, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatRupiah, ReceiptRecord } from '../types/receipt';
import { ThermalPreview } from './ThermalPreview';

interface HistoryViewProps {
  history: ReceiptRecord[];
  onDuplicateToDraft: (receipt: ReceiptRecord) => void;
  onDeleteHistory: (id: string) => void;
  onPrintBluetooth: (receipt: ReceiptRecord) => void;
  onPrintSystem: () => void;
  onDownloadImage: (receipt: ReceiptRecord) => void;
  onDownloadPdf: (receipt: ReceiptRecord) => void;
  printing: boolean;
  exporting: boolean;
  bluetoothConnected: boolean;
  onGoToComposer: () => void;
}

export function HistoryView({
  history,
  onDuplicateToDraft,
  onDeleteHistory,
  onPrintBluetooth,
  onPrintSystem,
  onDownloadImage,
  onDownloadPdf,
  printing,
  exporting,
  bluetoothConnected,
  onGoToComposer,
}: HistoryViewProps) {
  const [searchText, setSearchText] = useState('');
  const [selectedReceipt, setSelectedReceipt] = useState<ReceiptRecord | null>(null);

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return history.filter((item) => {
      if (!q) return true;
      return (
        item.receiptNumber.toLowerCase().includes(q) ||
        item.customerName.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.items.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [history, searchText]);

  const totalRevenue = useMemo(
    () => filtered.reduce((sum, r) => sum + r.total, 0),
    [filtered]
  );

  const averageTicket = filtered.length > 0 ? Math.round(totalRevenue / filtered.length) : 0;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-12">
      <div className="no-print mb-6">
        <h1 className="text-xl md:text-2xl font-bold text-slate-900 font-display tracking-tight">
          Riwayat Transaksi
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Semua struk yang telah selesai tersimpan untuk dicetak ulang atau diunduh kembali.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="no-print grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <span className="text-xs font-medium text-slate-500">Jumlah Transaksi</span>
          <div className="mt-1 text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {filtered.length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <span className="text-xs font-medium text-slate-500">Total Omzet</span>
          <div className="mt-1 text-2xl font-bold font-mono text-teal-700 tabular-nums">
            {formatRupiah(totalRevenue)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <span className="text-xs font-medium text-slate-500">Rata-rata Struk</span>
          <div className="mt-1 text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {formatRupiah(averageTicket)}
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="no-print mb-5">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Cari nomor struk, pelanggan, atau nama barang..."
            className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
          />
        </div>
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="no-print bg-white border border-slate-200 rounded-2xl p-8 sm:p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-4">
            <History className="w-6 h-6" />
          </div>
          <h2 className="text-base font-bold text-slate-900 font-display">
            {history.length === 0 ? 'Belum ada transaksi tersimpan' : 'Transaksi tidak ditemukan'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
            {history.length === 0
              ? 'Setelah Anda menekan Selesaikan & Simpan Struk, riwayat transaksi akan tercatat rapi di sini.'
              : 'Ubah filter pembayaran atau kata kunci pencarian Anda.'}
          </p>
          {history.length === 0 && (
            <button
              type="button"
              onClick={onGoToComposer}
              className="mt-5 min-h-[44px] px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 transition-colors cursor-pointer"
            >
              Buat Struk Pertama
            </button>
          )}
        </div>
      ) : (
        <div className="no-print bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden">
          {filtered.map((rec) => {
            const itemCount = rec.items.filter((i) => i.name.trim() || i.price > 0).length;
            return (
              <div
                key={rec.id}
                className="p-4 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-slate-50/70 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setSelectedReceipt(rec)}
                  className="text-left min-w-0 flex-1 cursor-pointer"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="font-mono text-sm font-bold text-slate-900">
                        {rec.receiptNumber}
                      </span>
                      {rec.customerName.trim() && (
                        <>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="text-sm font-medium text-slate-800 truncate">
                            {rec.customerName}
                          </span>
                        </>
                      )}
                    </div>
                    <span className="sm:hidden text-sm font-bold font-mono text-teal-700 tabular-nums shrink-0">
                      {formatRupiah(rec.total)}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
                    <span>{rec.issuedAt}</span>
                    <span aria-hidden="true">·</span>
                    <span>{itemCount} barang</span>
                  </div>
                </button>

                <div className="flex items-center justify-end gap-2 shrink-0">
                  <span className="hidden sm:inline text-base font-bold font-mono text-slate-900 tabular-nums mr-2">
                    {formatRupiah(rec.total)}
                  </span>

                  <button
                    type="button"
                    onClick={() => onDownloadImage(rec)}
                    disabled={exporting}
                    title="Unduh Gambar PNG"
                    className="min-h-[42px] min-w-[42px] rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ImageDown className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onDownloadPdf(rec)}
                    disabled={exporting}
                    title="Unduh PDF"
                    className="min-h-[42px] min-w-[42px] rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <FileDown className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onPrintBluetooth(rec)}
                    disabled={printing}
                    title="Cetak Bluetooth"
                    className="flex-1 sm:flex-none min-h-[42px] px-3.5 rounded-xl bg-slate-900 text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Cetak</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedReceipt(rec)}
                    className="flex-1 sm:flex-none min-h-[42px] px-3.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    Detail
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Receipt Inspection Modal */}
      {selectedReceipt && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-lg bg-slate-100 rounded-2xl border border-slate-200 shadow-xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
            <div className="no-print bg-white px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 font-display">
                  Detail Struk {selectedReceipt.receiptNumber}
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedReceipt.issuedAt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReceipt(null)}
                aria-label="Tutup"
                className="min-h-[40px] min-w-[40px] rounded-xl text-slate-500 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1">
              <ThermalPreview
                receipt={selectedReceipt}
                onPrintBluetooth={() => onPrintBluetooth(selectedReceipt)}
                onPrintSystem={onPrintSystem}
                onDownloadImage={() => onDownloadImage(selectedReceipt)}
                onDownloadPdf={() => onDownloadPdf(selectedReceipt)}
                printing={printing}
                exporting={exporting}
                bluetoothConnected={bluetoothConnected}
              />
            </div>

            <div className="no-print bg-white px-5 py-3.5 border-t border-slate-200 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  onDeleteHistory(selectedReceipt.id);
                  setSelectedReceipt(null);
                }}
                className="min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Hapus</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onDuplicateToDraft(selectedReceipt);
                  setSelectedReceipt(null);
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-teal-800 transition-colors cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                <span>Duplikat ke Draf Baru</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
