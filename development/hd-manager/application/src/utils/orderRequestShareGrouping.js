const normalizeGroupText = (value) => `${value ?? ''}`
  .trim()
  .toLocaleLowerCase('vi');

export const getOrderRequestShareCustomerKey = (row = {}, index = 0) => {
  const customerKey = row.customerId
    || normalizeGroupText(row.customerName)
    || `customer_${index}`;
  const branchKey = row.branchId
    || row.customerBranchId
    || normalizeGroupText(row.branchName || row.customerBranchName)
    || 'main';

  return `${customerKey}__${branchKey}`;
};

export const groupOrderRequestShareRowsByCustomer = (
  rows = [],
  { compareRows } = {},
) => {
  const groupsByCustomer = new Map();

  rows.forEach((row, index) => {
    const key = getOrderRequestShareCustomerKey(row, index);
    if (!groupsByCustomer.has(key)) {
      groupsByCustomer.set(key, {
        key,
        customerId: row.customerId || '',
        customerName: row.customerName || '',
        branchId: row.branchId || row.customerBranchId || '',
        branchName: row.branchName || row.customerBranchName || '',
        sortIndex: index,
        rows: [],
      });
    }

    groupsByCustomer.get(key).rows.push(row);
  });

  return Array.from(groupsByCustomer.values())
    .sort((a, b) => a.sortIndex - b.sortIndex)
    .map((group) => ({
      ...group,
      rows: typeof compareRows === 'function'
        ? group.rows.slice().sort(compareRows)
        : group.rows.slice(),
    }));
};

const orderRequestReportCells = ['productLines', 'sizeLines', 'quantityLines', 'priceLines'];

export function buildOrderRequestSharePagesByCustomer(groups, { maxHeight, maxRows, lineHeight }) {
  const linesPerPage = Math.floor((maxHeight - 28) / lineHeight);
  if (maxHeight < 62 || linesPerPage < 1 || maxRows < 1) throw new Error("Invalid order image page size");
  const pages = [];
  let page = [];
  let pageHeight = 0;
  let pageRows = 0;

  function append(group, nameLines, rows, height) {
    if (page.length && (pageHeight + height > maxHeight || pageRows + rows.length > maxRows)) {
      pages.push(page);
      page = [];
      pageHeight = 0;
      pageRows = 0;
    }
    const padding = height - rows.reduce((sum, row) => sum + row.height, 0);
    const last = rows.length - 1;
    page.push({ ...group, nameLines, wrappedRows: rows.map((row, i) => i === last ? { ...row, height: row.height + padding } : row) });
    pageHeight += height;
    pageRows += rows.length;
  }

  for (const group of groups) {
    if (!group.wrappedRows.length) continue;
    let nameLines = group.nameLines;
    // Preserve even unusually long imported names without exceeding the canvas.
    while (nameLines.length > linesPerPage) {
      const part = nameLines.slice(0, linesPerPage);
      const height = part.length * lineHeight + 28;
      const blank = Object.fromEntries(orderRequestReportCells.map(key => [key, []]));
      append(group, part, [{ ...blank, height }], height);
      nameLines = nameLines.slice(linesPerPage);
    }
    const nameHeight = Math.max(62, nameLines.length * lineHeight + 28);
    let rows = [];
    let height = 0;

    for (const row of group.wrappedRows) {
      const totalLines = Math.max(...orderRequestReportCells.map(key => row[key].length));
      for (let start = 0; start < Math.max(totalLines, 1); start += linesPerPage) {
        const isFragment = totalLines > linesPerPage;
        const fragment = isFragment ? {
          ...Object.fromEntries(orderRequestReportCells.map(key => [key, row[key].slice(start, start + linesPerPage)])),
          height: Math.max(62, Math.min(totalLines - start, linesPerPage) * lineHeight + 24),
        } : row;
        if (rows.length && (rows.length >= maxRows || height + fragment.height > maxHeight)) {
          append(group, nameLines, rows, Math.max(height, nameHeight));
          rows = [];
          height = 0;
        }
        rows.push(fragment);
        height += fragment.height;
      }
    }
    append(group, nameLines, rows, Math.max(height, nameHeight));
  }
  if (page.length) pages.push(page);
  return pages;
}
