import {
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  FolderPlus,
  Minus,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CatalogProduct,
  createSafeId,
  FIELD_LIMITS,
  formatIssuedAt,
  formatRupiah,
  PaperWidth,
  ReceiptItem,
  ReceiptRecord,
} from '../types/receipt';
import { ThermalPreview } from './ThermalPreview';

interface ReceiptComposerProps {
  receipt: ReceiptRecord;
  products: CatalogProduct[];
  lastSavedAt: number;
  onUpdate: (updater: (prev: ReceiptRecord) => ReceiptRecord) => void;
  onSaveDraftAndNew: () => void;
  onFinalize: () => Promise<void>;
  onOpenCatalog: () => void;
  onQuickSaveProduct: (input: {
    name: string;
    price: number;
    unit: string;
    category: string;
  }) => Promise<void>;
  onSeedSamples: () => Promise<void>;
  onPrintBluetooth: (receipt: ReceiptRecord) => void;
  onPrintSystem: () => void;
  onDownloadImage: (receipt: ReceiptRecord) => void;
  onDownloadPdf: (receipt: ReceiptRecord) => void;
  printing: boolean;
  exporting: boolean;
  bluetoothConnected: boolean;
  cloudUserEmail?: string | null;
  onSignIn?: () => void;
}

const UNIT_OPTIONS = ['pcs', 'porsi', 'kg', 'gr', 'pack', 'dus', 'btl', 'lsn'];

