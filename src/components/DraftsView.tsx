import { ArrowRight, FileText, Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatRupiah, ReceiptRecord } from '../types/receipt';

interface DraftsViewProps {
  drafts: ReceiptRecord[];
  activeDraftId: string;
  onResumeDraft: (draft: ReceiptRecord) => void;
  onDeleteDraft: (id: string) => void;
  onStartNewDraft: () => void;
}

export function DraftsView({
  drafts,
  activeDraftId,
  onResumeDraft,
  onDeleteDraft,
  onStartNewDraft,
}: DraftsViewProps) {
  const [queryText, setQueryText] = useState('');

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return drafts;
    return drafts.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.customerName.toLowerCase().includes(q) ||
        d.receiptNumber.toLowerCase().includes(q) ||
        d.items.some((i) => i.name.toLowerCase().includes(q))
    );
  }, [drafts, queryText]);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 font-display tracking-tight">
            Draf Tersimpan
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Struk yang belum selesai tersimpan otomatis agar bisa dilanjutkan kapan saja.
          </p>
        </div>

        <button
          type="button"
          onClick={onStartNewDraft}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Buat Draf Baru</span>
        </button>
      </div>

      {/* Search */}
      {drafts.length > 0 && (
        <div className="relative mb-5">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Cari nama draf, pelanggan, nomor struk, atau nama barang..."
            className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
          />
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-4">
            <FileText className="w-6 h-6" />
          </div>
          <h2 className="text-base font-bold text-slate-900 font-display">
            {drafts.length === 0 ? 'Belum ada draf tersimpan' : 'Draf tidak ditemukan'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
            {drafts.length === 0
              ? 'Saat Anda mengisi struk, datanya otomatis tersimpan di sini sehingga Anda bebas berpindah tanpa takut hilang.'
              : 'Coba gunakan kata kunci pencarian yang berbeda.'}
          </p>
          {drafts.length === 0 && (
            <button
              type="button"
              onClick={onStartNewDraft}
              className="mt-5 min-h-[44px] px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 transition-colors cursor-pointer"
            >
              Mulai Buat Struk
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden">
          {filtered.map((draft) => {
            const itemCount = draft.items.filter((i) => i.name.trim() || i.price > 0).length;
            const isActive = draft.id === activeDraftId;
            const updatedStr = new Date(draft.updatedAtMs).toLocaleString('id-ID', {
              day: '2-digit',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            });
            const heading =
              draft.title.trim() ||
              draft.customerName.trim() ||
              `Struk ${draft.receiptNumber}`;

            return (
              <div
                key={draft.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900 truncate font-display">
                      {heading}
                    </h3>
                    {isActive && (
                      <span className="text-xs font-semibold text-teal-700">
                        · Sedang dibuka
                      </span>
                    )}
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
                    <span className="font-mono">{draft.receiptNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span>{itemCount} barang</span>
                    <span aria-hidden="true">·</span>
                    <span>Diubah {updatedStr}</span>
                  </div>

                  {itemCount > 0 && (
                    <p className="mt-1.5 text-xs text-slate-600 truncate">
                      {draft.items
                        .filter((i) => i.name.trim())
                        .slice(0, 3)
                        .map((i) => `${i.name} (${i.qty})`)
                        .join(', ')}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <div className="text-left sm:text-right mr-2">
                    <span className="block text-[11px] text-slate-500">Total Sementara</span>
                    <span className="text-sm font-bold font-mono text-slate-900 tabular-nums">
                      {formatRupiah(draft.total)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onResumeDraft(draft)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-700 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Lanjutkan</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteDraft(draft.id)}
                    aria-label="Hapus draf"
                    className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
