import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isOfflineFirestoreError,
  OperationType,
  sanitizeProductPayload,
  sanitizeReceiptPayload,
  sanitizeStoreProfilePayload,
} from '../lib/firebase';
import {
  calculateReceiptTotals,
  CatalogProduct,
  createNewReceiptDraft,
  createSafeId,
  DEFAULT_STORE_PROFILE,
  formatIssuedAt,
  generateReceiptNumber,
  ReceiptRecord,
  StoreProfile,
} from '../types/receipt';

const STORAGE_KEYS = {
  profile: 'strukkita_store_profile_v1',
  products: 'strukkita_products_v1',
  activeDraft: 'strukkita_active_draft_v1',
  drafts: 'strukkita_drafts_v1',
  history: 'strukkita_history_v1',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors safely
  }
}

function hasMeaningfulContent(receipt: ReceiptRecord): boolean {
  if (
    receipt.title.trim() ||
    receipt.customerName.trim() ||
    receipt.customerAddress.trim() ||
    receipt.notes.trim()
  ) {
    return true;
  }
  return receipt.items.some((item) => item.name.trim().length > 0 || item.price > 0);
}

function parseTimestampMs(val: unknown, fallback: number): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return fallback;
}

export function useReceiptStore() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [storeProfile, setStoreProfile] = useState<StoreProfile>(() =>
    readStorage<StoreProfile>(STORAGE_KEYS.profile, DEFAULT_STORE_PROFILE)
  );

  const [products, setProducts] = useState<CatalogProduct[]>(() =>
    readStorage<CatalogProduct[]>(STORAGE_KEYS.products, [])
  );

  const [drafts, setDrafts] = useState<ReceiptRecord[]>(() =>
    readStorage<ReceiptRecord[]>(STORAGE_KEYS.drafts, [])
  );

  const [history, setHistory] = useState<ReceiptRecord[]>(() =>
    readStorage<ReceiptRecord[]>(STORAGE_KEYS.history, [])
  );

  const [activeDraft, setActiveDraft] = useState<ReceiptRecord>(() => {
    const savedProfile = readStorage<StoreProfile>(
      STORAGE_KEYS.profile,
      DEFAULT_STORE_PROFILE
    );
    const savedActive = readStorage<ReceiptRecord | null>(
      STORAGE_KEYS.activeDraft,
      null
    );
    if (!savedActive) return createNewReceiptDraft(savedProfile);
    return {
      ...savedActive,
      customerAddress: savedActive.customerAddress ?? '',
    };
  });

  const [lastSavedAt, setLastSavedAt] = useState<number>(() => Date.now());

  // Track which document IDs exist in Firestore so we cleanly use setDoc (create) vs updateDoc (update)
  const cloudReceiptIdsRef = useRef<Set<string>>(new Set());
  const cloudProductIdsRef = useRef<Set<string>>(new Set());
  const cloudProfileExistsRef = useRef<boolean>(false);
  const draftSyncTimerRef = useRef<number | null>(null);
  const backfilledUidRef = useRef<string | null>(null);
  const [cloudLoadedUid, setCloudLoadedUid] = useState<string | null>(null);

  const storeProfileRef = useRef(storeProfile);
  const productsRef = useRef(products);
  const draftsRef = useRef(drafts);
  const historyRef = useRef(history);
  const activeDraftRef = useRef(activeDraft);

  storeProfileRef.current = storeProfile;
  productsRef.current = products;
  draftsRef.current = drafts;
  historyRef.current = history;
  activeDraftRef.current = activeDraft;

  // Persist locally on every state update
  useEffect(() => {
    writeStorage(STORAGE_KEYS.profile, storeProfile);
  }, [storeProfile]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.products, products);
  }, [products]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.activeDraft, activeDraft);
  }, [activeDraft]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.drafts, drafts);
  }, [drafts]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.history, history);
  }, [history]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (!currentUser) {
        cloudReceiptIdsRef.current.clear();
        cloudProductIdsRef.current.clear();
        cloudProfileExistsRef.current = false;
        backfilledUidRef.current = null;
        setCloudLoadedUid(null);
      }
    });
    return unsub;
  }, []);

  // Subscribe to Firestore when signed in
  useEffect(() => {
    const uid = user?.uid;
    if (!authReady || !uid) return;

    setSyncing(true);
    const loaded = { store: false, receipts: false, products: false };
    const markLoaded = (key: keyof typeof loaded) => {
      loaded[key] = true;
      if (loaded.store && loaded.receipts && loaded.products) {
        setCloudLoadedUid(uid);
      }
    };

    const storePath = `users/${uid}/settings/store`;
    const unsubStore = onSnapshot(
      doc(db, 'users', uid, 'settings', 'store'),
      (snap) => {
        if (snap.exists()) {
          cloudProfileExistsRef.current = true;
          const d = snap.data();
          const remoteProfile: StoreProfile = {
            storeName: String(d.storeName || DEFAULT_STORE_PROFILE.storeName),
            storeAddress: String(d.storeAddress || ''),
            storePhone: String(d.storePhone || ''),
            footerNote: String(d.footerNote || ''),
            paperWidth: d.paperWidth === '80mm' ? '80mm' : '58mm',
            taxEnabled: Boolean(d.taxEnabled),
            taxRate: Number(d.taxRate ?? 11),
            autoDownloadFormat:
              d.autoDownloadFormat === 'png' || d.autoDownloadFormat === 'pdf'
                ? d.autoDownloadFormat
                : 'none',
          };
          setStoreProfile(remoteProfile);
        } else {
          cloudProfileExistsRef.current = false;
        }
        markLoaded('store');
      },
      (error) => {
        if (isOfflineFirestoreError(error)) {
          setSyncing(false);
          return;
        }
        handleFirestoreError(error, OperationType.GET, storePath);
      }
    );

    const receiptsPath = `users/${uid}/receipts`;
    const receiptsQuery = query(
      collection(db, 'users', uid, 'receipts'),
      where('ownerId', '==', uid),
      limit(100)
    );

    const unsubReceipts = onSnapshot(
      receiptsQuery,
      (snapshot) => {
        const remoteDrafts: ReceiptRecord[] = [];
        const remoteHistory: ReceiptRecord[] = [];
        const ids = new Set<string>();

        snapshot.docs.forEach((docSnap) => {
          ids.add(docSnap.id);
          const d = docSnap.data();
          const rec: ReceiptRecord = {
            id: docSnap.id,
            receiptNumber: String(d.receiptNumber || 'STR-001'),
            status: d.status === 'completed' ? 'completed' : 'draft',
            title: String(d.title || ''),
            storeName: String(d.storeName || ''),
            storeAddress: String(d.storeAddress || ''),
            storePhone: String(d.storePhone || ''),
            footerNote: String(d.footerNote || ''),
            cashierName: String(d.cashierName || ''),
            customerName: String(d.customerName || ''),
            customerAddress: String(d.customerAddress || ''),
            paperWidth: d.paperWidth === '80mm' ? '80mm' : '58mm',
            paymentMethod: (d.paymentMethod || 'Tunai') as ReceiptRecord['paymentMethod'],
            items: Array.isArray(d.items) ? d.items : [],
            discountType: d.discountType === 'percent' ? 'percent' : 'nominal',
            discountValue: Number(d.discountValue || 0),
            taxRate: Number(d.taxRate || 0),
            subtotal: Number(d.subtotal || 0),
            discountAmount: Number(d.discountAmount || 0),
            taxAmount: Number(d.taxAmount || 0),
            total: Number(d.total || 0),
            paidAmount: Number(d.paidAmount || 0),
            changeAmount: Number(d.changeAmount || 0),
            notes: String(d.notes || ''),
            issuedAt: String(d.issuedAt || ''),
            createdAtMs: parseTimestampMs(d.createdAt, Date.now()),
            updatedAtMs: parseTimestampMs(d.updatedAt, Date.now()),
          };

          if (rec.status === 'completed') {
            remoteHistory.push(rec);
          } else {
            remoteDrafts.push(rec);
          }
        });

        cloudReceiptIdsRef.current = ids;

        // Merge local drafts/history not yet pushed to cloud
        setDrafts((prevLocal) => {
          const map = new Map<string, ReceiptRecord>();
          prevLocal.forEach((item) => map.set(item.id, item));
          remoteDrafts.forEach((item) => {
            const existing = map.get(item.id);
            if (!existing || item.updatedAtMs >= existing.updatedAtMs) {
              map.set(item.id, item);
            }
          });
          return Array.from(map.values()).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
        });

        setHistory((prevLocal) => {
          const map = new Map<string, ReceiptRecord>();
          prevLocal.forEach((item) => map.set(item.id, item));
          remoteHistory.forEach((item) => map.set(item.id, item));
          return Array.from(map.values()).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
        });

        setSyncing(false);
        markLoaded('receipts');
      },
      (error) => {
        setSyncing(false);
        if (isOfflineFirestoreError(error)) return;
        handleFirestoreError(error, OperationType.LIST, receiptsPath);
      }
    );

    const productsPath = `users/${uid}/products`;
    const productsQuery = query(
      collection(db, 'users', uid, 'products'),
      where('ownerId', '==', uid),
      limit(200)
    );

    const unsubProducts = onSnapshot(
      productsQuery,
      (snapshot) => {
        const remoteProducts: CatalogProduct[] = [];
        const pIds = new Set<string>();
        snapshot.docs.forEach((docSnap) => {
          pIds.add(docSnap.id);
          const d = docSnap.data();
          remoteProducts.push({
            id: docSnap.id,
            name: String(d.name || ''),
            price: Number(d.price || 0),
            unit: String(d.unit || 'pcs'),
            category: String(d.category || ''),
            createdAtMs: parseTimestampMs(d.createdAt, Date.now()),
            updatedAtMs: parseTimestampMs(d.updatedAt, Date.now()),
          });
        });
        cloudProductIdsRef.current = pIds;
        setProducts((prevLocal) => {
          const map = new Map<string, CatalogProduct>();
          prevLocal.forEach((p) => map.set(p.id, p));
          remoteProducts.forEach((p) => {
            const existing = map.get(p.id);
            if (!existing || p.updatedAtMs >= existing.updatedAtMs) {
              map.set(p.id, p);
            }
          });
          return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'id'));
        });
        markLoaded('products');
      },
      (error) => {
        if (isOfflineFirestoreError(error)) return;
        handleFirestoreError(error, OperationType.LIST, productsPath);
      }
    );

    return () => {
      unsubStore();
      unsubReceipts();
      unsubProducts();
    };
  }, [authReady, user]);

  // Push any pre-existing local-only data to Firestore once initial cloud snapshots load
  const syncAllLocalToCloud = useCallback(async (targetUid?: string) => {
    const uid = targetUid || user?.uid;
    if (!uid) return;
    setSyncing(true);
    try {
      if (!cloudProfileExistsRef.current) {
        const storePath = `users/${uid}/settings/store`;
        try {
          await setDoc(
            doc(db, 'users', uid, 'settings', 'store'),
            sanitizeStoreProfilePayload(uid, storeProfileRef.current, true)
          );
          cloudProfileExistsRef.current = true;
        } catch (error) {
          if (!isOfflineFirestoreError(error)) {
            handleFirestoreError(error, OperationType.CREATE, storePath);
          }
        }
      }

      for (const prod of productsRef.current) {
        if (cloudProductIdsRef.current.has(prod.id)) continue;
        const docPath = `users/${uid}/products/${prod.id}`;
        try {
          await setDoc(
            doc(db, 'users', uid, 'products', prod.id),
            sanitizeProductPayload(uid, prod, true)
          );
          cloudProductIdsRef.current.add(prod.id);
        } catch (error) {
          if (!isOfflineFirestoreError(error)) {
            handleFirestoreError(error, OperationType.CREATE, docPath);
          }
        }
      }

      const candidates = new Map<string, ReceiptRecord>();
      for (const h of historyRef.current) {
        candidates.set(h.id, h);
      }
      for (const d of draftsRef.current) {
        if (hasMeaningfulContent(d)) {
          candidates.set(d.id, d);
        }
      }
      if (hasMeaningfulContent(activeDraftRef.current)) {
        candidates.set(activeDraftRef.current.id, activeDraftRef.current);
      }

      for (const rec of candidates.values()) {
        if (cloudReceiptIdsRef.current.has(rec.id)) continue;
        const docPath = `users/${uid}/receipts/${rec.id}`;
        try {
          await setDoc(
            doc(db, 'users', uid, 'receipts', rec.id),
            sanitizeReceiptPayload(uid, rec, true)
          );
          cloudReceiptIdsRef.current.add(rec.id);
        } catch (error) {
          if (!isOfflineFirestoreError(error)) {
            handleFirestoreError(error, OperationType.CREATE, docPath);
          }
        }
      }
    } finally {
      setSyncing(false);
    }
  }, [user]);

  useEffect(() => {
    if (!cloudLoadedUid || backfilledUidRef.current === cloudLoadedUid) return;
    backfilledUidRef.current = cloudLoadedUid;
    void syncAllLocalToCloud(cloudLoadedUid);
  }, [cloudLoadedUid, syncAllLocalToCloud]);

  const syncReceiptToCloud = useCallback(
    async (receipt: ReceiptRecord, allowCompleteTransition = false) => {
      const uid = user?.uid;
      if (!uid) return;
      const docPath = `users/${uid}/receipts/${receipt.id}`;
      const docRef = doc(db, 'users', uid, 'receipts', receipt.id);
      const existsInCloud = cloudReceiptIdsRef.current.has(receipt.id);

      try {
        if (!existsInCloud) {
          const payload = sanitizeReceiptPayload(uid, receipt, true);
          await setDoc(docRef, payload);
          cloudReceiptIdsRef.current.add(receipt.id);
        } else if (receipt.status === 'draft' || allowCompleteTransition) {
          const payload = sanitizeReceiptPayload(uid, receipt, false);
          // On update, exclude immutable ownerId and createdAt
          const { ownerId: _omitOwner, ...updateFields } = payload;
          await updateDoc(docRef, updateFields);
        }
      } catch (error) {
        if (isOfflineFirestoreError(error)) return;
        handleFirestoreError(
          error,
          existsInCloud ? OperationType.UPDATE : OperationType.CREATE,
          docPath
        );
      }
    },
    [user]
  );

  // Update active draft (auto-saves immediately to localStorage & drafts list + debounced cloud sync)
  const updateActiveDraft = useCallback(
    (updater: (prev: ReceiptRecord) => ReceiptRecord) => {
      setActiveDraft((prev) => {
        const nextRaw = updater(prev);
        const totals = calculateReceiptTotals(
          nextRaw.items,
          nextRaw.discountType,
          nextRaw.discountValue,
          nextRaw.taxRate,
          nextRaw.paidAmount,
          nextRaw.paymentMethod
        );
        const next: ReceiptRecord = {
          ...nextRaw,
          ...totals,
          status: 'draft',
          updatedAtMs: Date.now(),
        };

        // Keep active draft automatically mirrored inside drafts list once meaningful data exists
        if (hasMeaningfulContent(next)) {
          setDrafts((prevDrafts) => {
            const filtered = prevDrafts.filter((d) => d.id !== next.id);
            return [next, ...filtered];
          });

          if (user?.uid) {
            if (draftSyncTimerRef.current) {
              window.clearTimeout(draftSyncTimerRef.current);
            }
            draftSyncTimerRef.current = window.setTimeout(() => {
              void syncReceiptToCloud(next);
            }, 1300);
          }
        }

        setLastSavedAt(Date.now());
        return next;
      });
    },
    [syncReceiptToCloud, user]
  );

  // Save current receipt explicitly to Drafts and open a fresh receipt
  const saveDraftAndStartNew = useCallback(async () => {
    const draftToSave: ReceiptRecord = {
      ...activeDraft,
      status: 'draft',
      updatedAtMs: Date.now(),
    };

    if (hasMeaningfulContent(draftToSave)) {
      setDrafts((prev) => {
        const filtered = prev.filter((d) => d.id !== draftToSave.id);
        return [draftToSave, ...filtered];
      });
      if (user?.uid) {
        await syncReceiptToCloud(draftToSave);
      }
    }

    const fresh = createNewReceiptDraft(storeProfile);
    setActiveDraft(fresh);
    setLastSavedAt(Date.now());
  }, [activeDraft, storeProfile, syncReceiptToCloud, user]);

  // Open an existing draft to continue editing
  const resumeDraft = useCallback((draft: ReceiptRecord) => {
    setActiveDraft({
      ...draft,
      status: 'draft',
      updatedAtMs: Date.now(),
    });
    setLastSavedAt(Date.now());
  }, []);

  // Delete a draft
  const deleteDraft = useCallback(
    async (draftId: string) => {
      setDrafts((prev) => prev.filter((d) => d.id !== draftId));
      setActiveDraft((prev) =>
        prev.id === draftId ? createNewReceiptDraft(storeProfile) : prev
      );

      if (user?.uid && cloudReceiptIdsRef.current.has(draftId)) {
        const docPath = `users/${user.uid}/receipts/${draftId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'receipts', draftId));
          cloudReceiptIdsRef.current.delete(draftId);
        } catch (error) {
          if (isOfflineFirestoreError(error)) return;
          handleFirestoreError(error, OperationType.DELETE, docPath);
        }
      }
    },
    [storeProfile, user]
  );

  // Finalize current receipt into History
  const finalizeReceipt = useCallback(async (): Promise<ReceiptRecord> => {
    const now = Date.now();
    const totals = calculateReceiptTotals(
      activeDraft.items,
      activeDraft.discountType,
      activeDraft.discountValue,
      activeDraft.taxRate,
      activeDraft.paidAmount,
      activeDraft.paymentMethod
    );

    const completed: ReceiptRecord = {
      ...activeDraft,
      ...totals,
      status: 'completed',
      issuedAt: formatIssuedAt(new Date(now)),
      updatedAtMs: now,
    };

    if (draftSyncTimerRef.current) {
      window.clearTimeout(draftSyncTimerRef.current);
      draftSyncTimerRef.current = null;
    }

    setDrafts((prev) => prev.filter((d) => d.id !== completed.id));
    setHistory((prev) => [completed, ...prev.filter((h) => h.id !== completed.id)]);

    if (user?.uid) {
      await syncReceiptToCloud(completed, true);
    }

    // Prepare a clean new receipt for next customer
    setActiveDraft(createNewReceiptDraft(storeProfile));
    setLastSavedAt(Date.now());
    return completed;
  }, [activeDraft, storeProfile, syncReceiptToCloud, user]);

  // Duplicate any completed receipt into a new editable draft
  const duplicateToDraft = useCallback(
    (source: ReceiptRecord) => {
      const now = Date.now();
      const cloned: ReceiptRecord = {
        ...source,
        id: createSafeId('draft'),
        receiptNumber: generateReceiptNumber(),
        status: 'draft',
        title: source.title ? `${source.title} (Salinan)` : `Salinan ${source.receiptNumber}`,
        items: source.items.map((item) => ({ ...item, id: createSafeId('itm') })),
        issuedAt: formatIssuedAt(new Date(now)),
        createdAtMs: now,
        updatedAtMs: now,
      };
      setActiveDraft(cloned);
      setDrafts((prev) => [cloned, ...prev]);
      if (user?.uid) {
        void syncReceiptToCloud(cloned);
      }
    },
    [syncReceiptToCloud, user]
  );

  // Delete a completed receipt from history
  const deleteHistoryItem = useCallback(
    async (receiptId: string) => {
      setHistory((prev) => prev.filter((h) => h.id !== receiptId));
      if (user?.uid && cloudReceiptIdsRef.current.has(receiptId)) {
        const docPath = `users/${user.uid}/receipts/${receiptId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'receipts', receiptId));
          cloudReceiptIdsRef.current.delete(receiptId);
        } catch (error) {
          if (isOfflineFirestoreError(error)) return;
          handleFirestoreError(error, OperationType.DELETE, docPath);
        }
      }
    },
    [user]
  );

  // Save store profile settings
  const saveStoreProfile = useCallback(
    async (nextProfile: StoreProfile) => {
      setStoreProfile(nextProfile);
      // Also reflect store defaults in active draft if it's currently empty
      setActiveDraft((prev) => ({
        ...prev,
        storeName: nextProfile.storeName,
        storeAddress: nextProfile.storeAddress,
        storePhone: nextProfile.storePhone,
        footerNote: nextProfile.footerNote,
        paperWidth: nextProfile.paperWidth,
      }));

      const uid = user?.uid;
      if (!uid) return;

      const storePath = `users/${uid}/settings/store`;
      const storeRef = doc(db, 'users', uid, 'settings', 'store');
      const exists = cloudProfileExistsRef.current;

      try {
        if (!exists) {
          const payload = sanitizeStoreProfilePayload(uid, nextProfile, true);
          await setDoc(storeRef, payload);
          cloudProfileExistsRef.current = true;
        } else {
          const payload = sanitizeStoreProfilePayload(uid, nextProfile, false);
          const { ownerId: _omitOwner, ...updateFields } = payload;
          await updateDoc(storeRef, updateFields);
        }
      } catch (error) {
        if (isOfflineFirestoreError(error)) return;
        handleFirestoreError(
          error,
          exists ? OperationType.UPDATE : OperationType.CREATE,
          storePath
        );
      }
    },
    [user]
  );

  const saveProduct = useCallback(
    async (input: Omit<CatalogProduct, 'id' | 'createdAtMs' | 'updatedAtMs'> & { id?: string }) => {
      const now = Date.now();
      const isExisting = Boolean(input.id);
      const id = input.id || createSafeId('prd');
      const nextProduct: CatalogProduct = {
        id,
        name: input.name.trim(),
        price: Math.max(0, Number(input.price) || 0),
        unit: input.unit.trim() || 'pcs',
        category: input.category.trim(),
        createdAtMs: now,
        updatedAtMs: now,
      };

      setProducts((prev) => {
        const filtered = prev.filter((p) => p.id !== id);
        return [...filtered, nextProduct].sort((a, b) => a.name.localeCompare(b.name, 'id'));
      });

      const uid = user?.uid;
      if (!uid) return;

      const docPath = `users/${uid}/products/${id}`;
      const docRef = doc(db, 'users', uid, 'products', id);
      const existsInCloud = isExisting && cloudProductIdsRef.current.has(id);

      try {
        if (!existsInCloud) {
          const payload = sanitizeProductPayload(uid, nextProduct, true);
          await setDoc(docRef, payload);
          cloudProductIdsRef.current.add(id);
        } else {
          const payload = sanitizeProductPayload(uid, nextProduct, false);
          const { ownerId: _omitOwner, ...updateFields } = payload;
          await updateDoc(docRef, updateFields);
        }
      } catch (error) {
        if (isOfflineFirestoreError(error)) return;
        handleFirestoreError(
          error,
          existsInCloud ? OperationType.UPDATE : OperationType.CREATE,
          docPath
        );
      }
    },
    [user]
  );

  const deleteProduct = useCallback(
    async (productId: string) => {
      setProducts((prev) => prev.filter((p) => p.id !== productId));
      if (user?.uid && cloudProductIdsRef.current.has(productId)) {
        const docPath = `users/${user.uid}/products/${productId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'products', productId));
          cloudProductIdsRef.current.delete(productId);
        } catch (error) {
          if (isOfflineFirestoreError(error)) return;
          handleFirestoreError(error, OperationType.DELETE, docPath);
        }
      }
    },
    [user]
  );

  const seedSampleProducts = useCallback(async () => {
    const samples = [
      { name: 'Beras Pandan Wangi 5kg', price: 72000, unit: 'pack', category: 'Sembako' },
      { name: 'Minyak Goreng 2L', price: 36000, unit: 'btl', category: 'Sembako' },
      { name: 'Gula Pasir 1kg', price: 17500, unit: 'kg', category: 'Sembako' },
      { name: 'Kopi Susu Gula Aren', price: 18000, unit: 'pcs', category: 'Minuman' },
      { name: 'Air Mineral 600ml', price: 4000, unit: 'btl', category: 'Minuman' },
      { name: 'Roti Bakar Coklat Keju', price: 22000, unit: 'porsi', category: 'Makanan' },
    ];
    for (const s of samples) {
      await saveProduct(s);
    }
  }, [saveProduct]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
  }, []);

  return {
    user,
    authReady,
    syncing,
    authError,
    signInWithGoogle,
    signOutUser,
    syncNow: () => syncAllLocalToCloud(),
    storeProfile,
    saveStoreProfile,
    products,
    saveProduct,
    deleteProduct,
    seedSampleProducts,
    activeDraft,
    updateActiveDraft,
    lastSavedAt,
    drafts,
    history,
    saveDraftAndStartNew,
    resumeDraft,
    deleteDraft,
    finalizeReceipt,
    duplicateToDraft,
    deleteHistoryItem,
  };
}
