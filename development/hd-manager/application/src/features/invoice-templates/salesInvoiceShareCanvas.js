import { drawRoundedRect, wrapCanvasText } from '../../utils/canvasDrawing.js';

const canvasWidth = 964;
const exportWidth = 1080;
const card = { x: 42, y: 36, width: 880, radius: 52 };
const bodyX = 88;
const bodyWidth = 788;
const bodyRight = bodyX + bodyWidth;
const headerHeight = 174;
const fontFamily = '"Be Vietnam Pro", "Segoe UI", Arial, sans-serif';
const ink = '#14251c';
const muted = '#57665e';
const green = '#176637';
const red = '#aa211d';
const paleGreen = '#e3f1e8';
const paleRed = '#fbecec';
const paleGray = '#eff5ef';
const stroke = '#dfe5e0';

export async function loadSalesInvoiceShareFonts() {
  if (!document.fonts) return;
  await Promise.allSettled([400, 500, 600, 700, 800].map(weight =>
    document.fonts.load(`${weight} 32px "Be Vietnam Pro"`)
  ));
}

export function drawSalesInvoiceShareCanvas(invoice) {
  const {
    companyName, monogram, orderCode, orderDate, customerName, contact,
    rows, quantityLabel, summary, outstanding, paid, remaining, remainingValue, transfer,
  } = invoice;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không thể tạo ảnh hóa đơn trên thiết bị này.');

  const font = (size, weight) => { ctx.font = `${weight} ${size}px ${fontFamily}`; };
  const text = (value, x, y, { size = 32, weight = 400, color = ink, align = 'left', width } = {}) => {
    font(size, weight);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    if (width) ctx.fillText(value, x, y, width);
    else ctx.fillText(value, x, y);
  };
  const wrap = (value, width, size, weight) => {
    font(size, weight);
    return value ? wrapCanvasText(ctx, value, width) : [];
  };
  const paragraph = (lines, x, y, lineHeight, style) => {
    lines.forEach((line, index) => text(line, x, y + index * lineHeight, style));
  };
  const roundedBox = (x, y, width, height, radius, color, outline) => {
    drawRoundedRect(ctx, x, y, width, height, radius);
    if (color) {
      ctx.fillStyle = color;
      ctx.fill();
    }
    if (outline) {
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  };
  const horizontalRule = y => {
    ctx.beginPath();
    ctx.moveTo(bodyX, y);
    ctx.lineTo(bodyRight, y);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  };

  const status = outstanding === 0 ? 'Đã thanh toán' : paid > 0 ? 'Thanh toán một phần' : 'Chưa thanh toán';
  const statusColor = outstanding === 0 ? green : red;
  font(28, 700);
  const statusWidth = Math.ceil(ctx.measureText(status).width) + 80;
  const customerY = card.y + headerHeight + 41;
  const customerWidth = bodyWidth - statusWidth - 20;
  const nameLines = wrap(customerName, customerWidth, 39, 700);
  const contactLines = wrap(contact, bodyWidth, 28, 400);
  const contactY = customerY + 132 + Math.max(0, nameLines.length - 1) * 46;
  const tableY = contactY + 45 + Math.max(0, contactLines.length - 1) * 38 - (contactLines.length ? 0 : 36);
  const rowLayouts = rows.map(row => {
    const name = wrap(row.name, 235, 32, 700);
    return { ...row, name, height: Math.max(102, 28 + name.length * 37) };
  });
  const tableHeight = 78 + rowLayouts.reduce((total, row) => total + row.height, 0);
  const summaryY = tableY + tableHeight + 68;
  const bannerY = summaryY + (summary.length - 1) * 62 + 42;
  const hasBalance = remaining > 0;
  const bannerHeight = hasBalance ? 198 : 146;
  const bannerColor = hasBalance ? red : green;
  const bankY = bannerY + bannerHeight + 36;
  const bankX = bodyX + 346;
  const bankWidth = bodyRight - bankX - 34;
  const accountNameLines = wrap(transfer.accountName, bankWidth, 27, 400);
  const memoY = bankY + 276 + Math.max(0, accountNameLines.length - 1) * 36;
  const memoLines = wrap(transfer.memo, bankWidth - 44, 31, 700);
  const memoHeight = 104 + Math.max(0, memoLines.length - 1) * 38;
  const bankHeight = memoY - bankY + memoHeight + 34;
  const footerY = bankY + bankHeight + 74;
  const cardBottom = footerY + 95;
  const canvasHeight = cardBottom + 220;

  const scale = Math.min(exportWidth / canvasWidth, 8192 / canvasHeight);
  canvas.width = Math.round(canvasWidth * scale);
  canvas.height = Math.ceil(canvasHeight * scale);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#e8eeea';
  ctx.fillRect(0, 0, canvasWidth + 1, canvasHeight + 1);

  ctx.save();
  ctx.shadowColor = '#153b2520';
  ctx.shadowBlur = 58;
  ctx.shadowOffsetY = 19;
  roundedBox(card.x, card.y, card.width, cardBottom - card.y, card.radius, '#fff');
  ctx.restore();
  ctx.save();
  drawRoundedRect(ctx, card.x, card.y, card.width, cardBottom - card.y, card.radius);
  ctx.clip();
  const header = ctx.createLinearGradient(card.x, card.y, card.x + card.width, card.y + headerHeight);
  header.addColorStop(0, '#0b3321');
  header.addColorStop(.55, '#115531');
  header.addColorStop(1, '#19783e');
  ctx.fillStyle = header;
  ctx.fillRect(card.x, card.y, card.width, headerHeight);
  ctx.beginPath();
  ctx.rect(card.x, card.y, card.width, headerHeight);
  ctx.clip();
  ctx.fillStyle = '#ffffff12';
  ctx.beginPath();
  ctx.arc(card.x + card.width - 26, card.y - 50, 272, 0, 2 * Math.PI);
  ctx.fill();
  ctx.restore();

  roundedBox(bodyX, card.y + 41, 92, 92, 28, '#fff');
  text(monogram, bodyX + 46, card.y + 98, { size: 32, weight: 800, align: 'center', color: green, width: 74 });
  text(companyName, bodyX + 114, card.y + 83, { size: 36, weight: 800, color: '#fff', width: 380 });
  text('Hóa đơn bán hàng', bodyX + 114, card.y + 123, { size: 28, color: '#d6e6dc' });
  text(`#${orderCode}`, bodyRight, card.y + 81, { weight: 800, align: 'right', color: '#fff', width: 278 });
  text(orderDate, bodyRight, card.y + 120, { size: 27, align: 'right', color: '#d6e6dc', width: 278 });

  const statusX = bodyRight - statusWidth;
  roundedBox(statusX, customerY, statusWidth, 64, 32, outstanding === 0 ? paleGreen : paleRed);
  ctx.beginPath();
  ctx.arc(statusX + 33, customerY + 32, 8, 0, 2 * Math.PI);
  ctx.fillStyle = outstanding === 0 ? '#249d58' : '#da414a';
  ctx.fill();
  text(status, statusX + 55, customerY + 42, { size: 28, weight: 700, color: statusColor });
  text('Khách hàng', bodyX, customerY + 29, { size: 28, weight: 500, color: muted });
  paragraph(nameLines, bodyX, customerY + 83, 46, { size: 39, weight: 700, width: customerWidth });
  paragraph(contactLines, bodyX, contactY, 38, { size: 28, color: muted, width: bodyWidth });

  ctx.save();
  drawRoundedRect(ctx, bodyX, tableY, bodyWidth, tableHeight, 31);
  ctx.clip();
  ctx.fillStyle = '#f1f5ef';
  ctx.fillRect(bodyX, tableY, bodyWidth, 78);
  ctx.restore();
  const columns = [bodyX + 29, bodyX + 372, bodyX + 529, bodyRight - 30];
  ['Sản phẩm', quantityLabel, 'Đơn giá', 'Thành tiền'].forEach((label, index) => {
    text(label, columns[index], tableY + 50, {
      size: 27, weight: 600, color: muted, align: index === 0 ? 'left' : 'right', width: index === 0 ? 215 : 175,
    });
  });
  let rowY = tableY + 78;
  for (const [index, row] of rowLayouts.entries()) {
    if (index > 0) horizontalRule(rowY);
    const lineY = rowY + (row.height - (row.name.length - 1) * 37) / 2 + 11;
    paragraph(row.name, columns[0], lineY, 37, { size: 32, weight: 700, width: 235 });
    text(row.quantity, columns[1], lineY, { align: 'right', width: 102 });
    text(row.price, columns[2], lineY, { align: 'right', width: 145 });
    text(row.total, columns[3], lineY, { weight: 700, align: 'right', width: 208 });
    rowY += row.height;
  }
  roundedBox(bodyX, tableY, bodyWidth, tableHeight, 31, null, stroke);

  summary.forEach(({ label, value, collected }, index) => {
    const y = summaryY + index * 62;
    text(label, bodyX, y, { color: muted, width: 450 });
    text(value, bodyRight, y, { weight: 700, color: collected ? '#19783b' : ink, align: 'right', width: 310 });
  });

  roundedBox(bodyX, bannerY, bodyWidth, bannerHeight, 38, hasBalance ? paleRed : paleGreen);
  text('Còn phải thu', bodyX + 36, bannerY + (hasBalance ? 74 : 66), { size: 32, weight: 700, color: bannerColor });
  if (hasBalance) {
    paragraph(['Vui lòng chuyển khoản theo', 'thông tin bên dưới'], bodyX + 36, bannerY + 114, 36, { size: 27, color: muted });
    font(56, 800);
    if (ctx.measureText(remainingValue).width > 300) {
      const amount = remainingValue.replace(/ đ$/, '');
      const amountX = Math.max(bodyX + 454, bodyRight - 36 - ctx.measureText(amount).width);
      text(amount, amountX, bannerY + 85, { size: 56, weight: 800, color: bannerColor, width: bodyRight - 36 - amountX });
      text('đ', amountX, bannerY + 153, { size: 56, weight: 800, color: bannerColor });
    } else {
      text(remainingValue, bodyRight - 36, bannerY + 116, { size: 56, weight: 800, align: 'right', color: bannerColor });
    }
  } else {
    text('Đã thanh toán đủ, cảm ơn quý khách', bodyX + 36, bannerY + 106, { size: 27, color: muted, width: 570 });
    text(remainingValue, bodyRight - 36, bannerY + 94, { size: 56, weight: 800, align: 'right', color: bannerColor });
  }

  ctx.save();
  ctx.setLineDash([10, 8]);
  roundedBox(bodyX, bankY, bodyWidth, bankHeight, 35, null, '#c9d3cc');
  ctx.restore();
  const qrX = bodyX + 35;
  const qrY = bankY + 35;
  roundedBox(qrX, qrY, 256, 256, 26, '#fff', stroke);
  const { image, crop } = transfer.qr;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, crop.sx, crop.sy, crop.sw, crop.sh, qrX + 9, qrY + 9, 238, 238);
  ctx.imageSmoothingEnabled = true;
  text('Quét để chuyển khoản', qrX, qrY + 297, { size: 25, weight: 600, color: muted, width: 280 });

  text('Ngân hàng', bankX, bankY + 63, { size: 27, weight: 500, color: muted });
  text(transfer.bankName, bankX, bankY + 108, { size: 34, weight: 700, width: bankWidth });
  text('Số tài khoản', bankX, bankY + 165, { size: 27, weight: 500, color: muted });
  text(transfer.accountNumber, bankX, bankY + 211, { size: 34, weight: 700, width: bankWidth });
  paragraph(accountNameLines, bankX, bankY + 251, 36, { size: 27, color: muted, width: bankWidth });
  font(25, 500);
  const memoWidth = Math.min(bankWidth, Math.max(332, ctx.measureText('Nội dung chuyển khoản').width + 44));
  roundedBox(bankX, memoY, memoLines.length > 1 ? bankWidth : memoWidth, memoHeight, 22, paleGray);
  text('Nội dung chuyển khoản', bankX + 22, memoY + 40, { size: 25, weight: 500, color: muted });
  paragraph(memoLines, bankX + 22, memoY + 80, 38, { size: 31, weight: 700, color: green, width: (memoLines.length > 1 ? bankWidth : memoWidth) - 44 });

  text('Cảm ơn quý khách!', canvasWidth / 2, footerY, { weight: 700, align: 'center' });
  text(`${companyName} · Hẹn gặp lại`, canvasWidth / 2, footerY + 44, { size: 27, align: 'center', color: muted, width: bodyWidth });
  return canvas;
}
