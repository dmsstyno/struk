import { formatNumberPlain, formatRupiah, PaperWidth, ReceiptRecord } from '../types/receipt';

// Common BLE GATT Service UUIDs used by 58mm & 80mm thermal printers (Xprinter, Eppos, VSC, Gprinter, Panda, RPP02N, etc.)
const KNOWN_PRINTER_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000ae30-0000-1000-8000-00805f9b34fb',
  '0000fee7-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
];

export interface BluetoothPrinterState {
  supported: boolean;
  connected: boolean;
  connecting: boolean;
  deviceName: string | null;
  error: string | null;
}

type BluetoothDeviceLike = {
  name?: string;
  gatt?: {
    connected: boolean;
    connect: () => Promise<BluetoothGattServerLike>;
    disconnect: () => void;
  };
  addEventListener: (event: string, cb: () => void) => void;
};

type BluetoothGattServerLike = {
  getPrimaryServices: () => Promise<BluetoothGattServiceLike[]>;
};

type BluetoothGattServiceLike = {
  getCharacteristics: () => Promise<BluetoothGattCharacteristicLike[]>;
};

type BluetoothGattCharacteristicLike = {
  properties: {
    write?: boolean;
    writeWithoutResponse?: boolean;
  };
  writeValueWithResponse?: (value: BufferSource) => Promise<void>;
  writeValueWithoutResponse?: (value: BufferSource) => Promise<void>;
  writeValue?: (value: BufferSource) => Promise<void>;
};

const ESC = 0x1b;
const GS = 0x1d;

function encodeAscii(text: string): number[] {
  // Normalize Indonesian / special punctuation to clean ASCII for ESC/POS compatibility
  const normalized = text
    .replace(/[–—]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const bytes: number[] = [];
  for (let i = 0; i < normalized.length; i++) {
    const code = normalized.charCodeAt(i);
    bytes.push(code >= 32 && code <= 126 ? code : 32);
  }
  return bytes;
}

function lineBytes(text: string): number[] {
  return [...encodeAscii(text), 0x0a];
}

function wrapText(text: string, width: number): string[] {
  const clean = text.trim();
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word.slice(0, width);
    } else if (current.length + 1 + word.length <= width) {
      current += ' ' + word;
    } else {
      lines.push(current);
      current = word.slice(0, width);
    }
  }
  if (current) lines.push(current);
  return lines;
}

function twoColumnLine(left: string, right: string, width: number): string {
  const r = right.slice(0, width - 2);
  const maxLeft = Math.max(1, width - r.length - 1);
  const l = left.slice(0, maxLeft);
  const spaces = Math.max(1, width - l.length - r.length);
  return `${l}${' '.repeat(spaces)}${r}`;
}