export function ReceiptComposer({
  receipt,
  products,
  lastSavedAt,
  onUpdate,
  onSaveDraftAndNew,
  onFinalize,
  onOpenCatalog,
  onQuickSaveProduct,
  onSeedSamples,
  onPrintBluetooth,
  onPrintSystem,
  onDownloadImage,
  onDownloadPdf,
  printing,
  exporting,
  bluetoothConnected,
  cloudUserEmail,
  onSignIn,
}: ReceiptComposerProps) {
  const [showMobilePreview, setShowMobilePreview] = useState(false);
  const [showExtraMeta, setShowExtraMeta] = useState(false);
  const [savingFinal, setSavingFinal] = useState(false);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogCategory, setCatalogCategory] = useState('Semua');

  // Quick manual/new item state
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [quickName, setQuickName] = useState('');
  const [quickPrice, setQuickPrice] = useState('');
  const [quickQty, setQuickQty] = useState('1');
  const [quickUnit, setQuickUnit] = useState('pcs');
  const [saveToCatalog, setSaveToCatalog] = useState(true);
  const [savingQuick, setSavingQuick] = useState(false);

  // Expand inline editor only when user explicitly taps Edit on a selected item
  const [editingItemId, setEditingItemId] = useState<string | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.category.trim()) set.add(p.category.trim());
    });
    return ['Semua', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'id'))];
  }, [products]);

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (catalogCategory !== 'Semua' && p.category.trim() !== catalogCategory) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [catalogCategory, catalogSearch, products]);

  const selectedItems = useMemo(
    () => receipt.items.filter((i) => i.name.trim().length > 0 || i.price > 0),
    [receipt.items]
  );

  const savedTimeText = new Date(lastSavedAt).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const handleItemChange = (itemId: string, patch: Partial<ReceiptItem>) => {
    onUpdate((prev) => ({
      ...prev,
      items: prev.items
        .filter((item) => item.id === itemId || item.name.trim() || item.price > 0)
        .map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
    }));
  };

  const handleRemoveItem = (itemId: string) => {
    if (editingItemId === itemId) {
      setEditingItemId(null);
    }
    onUpdate((prev) => ({
      ...prev,
      items: prev.items.filter((i) => i.id !== itemId),
    }));
  };

  const handleStepItemQty = (itemId: string, delta: number) => {
    onUpdate((prev) => {
      const target = prev.items.find((i) => i.id === itemId);
      if (!target) return prev;
      const nextQty = Number(target.qty) + delta;
      if (nextQty <= 0) {
        return {
          ...prev,
          items: prev.items.filter((i) => i.id !== itemId),
        };
      }
      return {
        ...prev,
        items: prev.items.map((i) => (i.id === itemId ? { ...i, qty: nextQty } : i)),
      };
    });
  };

  const handleAddCatalogProduct = (product: CatalogProduct) => {
    onUpdate((prev) => {
      const cleanItems = prev.items.filter((i) => i.name.trim() || i.price > 0);
      const existingIndex = cleanItems.findIndex(
        (i) =>
          i.name.trim().toLowerCase() === product.name.trim().toLowerCase() &&
          i.price === product.price
      );

      if (existingIndex >= 0) {
        return {
          ...prev,
          items: cleanItems.map((item, idx) =>
            idx === existingIndex ? { ...item, qty: item.qty + 1 } : item
          ),
        };
      }

      if (cleanItems.length >= FIELD_LIMITS.maxItems) return prev;
      return {
        ...prev,
        items: [
          ...cleanItems,
          {
            id: createSafeId('itm'),
            name: product.name,
            qty: 1,
            price: product.price,
            unit: product.unit || 'pcs',
          },
        ],
      };
    });
  };

  const handleStepCatalogProduct = (product: CatalogProduct, delta: number) => {
    onUpdate((prev) => {
      const cleanItems = prev.items.filter((i) => i.name.trim() || i.price > 0);
      const existingIndex = cleanItems.findIndex(
        (i) =>
          i.name.trim().toLowerCase() === product.name.trim().toLowerCase() &&
          i.price === product.price
      );

      if (existingIndex < 0) {
        if (delta <= 0 || cleanItems.length >= FIELD_LIMITS.maxItems) return prev;
        return {
          ...prev,
          items: [
            ...cleanItems,
            {
              id: createSafeId('itm'),
              name: product.name,
              qty: delta,
              price: product.price,
              unit: product.unit || 'pcs',
            },
          ],
        };
      }

      const nextQty = cleanItems[existingIndex].qty + delta;
      if (nextQty <= 0) {
        return {
          ...prev,
          items: cleanItems.filter((_, idx) => idx !== existingIndex),
        };
      }

      return {
        ...prev,
        items: cleanItems.map((item, idx) =>
          idx === existingIndex ? { ...item, qty: nextQty } : item
        ),
      };
    });
  };

  const handleQuickAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = quickName.trim();
    if (!trimmedName) return;

    const parsedPrice = Math.max(0, Number(quickPrice) || 0);
    const parsedQty = Math.max(1, Number(quickQty) || 1);

    setSavingQuick(true);
    try {
      if (saveToCatalog) {
        const alreadyInCatalog = products.some(
          (p) =>
            p.name.trim().toLowerCase() === trimmedName.toLowerCase() &&
            p.price === parsedPrice
        );
        if (!alreadyInCatalog) {
          await onQuickSaveProduct({
            name: trimmedName,
            price: parsedPrice,
            unit: quickUnit,
            category: '',
          });
        }
      }

      onUpdate((prev) => {
        const cleanItems = prev.items.filter((i) => i.name.trim() || i.price > 0);
        if (cleanItems.length >= FIELD_LIMITS.maxItems) return prev;
        return {
          ...prev,
          items: [
            ...cleanItems,
            {
              id: createSafeId('itm'),
              name: trimmedName,
              qty: parsedQty,
              price: parsedPrice,
              unit: quickUnit,
            },
          ],
        };
      });

      setQuickName('');
      setQuickPrice('');
      setQuickQty('1');
      setQuickUnit('pcs');
      setShowQuickAdd(false);
    } finally {
      setSavingQuick(false);
    }
  };

  const handleFinalizeClick = async () => {
    setSavingFinal(true);
    try {
      await onFinalize();
    } finally {
      setSavingFinal(false);
    }
  };

  const getProductQtyInCart = (product: CatalogProduct): number => {
    const match = selectedItems.find(
      (i) =>
        i.name.trim().toLowerCase() === product.name.trim().toLowerCase() &&
        i.price === product.price
    );
    return match ? match.qty : 0;
  };

  return (
    <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-4 md:py-7 pb-20 md:pb-10">
      {/* Top Workspace Meta & Quick Actions */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4 md:mb-6">
        <div>
          <h1 className="text-lg sm:text-2xl font-bold text-slate-900 font-display tracking-tight">
            Buat Struk Belanja
          </h1>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
            <span className="font-mono">{receipt.receiptNumber}</span>
            <span aria-hidden="true">·</span>
            <span>Draf tersimpan {savedTimeText}</span>
            <span aria-hidden="true">·</span>
            {cloudUserEmail ? (
              <span className="text-teal-700 font-medium">Cloud aktif</span>
            ) : onSignIn ? (
              <button
                type="button"
                onClick={onSignIn}
                className="text-teal-700 font-semibold hover:underline cursor-pointer"
              >
                Masuk Google (Simpan ke Firebase)
              </button>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowMobilePreview(true)}
            className="lg:hidden min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800 flex items-center justify-center gap-1.5 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Eye className="w-4 h-4 text-teal-700" />
            <span>Lihat Struk</span>
          </button>

          <button
            type="button"
            onClick={onSaveDraftAndNew}
            className="min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-semibold text-slate-800 flex items-center justify-center gap-1.5 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <FolderPlus className="w-4 h-4 text-teal-700" />
            <span>Simpan Draf & Baru</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* Left Column: Clean Mobile-First Receipt Builder */}
        <div className="no-print lg:col-span-7 space-y-4 sm:space-y-5">
          {/* Card 1: Customer Name & Address First */}
          <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6">
            <div className="flex items-center justify-between gap-3 mb-3.5">
              <h2 className="text-sm font-bold text-slate-900 font-display">
                Data Pelanggan
              </h2>
              <button
                type="button"
                onClick={() => setShowExtraMeta((v) => !v)}
                className="min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Opsi Tambahan</span>
                {showExtraMeta ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Nama Pelanggan
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.customerName}
                  value={receipt.customerName}
                  onChange={(e) => onUpdate((p) => ({ ...p, customerName: e.target.value }))}
                  placeholder="Masukkan nama pembeli"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Alamat Pelanggan
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.customerAddress}
                  value={receipt.customerAddress}
                  onChange={(e) => onUpdate((p) => ({ ...p, customerAddress: e.target.value }))}
                  placeholder="Masukkan alamat pengiriman / pembeli"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>

            {showExtraMeta && (
              <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Nama Draf / Meja
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.title}
                    value={receipt.title}
                    onChange={(e) => onUpdate((p) => ({ ...p, title: e.target.value }))}
                    placeholder="Contoh: Meja 3"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Nama Kasir
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.cashierName}
                    value={receipt.cashierName}
                    onChange={(e) => onUpdate((p) => ({ ...p, cashierName: e.target.value }))}
                    placeholder="Kasir 1"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Waktu Struk
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.issuedAt}
                      value={receipt.issuedAt}
                      onChange={(e) => onUpdate((p) => ({ ...p, issuedAt: e.target.value }))}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono text-slate-900 focus:bg-white focus:border-teal-600 focus:outline-none"
                    />
                    <button
                      type="button"
                      title="Perbarui ke waktu sekarang"
                      onClick={() => onUpdate((p) => ({ ...p, issuedAt: formatIssuedAt() }))}
                      className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Lebar Kertas Thermal
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['58mm', '80mm'] as PaperWidth[]).map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => onUpdate((prev) => ({ ...prev, paperWidth: w }))}
                        className={`min-h-[44px] px-3 py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                          receipt.paperWidth === w
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Card 2: Fast Tap-to-Add Product Picker */}
          <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
              <div>
                <h2 className="text-sm font-bold text-slate-900 font-display">
                  Pilih Barang
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {products.length > 0
                    ? 'Ketuk barang untuk langsung masuk ke struk'
                    : 'Tambahkan barang jualan atau muat contoh dulu'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowQuickAdd((v) => !v)}
                  className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    showQuickAdd
                      ? 'bg-slate-900 text-white'
                      : 'bg-teal-700 text-white hover:bg-teal-800'
                  }`}
                >
                  {showQuickAdd ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  <span>{showQuickAdd ? 'Tutup' : 'Barang Lain'}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenCatalog}
                  className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Package className="w-4 h-4 text-teal-700" />
                  <span>Kelola</span>
                </button>
              </div>
            </div>

            {/* Optional Quick Inline Form for Custom / New Item */}
            {showQuickAdd && (
              <form
                onSubmit={handleQuickAddSubmit}
                className="mb-4 p-3.5 sm:p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-6">
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Nama Barang
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.itemName}
                      value={quickName}
                      onChange={(e) => setQuickName(e.target.value)}
                      placeholder="Contoh: Es Teh Manis"
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Harga Satuan
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-400">
                        Rp
                      </span>
                      <input
                        type="number"
                        min={0}
                        step={500}
                        value={quickPrice}
                        onChange={(e) => setQuickPrice(e.target.value)}
                        placeholder="0"
                        className="w-full min-h-[42px] pl-8 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-sm font-mono font-semibold text-slate-900 focus:border-teal-600 focus:outline-none tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:col-span-2 gap-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Jml
                      </label>
                      <input
                        type="number"
                        min={1}
                        step="any"
                        value={quickQty}
                        onChange={(e) => setQuickQty(e.target.value)}
                        className="w-full min-h-[42px] px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-sm font-mono font-semibold text-center text-slate-900 focus:border-teal-600 focus:outline-none tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Satuan
                      </label>
                      <select
                        value={quickUnit}
                        onChange={(e) => setQuickUnit(e.target.value)}
                        className="w-full min-h-[42px] px-2 py-2 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-700 focus:border-teal-600 focus:outline-none"
                      >
                        {UNIT_OPTIONS.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none min-h-[36px]">
                    <input
                      type="checkbox"
                      checked={saveToCatalog}
                      onChange={(e) => setSaveToCatalog(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                    />
                    <span>Simpan juga ke Daftar Barang untuk nanti</span>
                  </label>

                  <button
                    type="submit"
                    disabled={savingQuick || !quickName.trim()}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {savingQuick ? 'Menambahkan...' : 'Masukkan ke Struk'}
                  </button>
                </div>
              </form>
            )}

            {/* Catalog Picker List */}
            {products.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-3">
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Belum ada daftar barang. Muat contoh barang supaya langsung bisa pilih dengan sekali ketuk, atau tambah barang baru.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onSeedSamples}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Muat 6 Contoh Barang</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowQuickAdd(true)}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4 text-teal-700" />
                    <span>Tambah Barang Baru</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder="Cari barang..."
                    className="w-full min-h-[44px] pl-10 pr-10 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-teal-600 focus:outline-none"
                  />
                  {catalogSearch && (
                    <button
                      type="button"
                      onClick={() => setCatalogSearch('')}
                      aria-label="Hapus pencarian"
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] rounded-lg text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {categories.length > 1 && (
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCatalogCategory(cat)}
                        className={`min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          catalogCategory === cat
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[310px] overflow-y-auto pr-0.5">
                  {filteredCatalog.map((product) => {
                    const inCartQty = getProductQtyInCart(product);
                    return (
                      <div
                        key={product.id}
                        className={`min-h-[60px] rounded-xl border flex items-center justify-between gap-2 transition-colors ${
                          inCartQty > 0
                            ? 'bg-teal-50/80 border-teal-600'
                            : 'bg-slate-50 hover:bg-slate-100 border-slate-200'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleAddCatalogProduct(product)}
                          className="flex-1 min-w-0 px-3.5 py-2.5 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-teal-600 rounded-l-xl"
                        >
                          <div className="text-sm font-semibold text-slate-900 leading-snug break-words">
                            {product.name}
                          </div>
                          <div className="mt-0.5 text-xs font-mono font-semibold text-teal-700 tabular-nums">
                            {formatRupiah(product.price)}{' '}
                            <span className="font-sans font-normal text-slate-500">
                              / {product.unit}
                            </span>
                          </div>
                        </button>

                        <div className="pr-2.5 shrink-0 flex items-center">
                          {inCartQty > 0 ? (
                            <div className="flex items-center bg-white border border-teal-200 rounded-lg overflow-hidden shadow-2xs">
                              <button
                                type="button"
                                onClick={() => handleStepCatalogProduct(product, -1)}
                                aria-label={`Kurangi ${product.name}`}
                                className="min-h-[38px] min-w-[36px] flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="min-w-[26px] text-center text-xs font-mono font-bold text-teal-800 tabular-nums">
                                {inCartQty}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleStepCatalogProduct(product, 1)}
                                aria-label={`Tambah ${product.name}`}
                                className="min-h-[38px] min-w-[36px] flex items-center justify-center text-teal-700 hover:bg-teal-50 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleAddCatalogProduct(product)}
                              aria-label={`Tambah ${product.name}`}
                              className="min-h-[40px] min-w-[40px] rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-teal-600 hover:text-teal-700 flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {filteredCatalog.length === 0 && (
                    <div className="col-span-full py-3 flex items-center justify-between gap-3">
                      <p className="text-xs text-slate-500">
                        Barang "{catalogSearch}" tidak ada di daftar.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setQuickName(catalogSearch.trim());
                          setShowQuickAdd(true);
                        }}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 cursor-pointer whitespace-nowrap"
                      >
                        + Tambah "{catalogSearch.trim()}"
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Selected Items in Receipt (Clean Scannable List) */}
            <div className="mt-5 pt-4 border-t border-slate-100">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-xs font-semibold text-slate-500">
                  Barang di Struk ({selectedItems.length})
                </h3>
                {selectedItems.length > 0 && (
                  <span className="text-xs font-mono font-bold text-slate-900 tabular-nums">
                    {formatRupiah(receipt.total)}
                  </span>
                )}
              </div>

              {selectedItems.length === 0 ? (
                <p className="text-xs text-slate-400 py-2">
                  Belum ada barang dipilih. Ketuk salah satu barang di atas untuk mulai mengisi struk.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {selectedItems.map((item, idx) => {
                    const lineSubtotal = Math.round(item.qty * item.price);
                    const isEditing = editingItemId === item.id;

                    return (
                      <div key={item.id} className="py-3 first:pt-0 last:pb-0 space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 break-words">
                              <span className="text-xs font-mono text-slate-400 mr-1.5 tabular-nums">
                                {idx + 1}.
                              </span>
                              {item.name || 'Barang'}
                            </p>
                            <p className="text-xs font-mono text-slate-500 mt-0.5 tabular-nums">
                              {formatRupiah(item.price)} / {item.unit || 'pcs'}
                            </p>
                          </div>

                          <span className="text-sm font-mono font-bold text-slate-900 shrink-0 tabular-nums">
                            {formatRupiah(lineSubtotal)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          {/* Compact Qty Stepper */}
                          <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl overflow-hidden">
                            <button
                              type="button"
                              onClick={() => handleStepItemQty(item.id, -1)}
                              aria-label="Kurangi jumlah"
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <input
                              type="number"
                              min={0}
                              step="any"
                              value={item.qty}
                              onChange={(e) =>
                                handleItemChange(item.id, {
                                  qty: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              aria-label={`Jumlah ${item.name}`}
                              className="w-11 text-center bg-transparent text-xs font-mono font-bold text-slate-900 focus:outline-none tabular-nums"
                            />
                            <button
                              type="button"
                              onClick={() => handleStepItemQty(item.id, 1)}
                              aria-label="Tambah jumlah"
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setEditingItemId(isEditing ? null : item.id)
                              }
                              className={`min-h-[38px] px-2.5 rounded-xl border text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer ${
                                isEditing
                                  ? 'bg-slate-900 text-white border-slate-900'
                                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>{isEditing ? 'Selesai' : 'Ubah'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(item.id)}
                              aria-label={`Hapus ${item.name}`}
                              className="min-h-[38px] min-w-[38px] rounded-xl border border-slate-200 text-slate-400 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {isEditing && (
                          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                            <div className="sm:col-span-6">
                              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                                Nama Barang
                              </label>
                              <input
                                type="text"
                                maxLength={FIELD_LIMITS.itemName}
                                value={item.name}
                                onChange={(e) =>
                                  handleItemChange(item.id, { name: e.target.value })
                                }
                                className="w-full min-h-[40px] px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                              />
                            </div>
                            <div className="sm:col-span-4">
                              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                                Harga Satuan
                              </label>
                              <input
                                type="number"
                                min={0}
                                step={500}
                                value={item.price === 0 ? '' : item.price}
                                onChange={(e) =>
                                  handleItemChange(item.id, {
                                    price: Math.max(0, Number(e.target.value) || 0),
                                  })
                                }
                                className="w-full min-h-[40px] px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-sm font-mono font-semibold text-slate-900 focus:border-teal-600 focus:outline-none tabular-nums"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                                Satuan
                              </label>
                              <select
                                value={item.unit}
                                onChange={(e) =>
                                  handleItemChange(item.id, { unit: e.target.value })
                                }
                                className="w-full min-h-[40px] px-2 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 focus:border-teal-600 focus:outline-none"
                              >
                                {UNIT_OPTIONS.map((u) => (
                                  <option key={u} value={u}>
                                    {u}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* Card 3: Notes & Total */}
          <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Catatan (Opsional)
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.notes}
                value={receipt.notes}
                onChange={(e) => onUpdate((p) => ({ ...p, notes: e.target.value }))}
                placeholder="Contoh: Antar sore, tanpa sambal"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-teal-600 focus:outline-none"
              />
            </div>

            {/* Total & Finalize CTA */}
            <div className="pt-4 border-t border-slate-100 space-y-3 sm:space-y-0 sm:flex sm:items-center sm:justify-between sm:gap-4">
              <div className="flex items-baseline justify-between sm:block">
                <span className="text-xs font-medium text-slate-500">Total Belanja</span>
                <div className="text-2xl font-bold font-mono text-slate-950 tabular-nums">
                  {formatRupiah(receipt.total)}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={() => setShowMobilePreview(true)}
                  className="lg:hidden w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm font-semibold flex items-center justify-center gap-2 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <Eye className="w-4 h-4" />
                  <span>Pratinjau & Cetak Struk</span>
                </button>

                <button
                  type="button"
                  onClick={handleFinalizeClick}
                  disabled={savingFinal || selectedItems.length === 0}
                  className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-teal-700 text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-teal-800 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  <Check className="w-4 h-4" />
                  <span>{savingFinal ? 'Menyimpan...' : 'Selesaikan & Simpan Struk'}</span>
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: Sticky Live Preview on Desktop */}
        <div className="hidden lg:block lg:col-span-5 lg:sticky lg:top-24">
          <div className="bg-slate-100/80 border border-slate-200 rounded-2xl p-6">
            <ThermalPreview
              receipt={receipt}
              onPrintBluetooth={() => onPrintBluetooth(receipt)}
              onPrintSystem={onPrintSystem}
              onDownloadImage={() => onDownloadImage(receipt)}
              onDownloadPdf={() => onDownloadPdf(receipt)}
              printing={printing}
              exporting={exporting}
              bluetoothConnected={bluetoothConnected}
            />
          </div>
        </div>
      </div>

      {/* Mobile Bottom Sheet Preview Modal */}
      {showMobilePreview && (
        <div className="lg:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end justify-center">
          <div className="w-full max-h-[92vh] bg-slate-100 rounded-t-3xl border-t border-slate-200 shadow-2xl flex flex-col overflow-hidden">
            <div className="no-print bg-white px-4 pt-2.5 pb-3.5 border-b border-slate-200">
              <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mb-3" />
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900 font-display">
                    Pratinjau Struk
                  </h2>
                  <p className="text-xs text-slate-500 font-mono">
                    {receipt.receiptNumber} · {formatRupiah(receipt.total)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMobilePreview(false)}
                  aria-label="Tutup pratinjau"
                  className="min-h-[44px] min-w-[44px] rounded-xl text-slate-500 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-4 overflow-y-auto flex-1">
              <ThermalPreview
                receipt={receipt}
                onPrintBluetooth={() => onPrintBluetooth(receipt)}
                onPrintSystem={onPrintSystem}
                onDownloadImage={() => onDownloadImage(receipt)}
                onDownloadPdf={() => onDownloadPdf(receipt)}
                printing={printing}
                exporting={exporting}
                bluetoothConnected={bluetoothConnected}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
