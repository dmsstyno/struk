import { Check, Package, Pencil, Plus, Search, Sparkles, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CatalogProduct, FIELD_LIMITS, formatRupiah } from '../types/receipt';

interface CatalogViewProps {
  products: CatalogProduct[];
  onSaveProduct: (input: {
    id?: string;
    name: string;
    price: number;
    unit: string;
    category: string;
  }) => Promise<void>;
  onDeleteProduct: (id: string) => Promise<void>;
  onSeedSamples: () => Promise<void>;
  onGoToComposer: () => void;
}

const UNIT_OPTIONS = ['pcs', 'porsi', 'kg', 'gr', 'pack', 'dus', 'btl', 'lsn'];

export function CatalogView({
  products,
  onSaveProduct,
  onDeleteProduct,
  onSeedSamples,
  onGoToComposer,
}: CatalogViewProps) {
  const [searchText, setSearchText] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('Semua');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [category, setCategory] = useState('');
  const [saving, setSaving] = useState(false);

  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.category.trim()) set.add(p.category.trim());
    });
    return ['Semua', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'id'))];
  }, [products]);

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'Semua' && p.category.trim() !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.unit.toLowerCase().includes(q)
      );
    });
  }, [products, categoryFilter, searchText]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setPrice('');
    setUnit('pcs');
    setCategory('');
  };

  const handleEditStart = (product: CatalogProduct) => {
    setEditingId(product.id);
    setName(product.name);
    setPrice(String(product.price));
    setUnit(product.unit || 'pcs');
    setCategory(product.category || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSaveProduct({
        id: editingId ?? undefined,
        name: name.trim(),
        price: Math.max(0, Number(price) || 0),
        unit,
        category: category.trim(),
      });
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 font-display tracking-tight">
            Daftar Barang Toko
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Siapkan katalog barang dan harga jual di sini agar kasir cukup klik saat membuat struk.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToComposer}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-700 text-white text-xs sm:text-sm font-semibold hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap"
        >
          Kembali ke Buat Struk
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Add / Edit Product Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4 lg:sticky lg:top-24"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 font-display">
              {editingId ? 'Ubah Barang' : 'Tambah Barang Baru'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Batal</span>
              </button>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Nama Barang / Layanan
            </label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.itemName}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Beras Pandan Wangi 5kg"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Harga Satuan
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-400">
                  Rp
                </span>
                <input
                  type="number"
                  required
                  min={0}
                  step={100}
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono font-semibold text-slate-900 focus:bg-white focus:border-teal-600 focus:outline-none tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Satuan
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-medium text-slate-800 focus:bg-white focus:border-teal-600 focus:outline-none"
              >
                {UNIT_OPTIONS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Kategori (Opsional)
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.productCategory}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Contoh: Sembako, Minuman, Jasa"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-teal-600 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving || !name.trim()}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
          >
            {editingId ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>
              {saving
                ? 'Menyimpan...'
                : editingId
                ? 'Simpan Perubahan'
                : 'Simpan ke Daftar Barang'}
            </span>
          </button>
        </form>

        {/* Right: Prepared Product List */}
        <div className="lg:col-span-7 space-y-4">
          {products.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Cari nama barang atau kategori..."
                  className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
                />
              </div>

              {categories.length > 1 && (
                <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        categoryFilter === cat
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-12 text-center">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-4">
                <Package className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold text-slate-900 font-display">
                {products.length === 0
                  ? 'Belum ada barang disiapkan'
                  : 'Barang tidak ditemukan'}
              </h2>
              <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
                {products.length === 0
                  ? 'Tambahkan barang jualan Anda lewat formulir di samping, atau muat contoh barang untuk langsung mencoba.'
                  : 'Ubah kata kunci pencarian atau pilih kategori lain.'}
              </p>
              {products.length === 0 && (
                <button
                  type="button"
                  onClick={onSeedSamples}
                  className="mt-5 min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-teal-700" />
                  <span>Muat 6 Contoh Barang</span>
                </button>
              )}
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden">
              {filtered.map((product) => (
                <div
                  key={product.id}
                  className="p-4 sm:px-5 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate font-display">
                      {product.name}
                    </h3>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
                      <span className="font-mono font-semibold text-teal-700">
                        {formatRupiah(product.price)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>per {product.unit}</span>
                      {product.category.trim() && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{product.category}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEditStart(product)}
                      aria-label={`Ubah ${product.name}`}
                      className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteProduct(product.id)}
                      aria-label={`Hapus ${product.name}`}
                      className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
