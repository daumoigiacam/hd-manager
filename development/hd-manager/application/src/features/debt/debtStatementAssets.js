import { formatDebtMoney } from './DebtReferenceScreens.jsx';

const WIDTH = 760;
const ROWS_PER_PAGE = 18;

function imageForUrl(url) {
  if (!url) return Promise.resolve(null);
  return new Promise(resolve => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

function toPng(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Không tạo được ảnh sao kê.')), 'image/png');
  });
}

function renderStatement(data, rows, page, pageCount, qr) {
  const canvas = document.createElement('canvas');
  const height = 340 + rows.length * 59 + (qr ? 108 : 0);
  canvas.width = WIDTH * 2;
  canvas.height = height * 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Thiết bị chưa hỗ trợ xuất sao kê.');
  ctx.scale(2, 2);
  const block = (color, x, y, width, boxHeight) => { ctx.fillStyle = color; ctx.fillRect(x, y, width, boxHeight); };
  const text = (value, x, y, options = {}) => {
    const { size = 23, color = '#14221b', weight = 500, align = 'left', maxWidth = WIDTH - 84 } = options;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.font = weight + ' ' + size + 'px "Be Vietnam Pro", "Segoe UI", sans-serif';
    ctx.fillText(value, x, y, maxWidth);
  };
  const x = 40;
  const right = WIDTH - x;
  block('#f0f3ef', 0, 0, WIDTH, height);
  block('#ffffff', 18, 18, WIDTH - 36, height - 36);
  block('#1b693b', 18, 18, WIDTH - 36, 96);
  text(data.companyName, x, 60, { size: 28, weight: 750, color: '#fff', maxWidth: 440 });
  text('Sao kê công nợ · ' + data.date, x, 90, { size: 20, color: '#e0efe5' });
  if (data.hotline) {
    text('Hotline', right, 53, { size: 18, align: 'right', color: '#e0efe5' });
    text(data.hotline, right, 80, { size: 22, align: 'right', weight: 700, color: '#fff', maxWidth: 230 });
  }
  text('Khách hàng · ' + data.customerName, x, 150, { weight: 700 });
  text(data.rangeLabel, x, 180, { size: 18, color: '#5a6e63' });
  text('Đơn / Ngày', x, 219, { size: 18, weight: 700, color: '#5a6e63' });
  text('Đã thu', 505, 219, { size: 18, align: 'right', weight: 700, color: '#5a6e63' });
  text('Còn nợ', right, 219, { size: 18, align: 'right', weight: 700, color: '#5a6e63' });
  block('#d4ded8', x, 231, right - x, 1);
  rows.forEach((row, index) => {
    const y = 256 + index * 59;
    text(row.code, x, y, { weight: 750, maxWidth: 284 });
    text(row.dateLabel, x, y + 22, { size: 18, color: '#5a6e63' });
    text(formatDebtMoney(row.paid), 505, y, { size: 21, align: 'right', maxWidth: 162 });
    text(formatDebtMoney(row.outstanding), right, y, { size: 21, align: 'right', weight: 700, color: '#b42419', maxWidth: 190 });
    block('#e3ebe5', x, y + 31, right - x, 1);
  });
  const footer = 268 + rows.length * 59;
  if (qr) {
    ctx.drawImage(qr, x, footer - 18, 124, 124);
    text('Quét để chuyển khoản', x, footer + 130, { size: 15, color: '#5a6e63' });
  }
  text(data.totalLabel.toUpperCase(), right, footer, { size: 18, align: 'right', weight: 700, color: '#5a6e63' });
  text(formatDebtMoney(data.balance), right, footer + 34, { size: 32, align: 'right', weight: 750, color: '#b42419' });
  if (pageCount > 1) text('Trang ' + page + '/' + pageCount, right, height - 34, { size: 15, align: 'right', color: '#5a6e63' });
  return canvas;
}

export async function buildDebtStatementFiles(data, format) {
  await document.fonts?.ready;
  const qr = await imageForUrl(data.qrUrl);
  const pageCount = Math.max(1, Math.ceil(data.rows.length / ROWS_PER_PAGE));
  const filename = 'sao-ke-cong-no-' + data.dateKey;
  const files = [];
  const pdf = format === 'pdf' ? new (await import('jspdf')).jsPDF({ unit: 'mm', format: 'a4' }) : null;
  let pdfPageWidth;
  for (let index = 0; index < pageCount; index++) {
    const start = index * ROWS_PER_PAGE;
    const canvas = renderStatement(data, data.rows.slice(start, start + ROWS_PER_PAGE), index + 1, pageCount, qr);
    if (pdf) {
      if (index > 0) pdf.addPage();
      pdfPageWidth ??= Math.min(190, 277 * canvas.width / canvas.height);
      pdf.addImage(canvas, 'PNG', (210 - pdfPageWidth) / 2, 10, pdfPageWidth, pdfPageWidth * canvas.height / canvas.width, undefined, 'FAST');
    } else {
      files.push({ filename: filename + (pageCount > 1 ? '-trang-' + (index + 1) : '') + '.png', blob: await toPng(canvas) });
    }
    canvas.width = canvas.height = 1;
  }
  return pdf ? [{ filename: filename + '.pdf', blob: pdf.output('blob') }] : files;
}