export function buildEscPosReceipt(receipt: ReceiptRecord): Uint8Array {
  const width = receipt.paperWidth === '80mm' ? 48 : 32;
  const divider = '-'.repeat(width);
  const doubleDivider = '='.repeat(width);
  const cmds: number[] = [];

  // Initialize printer
  cmds.push(ESC, 0x40);

  // Align Center for Header
  cmds.push(ESC, 0x61, 0x01);
  // Bold + Double Height for Store Name
  cmds.push(ESC, 0x45, 0x01);
  cmds.push(GS, 0x21, 0x01);
  for (const l of wrapText(receipt.storeName || 'STRUK BELANJA', width)) {
    cmds.push(...lineBytes(l));
  }
  // Normal size & bold off
  cmds.push(GS, 0x21, 0x00);
  cmds.push(ESC, 0x45, 0x00);

  if (receipt.storeAddress.trim()) {
    for (const l of wrapText(receipt.storeAddress, width)) {
      cmds.push(...lineBytes(l));
    }
  }
  if (receipt.storePhone.trim()) {
    cmds.push(...lineBytes(`Telp: ${receipt.storePhone.trim()}`));
  }

  // Align Left for Metadata & Items
  cmds.push(ESC, 0x61, 0x00);
  cmds.push(...lineBytes(doubleDivider));
  cmds.push(...lineBytes(twoColumnLine('No:', receipt.receiptNumber, width)));
  cmds.push(...lineBytes(twoColumnLine('Tgl:', receipt.issuedAt, width)));
  if (receipt.cashierName.trim()) {
    cmds.push(...lineBytes(twoColumnLine('Kasir:', receipt.cashierName.trim(), width)));
  }
  if (receipt.customerName.trim()) {
    cmds.push(...lineBytes(twoColumnLine('Pelanggan:', receipt.customerName.trim(), width)));
  }
  if (receipt.customerAddress.trim()) {
    for (const l of wrapText(`Alamat: ${receipt.customerAddress.trim()}`, width)) {
      cmds.push(...lineBytes(l));
    }
  }
  cmds.push(...lineBytes(divider));

  // Items
  const validItems = receipt.items.filter((i) => i.name.trim() || i.price > 0);
  for (const item of validItems) {
    const itemName = item.name.trim() || 'Item';
    for (const l of wrapText(itemName, width)) {
      cmds.push(...lineBytes(l));
    }
    const leftDetail = `  ${item.qty} ${item.unit || 'pcs'} x ${formatNumberPlain(item.price)}`;
    const rightTotal = formatNumberPlain(Math.round(item.qty * item.price));
    cmds.push(...lineBytes(twoColumnLine(leftDetail, rightTotal, width)));
  }

  cmds.push(...lineBytes(doubleDivider));
  cmds.push(ESC, 0x45, 0x01);
  cmds.push(GS, 0x21, 0x01);
  cmds.push(...lineBytes(twoColumnLine('TOTAL', formatRupiah(receipt.total), width)));
  cmds.push(GS, 0x21, 0x00);
  cmds.push(ESC, 0x45, 0x00);
  cmds.push(...lineBytes(doubleDivider));

  if (receipt.notes.trim()) {
    cmds.push(...lineBytes(divider));
    for (const l of wrapText(`Catatan: ${receipt.notes.trim()}`, width)) {
      cmds.push(...lineBytes(l));
    }
  }

  // Footer centered
  cmds.push(...lineBytes(''));
  cmds.push(ESC, 0x61, 0x01);
  if (receipt.footerNote.trim()) {
    for (const l of wrapText(receipt.footerNote, width)) {
      cmds.push(...lineBytes(l));
    }
  } else {
    cmds.push(...lineBytes('Terima kasih telah berbelanja!'));
  }

  // Feed 4 lines & partial cut
  cmds.push(0x0a, 0x0a, 0x0a, 0x0a);
  cmds.push(GS, 0x56, 0x42, 0x00);

  return new Uint8Array(cmds);
}

export function buildEscPosTestPrint(storeName: string, paperWidth: PaperWidth): Uint8Array {
  const width = paperWidth === '80mm' ? 48 : 32;
  const cmds: number[] = [
    ESC, 0x40,
    ESC, 0x61, 0x01,
    ESC, 0x45, 0x01,
    ...lineBytes(storeName || 'STRUKKITA'),
    ESC, 0x45, 0x00,
    ...lineBytes('='.repeat(width)),
    ...lineBytes('TES PRINTER THERMAL BERHASIL'),
    ...lineBytes(`Lebar Kertas: ${paperWidth} (${width} kolom)`),
    ...lineBytes('Printer Bluetooth Siap Digunakan'),
    ...lineBytes('='.repeat(width)),
    0x0a, 0x0a, 0x0a,
    GS, 0x56, 0x42, 0x00,
  ];
  return new Uint8Array(cmds);
}

class ThermalBluetoothManager {
  private device: BluetoothDeviceLike | null = null;
  private characteristic: BluetoothGattCharacteristicLike | null = null;
  private listeners = new Set<(state: BluetoothPrinterState) => void>();
  private state: BluetoothPrinterState = {
    supported: typeof navigator !== 'undefined' && 'bluetooth' in navigator,
    connected: false,
    connecting: false,
    deviceName: null,
    error: null,
  };

