import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  Firestore,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  CatalogProduct,
  FIELD_LIMITS,
  ReceiptRecord,
  StoreProfile,
} from '../types/receipt';

const app = initializeApp(firebaseConfig);

function createFirestoreInstance(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function isOfflineFirestoreError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = 'code' in error ? String((error as { code?: unknown }).code ?? '') : '';
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    code === 'unavailable' ||
    code.endsWith('/unavailable') ||
    msg.includes('the client is offline') ||
    msg.includes('could not reach cloud firestore backend')
  );
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }

  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      // Retry once after a brief delay in case the sandbox network/transport was warming up
      await new Promise((resolve) => setTimeout(resolve, 1500));
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return;
      }
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (retryError) {
        if (isOfflineFirestoreError(retryError)) {
          console.error('Please check your Firebase configuration.');
        }
      }
    }
  }
}
void testConnection();

const clampStr = (val: string | undefined, max: number) =>
  String(val ?? '').slice(0, max);

const clampNum = (val: number | undefined, min: number, max: number) => {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
};

export function sanitizeStoreProfilePayload(
  uid: string,
  profile: StoreProfile,
  isCreate: boolean
) {
  const base = {
    ownerId: uid,
    storeName: clampStr(profile.storeName.trim() || 'Toko Saya', FIELD_LIMITS.storeName),
    storeAddress: clampStr(profile.storeAddress, FIELD_LIMITS.storeAddress),
    storePhone: clampStr(profile.storePhone, FIELD_LIMITS.storePhone),
    footerNote: clampStr(profile.footerNote, FIELD_LIMITS.footerNote),
    paperWidth: profile.paperWidth === '80mm' ? '80mm' : '58mm',
    taxEnabled: Boolean(profile.taxEnabled),
    taxRate: clampNum(profile.taxRate, 0, 100),
    autoDownloadFormat:
      profile.autoDownloadFormat === 'png' || profile.autoDownloadFormat === 'pdf'
        ? profile.autoDownloadFormat
        : 'none',
    updatedAt: serverTimestamp(),
  };

  if (isCreate) {
    return {
      ...base,
      createdAt: serverTimestamp(),
    };
  }
  return base;
}

export function sanitizeProductPayload(
  uid: string,
  product: CatalogProduct,
  isCreate: boolean
) {
  const base = {
    ownerId: uid,
    name: clampStr(product.name.trim() || 'Produk', FIELD_LIMITS.itemName),
    price: clampNum(product.price, 0, 1000000000),
    unit: clampStr(product.unit.trim() || 'pcs', FIELD_LIMITS.itemUnit),
    category: clampStr(product.category.trim(), FIELD_LIMITS.productCategory),
    updatedAt: serverTimestamp(),
  };

  if (isCreate) {
    return {
      ...base,
      createdAt: serverTimestamp(),
    };
  }
  return base;
}

export function sanitizeReceiptPayload(
  uid: string,
  receipt: ReceiptRecord,
  isCreate: boolean
) {
  const safeItems = receipt.items.slice(0, FIELD_LIMITS.maxItems).map((item, idx) => ({
    id: clampStr(item.id || `itm_${idx}`, 64).replace(/[^a-zA-Z0-9_-]/g, '') || `itm_${idx}`,
    name: clampStr(item.name, FIELD_LIMITS.itemName),
    unit: clampStr(item.unit || 'pcs', FIELD_LIMITS.itemUnit),
    qty: clampNum(item.qty, 0, 100000),
    price: clampNum(item.price, 0, 1000000000),
  }));

  const base = {
    ownerId: uid,
    receiptNumber: clampStr(receipt.receiptNumber || 'STR-001', FIELD_LIMITS.receiptNumber),
    status: receipt.status === 'completed' ? 'completed' : 'draft',
    title: clampStr(receipt.title, FIELD_LIMITS.title),
    storeName: clampStr(receipt.storeName, FIELD_LIMITS.storeName),
    storeAddress: clampStr(receipt.storeAddress, FIELD_LIMITS.storeAddress),
    storePhone: clampStr(receipt.storePhone, FIELD_LIMITS.storePhone),
    footerNote: clampStr(receipt.footerNote, FIELD_LIMITS.footerNote),
    cashierName: clampStr(receipt.cashierName, FIELD_LIMITS.cashierName),
    customerName: clampStr(receipt.customerName, FIELD_LIMITS.customerName),
    customerAddress: clampStr(receipt.customerAddress, FIELD_LIMITS.customerAddress),
    paperWidth: receipt.paperWidth === '80mm' ? '80mm' : '58mm',
    paymentMethod: (['Tunai', 'QRIS', 'Transfer', 'Debit/Kredit'].includes(receipt.paymentMethod)
      ? receipt.paymentMethod
      : 'Tunai') as ReceiptRecord['paymentMethod'],
    items: safeItems,
    discountType: receipt.discountType === 'percent' ? 'percent' : 'nominal',
    discountValue: clampNum(receipt.discountValue, 0, 1000000000),
    taxRate: clampNum(receipt.taxRate, 0, 100),
    subtotal: clampNum(receipt.subtotal, 0, 100000000000),
    discountAmount: clampNum(receipt.discountAmount, 0, 100000000000),
    taxAmount: clampNum(receipt.taxAmount, 0, 100000000000),
    total: clampNum(receipt.total, 0, 100000000000),
    paidAmount: clampNum(receipt.paidAmount, 0, 100000000000),
    changeAmount: clampNum(receipt.changeAmount, -100000000000, 100000000000),
    notes: clampStr(receipt.notes, FIELD_LIMITS.notes),
    issuedAt: clampStr(receipt.issuedAt, FIELD_LIMITS.issuedAt),
    updatedAt: serverTimestamp(),
  };

  if (isCreate) {
    return {
      ...base,
      createdAt: serverTimestamp(),
    };
  }
  return base;
}
