export type PaperWidth = '58mm' | '80mm';
export type PaymentMethod = 'Tunai' | 'QRIS' | 'Transfer' | 'Debit/Kredit';
export type DiscountType = 'nominal' | 'percent';
export type AutoDownloadFormat = 'none' | 'png' | 'pdf';
export type ReceiptStatus = 'draft' | 'completed';

export interface ReceiptItem {
  id: string;
  name: string;
  qty: number;
  price: number;
  unit: string;
}

export interface CatalogProduct {
  id: string;
  name: string;
  price: number;
  unit: string;
  category: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface StoreProfile {
  storeName: string;
  storeAddress: string;
  storePhone: string;
  footerNote: string;
  paperWidth: PaperWidth;
  taxEnabled: boolean;
  taxRate: number;
  autoDownloadFormat: AutoDownloadFormat;
}

export interface ReceiptRecord {
  id: string;
  receiptNumber: string;
  status: ReceiptStatus;
  title: string;
  storeName: string;
  storeAddress: string;
  storePhone: string;
  footerNote: string;
  cashierName: string;
  customerName: string;
  customerAddress: string;
  paperWidth: PaperWidth;
  paymentMethod: PaymentMethod;
  items: ReceiptItem[];
  discountType: DiscountType;
  discountValue: number;
  taxRate: number;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  total: number;
  paidAmount: number;
  changeAmount: number;
  notes: string;
  issuedAt: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export const FIELD_LIMITS = {
  id: 128,
  receiptNumber: 40,
  title: 80,
  storeName: 80,
  storeAddress: 200,
  storePhone: 32,
  footerNote: 160,
  cashierName: 60,
  customerName: 60,
  customerAddress: 200,
  itemName: 80,
  itemUnit: 20,
  productCategory: 40,
  notes: 200,
  issuedAt: 40,
  maxItems: 100,
} as const;

export const DEFAULT_STORE_PROFILE: StoreProfile = {
  storeName: 'Toko Berkah Jaya',
  storeAddress: 'Jl. Merdeka No. 45, Bandung',
  storePhone: '0812-3456-7890',
  footerNote: 'Terima kasih sudah berbelanja! Barang yang sudah dibeli tidak dapat ditukar.',
  paperWidth: '58mm',
  taxEnabled: false,
  taxRate: 11,
  autoDownloadFormat: 'none',
};

export function createSafeId(prefix = 'rcpt'): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${random}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function generateReceiptNumber(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  return `STR-${yy}${mm}${dd}-${rand}`;
}

export function formatIssuedAt(date = new Date()): string {
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const y = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${d}/${m}/${y} ${hh}:${min}`;
}

export function formatRupiah(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  const sign = safe < 0 ? '-' : '';
  return `${sign}Rp ${Math.abs(safe).toLocaleString('id-ID')}`;
}

export function formatNumberPlain(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return safe.toLocaleString('id-ID');
}

export function calculateReceiptTotals(
  items: ReceiptItem[],
  _discountType?: DiscountType,
  _discountValue?: number,
  _taxRate?: number,
  _paidAmount?: number,
  _paymentMethod?: PaymentMethod
) {
  const subtotal = items.reduce((sum, item) => {
    const qty = Math.max(0, Number(item.qty) || 0);
    const price = Math.max(0, Number(item.price) || 0);
    return sum + Math.round(qty * price);
  }, 0);

  return {
    subtotal,
    discountAmount: 0,
    taxAmount: 0,
    total: subtotal,
    paidAmount: subtotal,
    changeAmount: 0,
  };
}

export function createNewReceiptDraft(profile: StoreProfile): ReceiptRecord {
  const now = Date.now();
  const taxRate = profile.taxEnabled ? profile.taxRate : 0;
  return {
    id: createSafeId('draft'),
    receiptNumber: generateReceiptNumber(),
    status: 'draft',
    title: '',
    storeName: profile.storeName,
    storeAddress: profile.storeAddress,
    storePhone: profile.storePhone,
    footerNote: profile.footerNote,
    cashierName: 'Kasir 1',
    customerName: '',
    customerAddress: '',
    paperWidth: profile.paperWidth,
    paymentMethod: 'Tunai',
    items: [],
    discountType: 'nominal',
    discountValue: 0,
    taxRate,
    subtotal: 0,
    discountAmount: 0,
    taxAmount: 0,
    total: 0,
    paidAmount: 0,
    changeAmount: 0,
    notes: '',
    issuedAt: formatIssuedAt(new Date(now)),
    createdAtMs: now,
    updatedAtMs: now,
  };
}
