import { Bluetooth, FileDown, ImageDown, Printer } from 'lucide-react';
import { formatNumberPlain, formatRupiah, ReceiptRecord } from '../types/receipt';

interface ThermalPreviewProps {
  receipt: ReceiptRecord;
  onPrintBluetooth: () => void;
  onPrintSystem: () => void;
  onDownloadImage: () => void;
  onDownloadPdf: () => void;
  printing?: boolean;
  exporting?: boolean;
  bluetoothConnected?: boolean;
}

export function ThermalPreview({
  receipt,
  onPrintBluetooth,
  onPrintSystem,
  onDownloadImage,
  onDownloadPdf,
  printing = false,
  exporting = false,
  bluetoothConnected = false,
}: ThermalPreviewProps) {
  const validItems = receipt.items.filter((i) => i.name.trim() || i.price > 0);
  const paperMaxWidth = receipt.paperWidth === '80mm' ? 'max-w-[380px]' : 'max-w-[310px]';

  return (
    <div className="flex flex-col items-center">
      {/* Quick Output Action Bar */}
      <div className="no-print w-full grid grid-cols-2 sm:grid-cols-4 gap-2 mb-5">
        <button
          type="button"
          onClick={onPrintBluetooth}
          disabled={printing}
          className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
        >
          <Bluetooth className="w-4 h-4 shrink-0" />
          <span>{printing ? 'Mencetak...' : bluetoothConnected ? 'Cetak BLE' : 'Bluetooth'}</span>
        </button>

        <button
          type="button"
          onClick={onPrintSystem}
          className="min-h-[44px] px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Printer className="w-4 h-4 shrink-0" />
          <span>Cetak</span>
        </button>

        <button
          type="button"
          onClick={onDownloadImage}
          disabled={exporting}
          className="min-h-[44px] px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
        >
          <ImageDown className="w-4 h-4 shrink-0" />
          <span>Gambar</span>
        </button>

        <button
          type="button"
          onClick={onDownloadPdf}
          disabled={exporting}
          className="min-h-[44px] px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
        >
          <FileDown className="w-4 h-4 shrink-0" />
          <span>PDF</span>
        </button>
      </div>

      {/* Thermal Paper Mockup */}
      <div className={`w-full ${paperMaxWidth} mx-auto print-only-receipt`}>
        <div className="no-print h-2.5 receipt-edge-top" aria-hidden="true" />
        <div className="bg-white px-5 py-6 shadow-sm border-x border-slate-200/80 text-slate-900 font-receipt text-[12px] leading-relaxed">
          {/* Store Header */}
          <div className="text-center pb-3 border-b-2 border-double border-slate-400">
            <p className="font-display font-bold text-base tracking-tight text-slate-950 break-words">
              {receipt.storeName.trim() || 'Nama Toko Anda'}
            </p>
            {receipt.storeAddress.trim() && (
              <p className="text-[11px] text-slate-600 mt-0.5 break-words">
                {receipt.storeAddress}
              </p>
            )}
            {receipt.storePhone.trim() && (
              <p className="text-[11px] text-slate-600">
                Telp: {receipt.storePhone}
              </p>
            )}
          </div>

          {/* Receipt Metadata */}
          <div className="py-2.5 border-b border-dashed border-slate-300 space-y-0.5 text-[11px]">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">No. Struk</span>
              <span className="font-medium text-slate-900">{receipt.receiptNumber}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Waktu</span>
              <span>{receipt.issuedAt}</span>
            </div>
            {receipt.cashierName.trim() && (
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Kasir</span>
                <span className="truncate">{receipt.cashierName}</span>
              </div>
            )}
            {receipt.customerName.trim() && (
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Pelanggan</span>
                <span className="truncate">{receipt.customerName}</span>
              </div>
            )}
            {receipt.customerAddress.trim() && (
              <div className="text-[11px] text-slate-600 pt-0.5 break-words">
                Alamat: {receipt.customerAddress}
              </div>
            )}
          </div>

          {/* Line Items */}
          <div className="py-3 border-b border-dashed border-slate-300 space-y-2.5">
            {validItems.length === 0 ? (
              <p className="text-center text-slate-400 py-3 text-[11px]">
                Tambahkan barang untuk melihat pratinjau struk
              </p>
            ) : (
              validItems.map((item) => {
                const rowTotal = Math.round(item.qty * item.price);
                return (
                  <div key={item.id}>
                    <div className="font-semibold text-slate-900 break-words">
                      {item.name.trim() || 'Barang'}
                    </div>
                    <div className="flex justify-between text-[11px] text-slate-700 tabular-nums">
                      <span>
                        {item.qty} {item.unit || 'pcs'} x {formatNumberPlain(item.price)}
                      </span>
                      <span className="font-medium text-slate-900">
                        {formatNumberPlain(rowTotal)}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="py-2.5 border-y-2 border-double border-slate-400 flex justify-between items-baseline tabular-nums">
            <span className="font-bold text-sm text-slate-950">TOTAL</span>
            <span className="font-bold text-base text-slate-950">
              {formatRupiah(receipt.total)}
            </span>
          </div>

          {/* Notes */}
          {receipt.notes.trim() && (
            <div className="pt-2 border-t border-dashed border-slate-300 text-[11px] text-slate-600 break-words">
              Catatan: {receipt.notes}
            </div>
          )}

          {/* Footer */}
          <div className="pt-4 mt-2 border-t border-dashed border-slate-300 text-center text-[11px] text-slate-600 break-words">
            {receipt.footerNote.trim() || 'Terima kasih telah berbelanja!'}
          </div>
        </div>
        <div className="no-print h-2.5 receipt-edge-bottom" aria-hidden="true" />
      </div>

      <p className="no-print mt-3 text-xs text-slate-500">
        Format kertas {receipt.paperWidth} · {receipt.paperWidth === '80mm' ? '48 kolom' : '32 kolom'}
      </p>
    </div>
  );
}
