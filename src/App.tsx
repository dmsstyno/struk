import { useEffect, useState } from 'react';
import { CatalogView } from './components/CatalogView';
import { DraftsView } from './components/DraftsView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppTab, HeaderNav } from './components/HeaderNav';
import { HistoryView } from './components/HistoryView';
import { ReceiptCompletedModal } from './components/ReceiptCompletedModal';
import { ReceiptComposer } from './components/ReceiptComposer';
import { SettingsView } from './components/SettingsView';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useReceiptStore } from './hooks/useReceiptStore';
import { bluetoothPrinter, BluetoothPrinterState } from './lib/bluetoothPrinter';
import { downloadReceiptAsImage, downloadReceiptAsPdf } from './lib/receiptExport';
import { ReceiptRecord } from './types/receipt';

function StrukKitaApp() {
  const [activeTab, setActiveTab] = useState<AppTab>('composer');
  const [printerState, setPrinterState] = useState<BluetoothPrinterState>(() =>
    bluetoothPrinter.getState()
  );
  const [printing, setPrinting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [toastMessage, setToastMessage] = useState<{
    text: string;
    tone: 'ok' | 'error';
  } | null>(null);
  const [completedModal, setCompletedModal] = useState<{
    receipt: ReceiptRecord;
    autoNote: string | null;
  } | null>(null);

  const isOnline = useOnlineStatus();
  const store = useReceiptStore();

  useEffect(() => {
    return bluetoothPrinter.subscribe(setPrinterState);
  }, []);

  const showToast = (text: string, tone: 'ok' | 'error' = 'ok') => {
    setToastMessage({ text, tone });
    window.setTimeout(() => {
      setToastMessage((prev) => (prev?.text === text ? null : prev));
    }, 3400);
  };

  const handleTogglePrinter = async () => {
    if (printerState.connected) {
      bluetoothPrinter.disconnect();
      showToast('Printer Bluetooth diputuskan.');
    } else {
      const ok = await bluetoothPrinter.connect();
      if (ok) {
        showToast('Printer Bluetooth berhasil terhubung.');
      } else if (bluetoothPrinter.getState().error) {
        showToast(bluetoothPrinter.getState().error!, 'error');
      }
    }
  };

  const handlePrintBluetooth = async (receipt: ReceiptRecord) => {
    setPrinting(true);
    try {
      await bluetoothPrinter.printReceipt(receipt);
      showToast(`Struk ${receipt.receiptNumber} dikirim ke printer.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mencetak lewat Bluetooth.';
      showToast(msg, 'error');
    } finally {
      setPrinting(false);
    }
  };

  const handleTestPrint = async () => {
    setPrinting(true);
    try {
      await bluetoothPrinter.printTest(
        store.storeProfile.storeName,
        store.storeProfile.paperWidth
      );
      showToast('Cetak tes berhasil dikirim ke printer.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengirim tes cetak.';
      showToast(msg, 'error');
    } finally {
      setPrinting(false);
    }
  };

  const handlePrintSystem = () => {
    window.print();
  };

  const handleDownloadImage = async (receipt: ReceiptRecord) => {
    setExporting(true);
    try {
      await downloadReceiptAsImage(receipt);
      showToast(`Gambar PNG ${receipt.receiptNumber} berhasil diunduh.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengunduh gambar struk.';
      showToast(msg, 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadPdf = (receipt: ReceiptRecord) => {
    setExporting(true);
    try {
      downloadReceiptAsPdf(receipt);
      showToast(`PDF ${receipt.receiptNumber} berhasil diunduh.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengunduh PDF struk.';
      showToast(msg, 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleFinalizeReceipt = async () => {
    const completed = await store.finalizeReceipt();
    let autoNote: string | null = null;

    if (store.storeProfile.autoDownloadFormat === 'png') {
      await downloadReceiptAsImage(completed);
      autoNote = 'Gambar PNG struk telah diunduh otomatis sesuai pengaturan toko.';
    } else if (store.storeProfile.autoDownloadFormat === 'pdf') {
      downloadReceiptAsPdf(completed);
      autoNote = 'Dokumen PDF struk telah diunduh otomatis sesuai pengaturan toko.';
    }

    setCompletedModal({ receipt: completed, autoNote });
  };

  return (
    <div className="min-h-screen bg-[#F6F8FA] text-slate-900">
      <HeaderNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        productsCount={store.products.length}
        draftsCount={store.drafts.length}
        historyCount={store.history.length}
        printerState={printerState}
        onTogglePrinter={handleTogglePrinter}
      />

      {!isOnline && (
        <div className="no-print bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs font-medium text-amber-900">
          Mode Offline aktif — Draf & riwayat tetap tersimpan aman di perangkat Anda.
        </div>
      )}

      <main>
        {activeTab === 'composer' && (
          <ReceiptComposer
            receipt={store.activeDraft}
            products={store.products}
            lastSavedAt={store.lastSavedAt}
            onUpdate={store.updateActiveDraft}
            onSaveDraftAndNew={async () => {
              await store.saveDraftAndStartNew();
              showToast('Struk sebelumnya disimpan ke Draf. Membuka struk baru.');
            }}
            onFinalize={handleFinalizeReceipt}
            onOpenCatalog={() => setActiveTab('catalog')}
            onQuickSaveProduct={async (input) => {
              await store.saveProduct(input);
              showToast(`"${input.name}" disimpan ke daftar barang.`);
            }}
            onSeedSamples={async () => {
              await store.seedSampleProducts();
              showToast('6 contoh barang siap dipilih.');
            }}
            onPrintBluetooth={handlePrintBluetooth}
            onPrintSystem={handlePrintSystem}
            onDownloadImage={handleDownloadImage}
            onDownloadPdf={handleDownloadPdf}
            printing={printing}
            exporting={exporting}
            bluetoothConnected={printerState.connected}
            cloudUserEmail={store.user?.email ?? null}
            onSignIn={store.signInWithGoogle}
          />
        )}

        {activeTab === 'catalog' && (
          <CatalogView
            products={store.products}
            onSaveProduct={async (input) => {
              await store.saveProduct(input);
              showToast(`Barang "${input.name}" disimpan ke katalog.`);
            }}
            onDeleteProduct={async (id) => {
              await store.deleteProduct(id);
              showToast('Barang dihapus dari katalog.');
            }}
            onSeedSamples={async () => {
              await store.seedSampleProducts();
              showToast('6 contoh barang berhasil ditambahkan.');
            }}
            onGoToComposer={() => setActiveTab('composer')}
          />
        )}

        {activeTab === 'drafts' && (
          <DraftsView
            drafts={store.drafts}
            activeDraftId={store.activeDraft.id}
            onResumeDraft={(draft) => {
              store.resumeDraft(draft);
              setActiveTab('composer');
              showToast(`Melanjutkan draf ${draft.title || draft.receiptNumber}.`);
            }}
            onDeleteDraft={async (id) => {
              await store.deleteDraft(id);
              showToast('Draf dihapus.');
            }}
            onStartNewDraft={async () => {
              await store.saveDraftAndStartNew();
              setActiveTab('composer');
            }}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            history={store.history}
            onDuplicateToDraft={(rec) => {
              store.duplicateToDraft(rec);
              setActiveTab('composer');
              showToast('Struk diduplikasi ke draf baru.');
            }}
            onDeleteHistory={async (id) => {
              await store.deleteHistoryItem(id);
              showToast('Riwayat transaksi dihapus.');
            }}
            onPrintBluetooth={handlePrintBluetooth}
            onPrintSystem={handlePrintSystem}
            onDownloadImage={handleDownloadImage}
            onDownloadPdf={handleDownloadPdf}
            printing={printing}
            exporting={exporting}
            bluetoothConnected={printerState.connected}
            onGoToComposer={() => setActiveTab('composer')}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            profile={store.storeProfile}
            onSaveProfile={store.saveStoreProfile}
            printerState={printerState}
            onConnectPrinter={handleTogglePrinter}
            onDisconnectPrinter={() => bluetoothPrinter.disconnect()}
            onTestPrint={handleTestPrint}
            user={store.user}
            syncing={store.syncing}
            authError={store.authError}
            onSignIn={store.signInWithGoogle}
            onSignOut={store.signOutUser}
            onSyncNow={async () => {
              await store.syncNow();
              showToast('Data berhasil disinkronkan ke Firebase.');
            }}
          />
        )}
      </main>

      <ReceiptCompletedModal
        receipt={completedModal?.receipt ?? null}
        autoDownloadedNote={completedModal?.autoNote ?? null}
        onClose={() => setCompletedModal(null)}
        onPrintBluetooth={handlePrintBluetooth}
        onPrintSystem={handlePrintSystem}
        onDownloadImage={handleDownloadImage}
        onDownloadPdf={handleDownloadPdf}
        printing={printing}
        exporting={exporting}
      />

      {toastMessage && (
        <div
          role="status"
          className={`no-print fixed bottom-20 md:bottom-6 right-4 z-50 max-w-sm rounded-xl px-4 py-3 text-xs font-semibold shadow-lg border ${
            toastMessage.tone === 'error'
              ? 'bg-rose-900 text-white border-rose-800'
              : 'bg-slate-900 text-white border-slate-800'
          }`}
        >
          {toastMessage.text}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StrukKitaApp />
    </ErrorBoundary>
  );
}
