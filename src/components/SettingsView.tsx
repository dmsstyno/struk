import { User } from 'firebase/auth';
import { Bluetooth, Check, Cloud, Download, LogIn, LogOut, Printer, RefreshCw, Smartphone } from 'lucide-react';
import { useEffect, useState } from 'react';
import firebaseConfig from '../../firebase-applet-config.json';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { BluetoothPrinterState } from '../lib/bluetoothPrinter';
import {
  AutoDownloadFormat,
  FIELD_LIMITS,
  PaperWidth,
  StoreProfile,
} from '../types/receipt';

interface SettingsViewProps {
  profile: StoreProfile;
  onSaveProfile: (profile: StoreProfile) => Promise<void>;
  printerState: BluetoothPrinterState;
  onConnectPrinter: () => void;
  onDisconnectPrinter: () => void;
  onTestPrint: () => void;
  user: User | null;
  syncing: boolean;
  authError: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncNow: () => Promise<void>;
}

export function SettingsView({
  profile,
  onSaveProfile,
  printerState,
  onConnectPrinter,
  onDisconnectPrinter,
  onTestPrint,
  user,
  syncing,
  authError,
  onSignIn,
  onSignOut,
  onSyncNow,
}: SettingsViewProps) {
  const [form, setForm] = useState<StoreProfile>(profile);
  const [savedNotice, setSavedNotice] = useState(false);
  const [saving, setSaving] = useState(false);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    setForm(profile);
  }, [profile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveProfile(form);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-12 space-y-6">
      <div>
        <h1 className="text-xl md:text-2xl font-bold text-slate-900 font-display tracking-tight">
          Pengaturan Toko & Perangkat
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Atur identitas toko pada struk, format unduhan otomatis, printer Bluetooth, dan sinkronisasi cloud.
        </p>
      </div>

      {/* Store Identity & Export Preferences */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5"
      >
        <h2 className="text-base font-bold text-slate-900 font-display">
          Identitas & Format Struk
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Nama Toko / Usaha
            </label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.storeName}
              value={form.storeName}
              onChange={(e) => setForm((f) => ({ ...f, storeName: e.target.value }))}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-medium text-slate-900 focus:bg-white focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Alamat Toko
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.storeAddress}
              value={form.storeAddress}
              onChange={(e) => setForm((f) => ({ ...f, storeAddress: e.target.value }))}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:bg-white focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              No. Telepon / WhatsApp
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.storePhone}
              value={form.storePhone}
              onChange={(e) => setForm((f) => ({ ...f, storePhone: e.target.value }))}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:bg-white focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Lebar Kertas Thermal Default
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['58mm', '80mm'] as PaperWidth[]).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, paperWidth: w }))}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    form.paperWidth === w
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {w} ({w === '58mm' ? '32 kolom' : '48 kolom'})
                </button>
              ))}
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Catatan Kaki Struk (Footer)
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.footerNote}
              value={form.footerNote}
              onChange={(e) => setForm((f) => ({ ...f, footerNote: e.target.value }))}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:bg-white focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Unduh Otomatis Saat Struk Disimpan
            </label>
            <select
              value={form.autoDownloadFormat}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  autoDownloadFormat: e.target.value as AutoDownloadFormat,
                }))
              }
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:bg-white focus:border-teal-600 focus:outline-none"
            >
              <option value="none">Manual (Pilih PNG / PDF sendiri)</option>
              <option value="png">Otomatis Unduh Gambar (PNG)</option>
              <option value="pdf">Otomatis Unduh Dokumen (PDF)</option>
            </select>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-4">
          <span className="text-xs text-teal-700 font-medium">
            {savedNotice ? 'Pengaturan toko berhasil disimpan.' : ''}
          </span>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-semibold flex items-center gap-2 hover:bg-teal-800 transition-colors cursor-pointer disabled:opacity-60"
          >
            <Check className="w-4 h-4" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
          </button>
        </div>
      </form>

      {/* Bluetooth Thermal Printer Panel */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 font-display">
              Printer Thermal Bluetooth
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {printerState.connected
                ? `Terhubung ke ${printerState.deviceName || 'Printer Thermal'}`
                : printerState.supported
                ? 'Mendukung printer thermal BLE 58mm & 80mm (ESC/POS) melalui Chrome Android/Desktop.'
                : 'Browser Anda tidak mendukung Web Bluetooth. Gunakan tombol Cetak Sistem pada pratinjau struk.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {printerState.connected ? (
              <>
                <button
                  type="button"
                  onClick={onTestPrint}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 text-slate-800 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Cetak Tes</span>
                </button>
                <button
                  type="button"
                  onClick={onDisconnectPrinter}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-rose-600 text-xs font-semibold hover:bg-rose-50 transition-colors cursor-pointer"
                >
                  Putuskan
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onConnectPrinter}
                disabled={printerState.connecting || !printerState.supported}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Bluetooth className="w-4 h-4" />
                <span>{printerState.connecting ? 'Mencari Printer...' : 'Hubungkan Printer'}</span>
              </button>
            )}
          </div>
        </div>

        {printerState.error && (
          <p className="mt-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">
            {printerState.error}
          </p>
        )}
      </section>

      {/* Cloud Sync (Firebase Auth + Firestore) */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 font-display">
                Sinkronisasi Cloud & Cadangan Data
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {user
                  ? `Tersinkron ke akun ${user.email || user.displayName}. Data perangkat otomatis dikirim ke Firestore.`
                  : 'Saat ini data baru tersimpan di perangkat ini. Masuk dengan Google terlebih dahulu agar data tersimpan ke Firebase.'}
              </p>
              <p className="text-[11px] text-slate-400 font-mono mt-1 break-all">
                Project: {firebaseConfig.projectId} · Database: {firebaseConfig.firestoreDatabaseId}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => void onSyncNow()}
                  disabled={syncing}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-700 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 hover:bg-teal-800 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                  <span>{syncing ? 'Menyinkronkan...' : 'Sinkronkan Sekarang'}</span>
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs sm:text-sm font-semibold flex items-center gap-2 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Keluar</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-teal-700 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 hover:bg-teal-800 transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Masuk dengan Google</span>
              </button>
            )}
          </div>
        </div>

        {authError && (
          <p className="mt-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">
            {authError}
          </p>
        )}
      </section>

      {/* Install App (PWA) */}
      {!isInstalled && (
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 font-display">
                  Pasang Aplikasi di HP / Desktop
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Tambahkan StrukKita ke layar utama agar terbuka instan seperti aplikasi kasir tanpa bar browser.
                </p>
              </div>
            </div>

            <div className="shrink-0">
              {isInstallable ? (
                <button
                  type="button"
                  onClick={install}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Install Aplikasi</span>
                </button>
              ) : isIOS ? (
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(true)}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 text-slate-800 text-xs sm:text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Panduan Pasang iPhone/iPad
                </button>
              ) : (
                <span className="text-xs text-slate-500">
                  Buka menu browser → Tambahkan ke Layar Utama
                </span>
              )}
            </div>
          </div>

          {showIOSGuide && (
            <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1.5">
              <p className="font-semibold text-slate-900">Cara pasang di Safari iOS:</p>
              <p>1. Ketuk tombol Bagikan (Share) di bilah bawah Safari.</p>
              <p>2. Pilih Tambahkan ke Layar Utama (Add to Home Screen).</p>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