  subscribe(listener: (state: BluetoothPrinterState) => void): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getState(): BluetoothPrinterState {
    return this.state;
  }

  private setState(patch: Partial<BluetoothPrinterState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((cb) => cb(this.state));
  }

  async connect(): Promise<boolean> {
    if (typeof navigator === 'undefined' || !('bluetooth' in navigator)) {
      this.setState({
        supported: false,
        error: 'Browser ini belum mendukung Web Bluetooth. Gunakan Google Chrome di Android/Desktop atau gunakan Cetak Sistem.',
      });
      return false;
    }

    this.setState({ connecting: true, error: null });

    try {
      const navBluetooth = (navigator as unknown as {
        bluetooth: {
          requestDevice: (opts: unknown) => Promise<BluetoothDeviceLike>;
        };
      }).bluetooth;

      const device = await navBluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: KNOWN_PRINTER_SERVICES,
      });

      this.device = device;
      device.addEventListener('gattserverdisconnected', () => {
        this.characteristic = null;
        this.setState({
          connected: false,
          connecting: false,
          error: null,
        });
      });

      if (!device.gatt) {
        throw new Error('Perangkat Bluetooth tidak memiliki layanan GATT.');
      }

      const server = await device.gatt.connect();
      const services = await server.getPrimaryServices();

      let foundChar: BluetoothGattCharacteristicLike | null = null;
      for (const service of services) {
        try {
          const chars = await service.getCharacteristics();
          for (const char of chars) {
            if (char.properties.writeWithoutResponse || char.properties.write) {
              foundChar = char;
              break;
            }
          }
          if (foundChar) break;
        } catch {
          // Continue scanning other services
        }
      }

      if (!foundChar) {
        throw new Error('Karakteristik cetak ESC/POS tidak ditemukan pada printer ini.');
      }

      this.characteristic = foundChar;
      this.setState({
        connected: true,
        connecting: false,
        deviceName: device.name || 'Printer Thermal BLE',
        error: null,
      });
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menghubungkan printer Bluetooth.';
      const isCancelled = message.toLowerCase().includes('cancelled') || message.toLowerCase().includes('canceled');
      this.setState({
        connected: false,
        connecting: false,
        error: isCancelled ? null : message,
      });
      return false;
    }
  }

  disconnect() {
    try {
      if (this.device?.gatt?.connected) {
        this.device.gatt.disconnect();
      }
    } finally {
      this.characteristic = null;
      this.setState({
        connected: false,
        connecting: false,
        deviceName: null,
        error: null,
      });
    }
  }

  async sendBytes(data: Uint8Array): Promise<void> {
    if (!this.characteristic || !this.device?.gatt?.connected) {
      const ok = await this.connect();
      if (!ok || !this.characteristic) {
        throw new Error('Printer Bluetooth belum terhubung.');
      }
    }

    const char = this.characteristic;
    const chunkSize = 20; // Safe BLE MTU chunk size for wide compatibility across Android & Chinese thermal printers
    for (let offset = 0; offset < data.length; offset += chunkSize) {
      const chunk = data.slice(offset, offset + chunkSize);
      if (char.writeValueWithoutResponse && char.properties.writeWithoutResponse) {
        await char.writeValueWithoutResponse(chunk);
      } else if (char.writeValueWithResponse) {
        await char.writeValueWithResponse(chunk);
      } else if (char.writeValue) {
        await char.writeValue(chunk);
      } else {
        throw new Error('Metode tulis GATT tidak didukung oleh perangkat ini.');
      }
      await new Promise((resolve) => setTimeout(resolve, 18));
    }
  }

  async printReceipt(receipt: ReceiptRecord): Promise<void> {
    const bytes = buildEscPosReceipt(receipt);
    await this.sendBytes(bytes);
  }

  async printTest(storeName: string, paperWidth: PaperWidth): Promise<void> {
    const bytes = buildEscPosTestPrint(storeName, paperWidth);
    await this.sendBytes(bytes);
  }
}

export const bluetoothPrinter = new ThermalBluetoothManager();
