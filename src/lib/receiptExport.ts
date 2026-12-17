import { jsPDF } from 'jspdf';
import { formatNumberPlain, formatRupiah, ReceiptRecord } from '../types/receipt';

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  if (words.length === 0 || (words.length === 1 && words[0] === '')) return [];
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function renderReceiptToCanvas(receipt: ReceiptRecord): HTMLCanvasElement {
  const scale = 2;
  const logicalWidth = receipt.paperWidth === '80mm' ? 440 : 340;
  const padX = 24;
  const contentW = logicalWidth - padX * 2;

  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d')!;

  type DrawCmd =
    | { type: 'text'; text: string; x: number; align: CanvasTextAlign; font: string; color: string; lh: number }
    | { type: 'pair'; left: string; right: string; font: string; color: string; lh: number }
    | { type: 'divider'; double?: boolean; lh: number }
    | { type: 'space'; lh: number };

  const cmds: DrawCmd[] = [];
  const fontMono = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
  const fontSans = '"Plus Jakarta Sans", system-ui, sans-serif';

  // Header
  mctx.font = `700 17px ${fontSans}`;
  const storeLines = wrapCanvasText(mctx, receipt.storeName || 'Toko Saya', contentW);
  for (const l of storeLines) {
    cmds.push({ type: 'text', text: l, x: logicalWidth / 2, align: 'center', font: `700 17px ${fontSans}`, color: '#0f172a', lh: 22 });
  }

  mctx.font = `400 11px ${fontMono}`;
  if (receipt.storeAddress.trim()) {
    for (const l of wrapCanvasText(mctx, receipt.storeAddress, contentW)) {
      cmds.push({ type: 'text', text: l, x: logicalWidth / 2, align: 'center', font: `400 11px ${fontMono}`, color: '#475569', lh: 15 });
    }
  }
  if (receipt.storePhone.trim()) {
    cmds.push({ type: 'text', text: `Telp: ${receipt.storePhone.trim()}`, x: logicalWidth / 2, align: 'center', font: `400 11px ${fontMono}`, color: '#475569', lh: 16 });
  }

  cmds.push({ type: 'divider', double: true, lh: 16 });
  cmds.push({ type: 'pair', left: 'No. Struk', right: receipt.receiptNumber, font: `500 11px ${fontMono}`, color: '#0f172a', lh: 16 });
  cmds.push({ type: 'pair', left: 'Waktu', right: receipt.issuedAt, font: `400 11px ${fontMono}`, color: '#334155', lh: 16 });
  if (receipt.cashierName.trim()) {
    cmds.push({ type: 'pair', left: 'Kasir', right: receipt.cashierName.trim(), font: `400 11px ${fontMono}`, color: '#334155', lh: 16 });
  }
  if (receipt.customerName.trim()) {
    cmds.push({ type: 'pair', left: 'Pelanggan', right: receipt.customerName.trim(), font: `400 11px ${fontMono}`, color: '#334155', lh: 16 });
  }
  if (receipt.customerAddress.trim()) {
    mctx.font = `400 11px ${fontMono}`;
    for (const l of wrapCanvasText(mctx, `Alamat: ${receipt.customerAddress.trim()}`, contentW)) {
      cmds.push({ type: 'text', text: l, x: padX, align: 'left', font: `400 11px ${fontMono}`, color: '#475569', lh: 15 });
    }
  }

  cmds.push({ type: 'divider', lh: 14 });

  const validItems = receipt.items.filter((i) => i.name.trim() || i.price > 0);
  if (validItems.length === 0) {
    cmds.push({ type: 'text', text: '(Belum ada barang)', x: logicalWidth / 2, align: 'center', font: `400 11px ${fontMono}`, color: '#94a3b8', lh: 20 });
  } else {
    mctx.font = `600 12px ${fontMono}`;
    for (const item of validItems) {
      const nameLines = wrapCanvasText(mctx, item.name.trim() || 'Item', contentW);
      for (const l of nameLines) {
        cmds.push({ type: 'text', text: l, x: padX, align: 'left', font: `600 12px ${fontMono}`, color: '#0f172a', lh: 16 });
      }
      const qtyLine = `${item.qty} ${item.unit || 'pcs'} x ${formatNumberPlain(item.price)}`;
      const lineTotal = formatNumberPlain(Math.round(item.qty * item.price));
      cmds.push({ type: 'pair', left: qtyLine, right: lineTotal, font: `400 11px ${fontMono}`, color: '#334155', lh: 17 });
    }
  }

  cmds.push({ type: 'divider', double: true, lh: 16 });
  cmds.push({ type: 'pair', left: 'TOTAL', right: formatRupiah(receipt.total), font: `700 15px ${fontMono}`, color: '#0f172a', lh: 22 });
  cmds.push({ type: 'divider', double: true, lh: 16 });

  if (receipt.notes.trim()) {
    cmds.push({ type: 'divider', lh: 14 });
    mctx.font = `400 11px ${fontMono}`;
    for (const l of wrapCanvasText(mctx, `Catatan: ${receipt.notes.trim()}`, contentW)) {
      cmds.push({ type: 'text', text: l, x: padX, align: 'left', font: `400 11px ${fontMono}`, color: '#475569', lh: 15 });
    }
  }

  cmds.push({ type: 'space', lh: 14 });
  if (receipt.footerNote.trim()) {
    mctx.font = `400 11px ${fontMono}`;
    for (const l of wrapCanvasText(mctx, receipt.footerNote, contentW)) {
      cmds.push({ type: 'text', text: l, x: logicalWidth / 2, align: 'center', font: `400 11px ${fontMono}`, color: '#475569', lh: 15 });
    }
  }

  const topPad = 28;
  const bottomPad = 28;
  const totalHeight = topPad + cmds.reduce((acc, c) => acc + c.lh, 0) + bottomPad;

  const canvas = document.createElement('canvas');
  canvas.width = logicalWidth * scale;
  canvas.height = totalHeight * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);

  // Clean thermal paper white background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, logicalWidth, totalHeight);

  // Subtle top & bottom receipt bar marks
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, logicalWidth, 6);
  ctx.fillRect(0, totalHeight - 6, logicalWidth, 6);

  let y = topPad;
  for (const cmd of cmds) {
    if (cmd.type === 'text') {
      ctx.font = cmd.font;
      ctx.fillStyle = cmd.color;
      ctx.textAlign = cmd.align;
      ctx.textBaseline = 'top';
      ctx.fillText(cmd.text, cmd.x, y);
    } else if (cmd.type === 'pair') {
      ctx.font = cmd.font;
      ctx.fillStyle = cmd.color;
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';
      ctx.fillText(cmd.left, padX, y);
      ctx.textAlign = 'right';
      ctx.fillText(cmd.right, logicalWidth - padX, y);
    } else if (cmd.type === 'divider') {
      const lineY = y + Math.floor(cmd.lh / 2);
      ctx.strokeStyle = cmd.double ? '#334155' : '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.setLineDash(cmd.double ? [] : [4, 3]);
      ctx.beginPath();
      ctx.moveTo(padX, lineY);
      ctx.lineTo(logicalWidth - padX, lineY);
      ctx.stroke();
      if (cmd.double) {
        ctx.beginPath();
        ctx.moveTo(padX, lineY + 3);
        ctx.lineTo(logicalWidth - padX, lineY + 3);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    y += cmd.lh;
  }

  return canvas;
}

export async function downloadReceiptAsImage(receipt: ReceiptRecord): Promise<void> {
  const canvas = renderReceiptToCanvas(receipt);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Gagal membuat gambar struk.');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Struk-${receipt.receiptNumber || 'digital'}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadReceiptAsPdf(receipt: ReceiptRecord): void {
  const canvas = renderReceiptToCanvas(receipt);
  const imgData = canvas.toDataURL('image/png');
  const widthMm = receipt.paperWidth === '80mm' ? 80 : 58;
  const heightMm = Math.max(80, Math.ceil((canvas.height / canvas.width) * widthMm));

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [widthMm, heightMm],
  });

  pdf.addImage(imgData, 'PNG', 0, 0, widthMm, heightMm);
  pdf.save(`Struk-${receipt.receiptNumber || 'digital'}.pdf`);
}
