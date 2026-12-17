import {
  Bluetooth,
  BluetoothConnected,
  FileText,
  History,
  Package,
  Receipt,
  Store,
} from 'lucide-react';
import { BluetoothPrinterState } from '../lib/bluetoothPrinter';

export type AppTab = 'composer' | 'catalog' | 'drafts' | 'history' | 'settings';

interface HeaderNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  productsCount: number;
  draftsCount: number;
  historyCount: number;
  printerState: BluetoothPrinterState;
  onTogglePrinter: () => void;
}

export function HeaderNav({
  activeTab,
  onSelectTab,
  productsCount,
  draftsCount,
  historyCount,
  printerState,
  onTogglePrinter,
}: HeaderNavProps) {
  const navItems: { id: AppTab; label: string; count?: number }[] = [
    { id: 'composer', label: 'Buat Struk' },
    { id: 'catalog', label: 'Barang', count: productsCount },
    { id: 'drafts', label: 'Draf', count: draftsCount },
    { id: 'history', label: 'Riwayat', count: historyCount },
    { id: 'settings', label: 'Toko' },
  ];

  return (
    <>
      {/* Desktop & Mobile Top Header */}
      <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-12 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('composer')}
            className="text-lg md:text-xl font-extrabold tracking-tight text-slate-900 font-display whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-600 rounded"
          >
            StrukKita
          </button>

          {/* Zone 2: 5 Single-line Navigation Links (Desktop) */}
          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'text-slate-900 font-semibold'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <span>{item.label}</span>
                  {typeof item.count === 'number' && item.count > 0 && (
                    <span className="ml-1.5 text-xs tabular-nums text-teal-700 font-semibold">
                      ({item.count})
                    </span>
                  )}
                  {isActive && (
                    <span className="absolute left-0 right-0 -bottom-[17px] h-0.5 bg-teal-600" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action Button (Bluetooth Printer) */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onTogglePrinter}
              disabled={printerState.connecting}
              className={`min-h-[36px] md:min-h-[40px] px-3 md:px-4 py-1.5 md:py-2 rounded-xl text-xs md:text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                printerState.connected
                  ? 'bg-teal-700 text-white hover:bg-teal-800'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              } disabled:opacity-60`}
            >
              {printerState.connected ? (
                <BluetoothConnected className="w-4 h-4 shrink-0" />
              ) : (
                <Bluetooth className="w-4 h-4 shrink-0" />
              )}
              <span className="truncate max-w-[140px] sm:max-w-[180px]">
                {printerState.connecting
                  ? 'Menghubungkan...'
                  : printerState.connected
                  ? printerState.deviceName || 'Printer Aktif'
                  : 'Printer Bluetooth'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav
        aria-label="Menu bawah"
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200"
      >
        <div className="grid grid-cols-5 h-14">
          <button
            type="button"
            onClick={() => onSelectTab('composer')}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-medium transition-colors ${
              activeTab === 'composer' ? 'text-teal-700 font-semibold' : 'text-slate-500'
            }`}
          >
            <Receipt className="w-5 h-5" />
            <span className="whitespace-nowrap">Struk</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('catalog')}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-medium transition-colors ${
              activeTab === 'catalog' ? 'text-teal-700 font-semibold' : 'text-slate-500'
            }`}
          >
            <Package className="w-5 h-5" />
            <span className="whitespace-nowrap">Barang</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('drafts')}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-medium transition-colors ${
              activeTab === 'drafts' ? 'text-teal-700 font-semibold' : 'text-slate-500'
            }`}
          >
            <FileText className="w-5 h-5" />
            <span className="whitespace-nowrap">
              Draf{draftsCount > 0 ? ` (${draftsCount})` : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('history')}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-medium transition-colors ${
              activeTab === 'history' ? 'text-teal-700 font-semibold' : 'text-slate-500'
            }`}
          >
            <History className="w-5 h-5" />
            <span className="whitespace-nowrap">Riwayat</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('settings')}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-medium transition-colors ${
              activeTab === 'settings' ? 'text-teal-700 font-semibold' : 'text-slate-500'
            }`}
          >
            <Store className="w-5 h-5" />
            <span className="whitespace-nowrap">Toko</span>
          </button>
        </div>
      </nav>
    </>
  );
}
